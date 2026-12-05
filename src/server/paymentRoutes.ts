import { Express, Request, Response } from 'express';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import jwt from 'jsonwebtoken';
import { dbQuery, withTransaction } from '../db/index';
import {
  JWT_SECRET,
  AuthenticatedRequest,
  authenticateUser,
  requireAdmin,
  logAuditEvent,
  createNotification,
  sendTransactionalEmail,
  BUSINESS_CONTACT_EMAIL,
} from './helpers';
import {
  SupportedGateway,
  MANUAL_PAYMENT_METHODS,
  getGatewayCapabilities,
  initiateGatewayPayment,
  verifyLiveGatewayTransaction,
  normalizePaymentMethod,
  isManualElectronicMethod,
  isCashMethod,
} from '../services/paymentGateways';
import {
  isSupabaseStorageConfigured,
  uploadPrivateObjectToSupabase,
  createSupabaseSignedUrl,
  downloadPrivateObjectFromSupabase,
  resolveSafePrivateFilePath,
} from '../services/supabaseStorage';

const ALLOWED_RECEIPT_MIMES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'application/pdf',
]);

const ALLOWED_QR_MIMES = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp']);

function mimeToExt(mime: string, fallbackName = ''): string {
  const rawExt = path.extname(fallbackName || '').toLowerCase();
  if (['.jpg', '.jpeg', '.png', '.webp', '.pdf'].includes(rawExt)) return rawExt;
  const m = mime.toLowerCase();
  if (m === 'image/png') return '.png';
  if (m === 'image/webp') return '.webp';
  if (m === 'application/pdf') return '.pdf';
  return '.jpg';
}

function parseBase64Payload(fileData: string, explicitMime?: string): { buffer: Buffer; mimeType: string } {
  const dataUriMatch = String(fileData || '').match(/^data:([^;]+);base64,(.+)$/s);
  const mimeType = (explicitMime || dataUriMatch?.[1] || 'image/jpeg').toLowerCase().trim();
  const base64Body = dataUriMatch ? dataUriMatch[2] : String(fileData || '').replace(/^data:[^;]+;base64,/, '');
  const buffer = Buffer.from(base64Body, 'base64');
  return { buffer, mimeType };
}

function generateReceiptToken(paymentId: number, userId: number, role: string): string {
  return jwt.sign({ payment_id: paymentId, user_id: userId, role, scope: 'receipt_preview' }, JWT_SECRET, {
    expiresIn: '1h',
  });
}

function generateQrToken(userId: number, role: string): string {
  return jwt.sign({ user_id: userId, role, scope: 'qr_preview' }, JWT_SECRET, {
    expiresIn: '30m',
  });
}

async function getPaymentSettingsRow(queryFn: (text: string, params?: any[]) => Promise<{ rows: any[] }> = dbQuery) {
  try {
    const res = await queryFn('SELECT * FROM payment_settings WHERE id = 1');
    if (res.rows[0]) return res.rows[0];
  } catch {}
  return {
    id: 1,
    bank_name: '',
    account_holder: '',
    account_number: '',
    branch: '',
    qr_storage_key: null,
    qr_mime_type: null,
    payment_instructions:
      'Transfer the advance or full amount using the configured bank details or QR image, then upload your receipt and transaction reference for administrator verification.',
    advance_type: 'percent',
    advance_value: 30,
    accepted_methods: [...MANUAL_PAYMENT_METHODS],
    cash_at_office_enabled: true,
    cash_on_pickup_enabled: true,
    confirm_booking_on_advance: true,
  };
}

export function registerPaymentRoutes(app: Express) {
  // 1. Public Payment Capabilities (safe feature flags & advance rule ONLY — NEVER exposes private bank details or QR)
  app.get('/api/v1/payments/capabilities', async (_req, res) => {
    const settings = await getPaymentSettingsRow();
    return res.json({ success: true, data: getGatewayCapabilities(settings) });
  });

  // 2. Authenticated Checkout Payment Configuration (bank details, QR signed URL, advance rule)
  app.get('/api/v1/payments/checkout-config', authenticateUser, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const settings = await getPaymentSettingsRow();
      const caps = getGatewayCapabilities(settings);
      let qrImageUrl: string | null = null;
      if (settings.qr_storage_key) {
        const token = generateQrToken(req.user!.id, req.user!.role);
        qrImageUrl = `/api/v1/payments/qr-image?token=${encodeURIComponent(token)}`;
      }
      return res.json({
        success: true,
        data: {
          bank_name: settings.bank_name || '',
          account_holder: settings.account_holder || '',
          account_number: settings.account_number || '',
          branch: settings.branch || '',
          payment_instructions: settings.payment_instructions || '',
          advance_type: caps.advance_type,
          advance_value: caps.advance_value,
          accepted_methods: caps.accepted_methods,
          cash_at_office_enabled: caps.cash_at_office_enabled,
          cash_on_pickup_enabled: caps.cash_on_pickup_enabled,
          confirm_booking_on_advance: caps.confirm_booking_on_advance,
          esewa_configured: caps.esewa_configured,
          khalti_configured: caps.khalti_configured,
          qr_configured: Boolean(settings.qr_storage_key),
          qr_image_url: qrImageUrl,
        },
      });
    } catch {
      return res.status(500).json({ success: false, message: 'Failed to load payment checkout configuration.' });
    }
  });

  // 3. Authenticated Private QR Image Stream / Signed Redirect
  app.get('/api/v1/payments/qr-image', async (req: Request, res: Response) => {
    try {
      let authorized = false;
      const authHeader = req.headers.authorization;
      const queryToken = typeof req.query.token === 'string' ? req.query.token : '';

      if (authHeader?.startsWith('Bearer ')) {
        try {
          jwt.verify(authHeader.substring(7), JWT_SECRET);
          authorized = true;
        } catch {}
      }
      if (!authorized && queryToken) {
        try {
          const decoded = jwt.verify(queryToken, JWT_SECRET) as any;
          if (decoded?.scope === 'qr_preview' || decoded?.id) authorized = true;
        } catch {}
      }

      if (!authorized) {
        return res.status(401).json({ success: false, message: 'Authentication required to view payment QR.' });
      }

      const settings = await getPaymentSettingsRow();
      if (!settings.qr_storage_key) {
        return res.status(404).json({ success: false, message: 'No Bank QR code configured yet.' });
      }

      if (isSupabaseStorageConfigured()) {
        const signedUrl = await createSupabaseSignedUrl(settings.qr_storage_key, 300);
        if (signedUrl) {
          return res.redirect(signedUrl);
        }
        const downloaded = await downloadPrivateObjectFromSupabase(settings.qr_storage_key);
        if (downloaded) {
          res.setHeader('Content-Type', settings.qr_mime_type || downloaded.contentType);
          res.setHeader('Cache-Control', 'private, max-age=180');
          return res.send(downloaded.buffer);
        }
      }

      const localPath = resolveSafePrivateFilePath('payment-qr', settings.qr_storage_key);
      if (!localPath || !fs.existsSync(localPath)) {
        return res.status(404).json({ success: false, message: 'QR image file not found on storage.' });
      }
      res.setHeader('Content-Type', settings.qr_mime_type || 'image/png');
      res.setHeader('Cache-Control', 'private, max-age=180');
      return fs.createReadStream(localPath).pipe(res);
    } catch {
      return res.status(500).json({ success: false, message: 'Failed to load payment QR image.' });
    }
  });

  // 4. Customer Payment History (includes signed receipt preview URLs)
  app.get('/api/v1/payments/my', authenticateUser, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const resRows = await dbQuery(
        `SELECT p.*, b.start_date, b.end_date, b.status as booking_status,
                b.total_amount as booking_total, b.advance_required_amount, b.paid_amount, b.remaining_balance,
                v.name as vehicle_name
         FROM payments p
         JOIN bookings b ON p.booking_id = b.id
         JOIN vehicles v ON b.vehicle_id = v.id
         WHERE p.user_id = $1
         ORDER BY p.id DESC`,
        [req.user!.id]
      );

      const enriched = resRows.rows.map((p) => {
        const hasReceipt = Boolean(p.receipt_storage_key || p.receipt_url);
        const token = hasReceipt ? generateReceiptToken(p.id, req.user!.id, req.user!.role) : null;
        return {
          ...p,
          receipt_url: undefined, // Never leak raw inline/internal URLs directly
          has_receipt: hasReceipt,
          receipt_preview_url: token ? `/api/v1/payments/${p.id}/receipt?token=${encodeURIComponent(token)}` : null,
        };
      });
      return res.json({ success: true, data: enriched });
    } catch {
      return res.status(500).json({ success: false, message: 'Failed to load payment history.' });
    }
  });

  // 5. Secure Private Receipt Viewer (Signed URL / Ownership-Verified Stream)
  app.get('/api/v1/payments/:id/receipt', async (req: Request, res: Response) => {
    try {
      const paymentId = Number(req.params.id);
      if (!paymentId || isNaN(paymentId)) {
        return res.status(400).json({ success: false, message: 'Invalid payment ID.' });
      }

      let authUser: any = null;
      const authHeader = req.headers.authorization;
      const queryToken = typeof req.query.token === 'string' ? req.query.token : '';

      if (authHeader?.startsWith('Bearer ')) {
        try {
          authUser = jwt.verify(authHeader.substring(7), JWT_SECRET);
        } catch {}
      }
      if (!authUser && queryToken) {
        try {
          const decoded = jwt.verify(queryToken, JWT_SECRET) as any;
          if (decoded.scope === 'receipt_preview' && (Number(decoded.payment_id) === paymentId || decoded.role === 'ADMIN')) {
            authUser = decoded;
          }
        } catch {}
      }

      if (!authUser) {
        return res.status(401).json({ success: false, message: 'Unauthorized. Valid access token required to inspect payment receipt.' });
      }

      const pRes = await dbQuery('SELECT * FROM payments WHERE id = $1', [paymentId]);
      if (pRes.rows.length === 0) {
        return res.status(404).json({ success: false, message: 'Payment record not found.' });
      }
      const payment = pRes.rows[0];
      const actorId = Number(authUser.user_id ?? authUser.id);
      const isAdmin = authUser.role === 'ADMIN';
      if (payment.user_id !== actorId && !isAdmin) {
        return res.status(403).json({ success: false, message: 'Forbidden. You cannot access another customer receipt.' });
      }

      if (payment.receipt_storage_key) {
        if (isSupabaseStorageConfigured()) {
          const signedUrl = await createSupabaseSignedUrl(payment.receipt_storage_key, 300);
          if (signedUrl) {
            return res.redirect(signedUrl);
          }
          const downloaded = await downloadPrivateObjectFromSupabase(payment.receipt_storage_key);
          if (downloaded) {
            res.setHeader('Content-Type', payment.receipt_mime_type || downloaded.contentType);
            res.setHeader('Content-Disposition', `inline; filename="receipt-${payment.id}"`);
            res.setHeader('Cache-Control', 'private, max-age=180');
            return res.send(downloaded.buffer);
          }
        }

        const localPath = resolveSafePrivateFilePath('receipts', payment.receipt_storage_key);
        if (localPath && fs.existsSync(localPath)) {
          res.setHeader('Content-Type', payment.receipt_mime_type || 'image/jpeg');
          res.setHeader('Content-Disposition', `inline; filename="receipt-${payment.id}"`);
          res.setHeader('Cache-Control', 'private, max-age=180');
          return fs.createReadStream(localPath).pipe(res);
        }
      }

      // Legacy fallback only for validated inline data URIs
      if (typeof payment.receipt_url === 'string' && /^data:(image\/(?:jpeg|jpg|png|webp)|application\/pdf);base64,/i.test(payment.receipt_url)) {
        const parsed = parseBase64Payload(payment.receipt_url);
        res.setHeader('Content-Type', parsed.mimeType);
        res.setHeader('Cache-Control', 'private, max-age=180');
        return res.send(parsed.buffer);
      }

      return res.status(404).json({ success: false, message: 'Receipt file not found.' });
    } catch {
      return res.status(500).json({ success: false, message: 'Failed to serve receipt.' });
    }
  });

  // 6. Initiate Payment Session (Never marks Paid; computes backend expected payable amount)
  app.post('/api/v1/payments/initiate', authenticateUser, async (req: AuthenticatedRequest, res: Response) => {
    const { booking_id, gateway } = req.body as { booking_id: number; gateway: SupportedGateway };
    if (!booking_id || !gateway) {
      return res.status(400).json({ success: false, message: 'booking_id and gateway are required.' });
    }

    try {
      const bRes = await dbQuery('SELECT * FROM bookings WHERE id = $1', [Number(booking_id)]);
      if (bRes.rows.length === 0) return res.status(404).json({ success: false, message: 'Booking not found.' });
      const booking = bRes.rows[0];

      if (booking.user_id !== req.user!.id && req.user!.role !== 'ADMIN') {
        return res.status(403).json({ success: false, message: 'Forbidden. You do not own this booking.' });
      }
      if (booking.payment_status === 'Paid' && Number(booking.remaining_balance ?? 0) <= 0) {
        return res.status(400).json({ success: false, message: 'This booking is already fully Paid.' });
      }

      const settings = await getPaymentSettingsRow();
      const caps = getGatewayCapabilities(settings);
      const method = normalizePaymentMethod(gateway);
      const isLiveGateway = (method === 'eSewa' && caps.esewa_configured) || (method === 'Khalti' && caps.khalti_configured);
      if (!caps.accepted_methods.includes(method) && !isLiveGateway) {
        return res.status(400).json({ success: false, message: `Payment method "${method}" is currently disabled.` });
      }

      const totalAmount = parseFloat(booking.total_amount);
      const paidAmount = parseFloat(booking.paid_amount || 0);
      const remainingBalance = Math.max(0, totalAmount - paidAmount);
      const advanceRequired = parseFloat(booking.advance_required_amount || totalAmount);
      const advanceDue = Math.max(0, advanceRequired - paidAmount);
      const expectedPayable = advanceDue > 0 ? advanceDue : remainingBalance;

      const txRef = `ND-${booking.id}-${Date.now()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
      const originUrl = req.get('origin') || process.env.APP_URL || 'http://localhost:3000';

      const initData = await initiateGatewayPayment({
        gateway: method,
        bookingId: booking.id,
        amount: expectedPayable,
        transactionRef: txRef,
        customerName: req.user!.full_name || 'NepalDrive Traveler',
        customerEmail: req.user!.email,
        customerPhone: req.user!.phone,
        originUrl,
        customInstructions: settings.payment_instructions,
      });

      await dbQuery(
        `UPDATE bookings SET payment_method = $1, status = CASE WHEN status = 'Pending' THEN 'Awaiting Payment' ELSE status END, updated_at = CURRENT_TIMESTAMP WHERE id = $2`,
        [method, booking.id]
      );

      return res.json({
        success: true,
        data: {
          transaction_ref: txRef,
          expected_amount: expectedPayable,
          remaining_balance: remainingBalance,
          advance_required_amount: advanceRequired,
          ...initData,
        },
      });
    } catch (err: any) {
      return res.status(500).json({ success: false, message: err?.message || 'Payment initiation failed.' });
    }
  });

  // 7. Submit Manual Payment Proof (Bank QR, Bank Transfer, Cash at Office, Cash at Pickup)
  const handleManualPaymentSubmission = async (req: AuthenticatedRequest, res: Response) => {
    const body = req.body || {};
    const booking_id = body.booking_id;
    const rawMethod = body.payment_method || body.gateway;
    const rawTxRef = body.transaction_ref || body.transaction_id;
    const rawSubmittedAmount = body.submitted_amount ?? body.amount;
    const rawPaymentDate = body.payment_date;
    const paymentNotes = typeof body.payment_notes === 'string' ? body.payment_notes.trim().slice(0, 600) : '';
    const receiptFileData = body.receipt_file_data || body.receipt_image;
    const receiptFileName = typeof body.receipt_file_name === 'string' ? body.receipt_file_name : 'receipt.jpg';
    const receiptExplicitMime = typeof body.receipt_mime_type === 'string' ? body.receipt_mime_type : undefined;

    if (!booking_id) {
      return res.status(400).json({ success: false, message: 'booking_id is required.' });
    }

    try {
      const bResult = await dbQuery('SELECT * FROM bookings WHERE id = $1', [Number(booking_id)]);
      if (bResult.rows.length === 0) {
        return res.status(404).json({ success: false, message: 'Booking not found.' });
      }
      const booking = bResult.rows[0];

      if (booking.user_id !== req.user!.id && req.user!.role !== 'ADMIN') {
        return res.status(403).json({ success: false, message: 'Forbidden. You do not own this booking.' });
      }
      if (['Cancelled', 'Refunded'].includes(booking.status)) {
        return res.status(400).json({ success: false, message: `Cannot submit payment for a ${booking.status} booking.` });
      }

      const totalAmount = parseFloat(booking.total_amount);
      const alreadyPaid = parseFloat(booking.paid_amount || 0);
      const remainingBalance = Math.max(0, totalAmount - alreadyPaid);
      if (remainingBalance <= 0 && booking.payment_status === 'Paid') {
        return res.status(400).json({ success: false, message: 'This booking has no remaining balance due.' });
      }

      const settings = await getPaymentSettingsRow();
      const caps = getGatewayCapabilities(settings);
      const method = normalizePaymentMethod(rawMethod || booking.payment_method || 'Bank QR Payment');

      const isAllowed =
        caps.accepted_methods.includes(method) ||
        (method === 'eSewa' && caps.esewa_configured) ||
        (method === 'Khalti' && caps.khalti_configured);
      if (!isAllowed) {
        return res.status(400).json({ success: false, message: `Payment method "${method}" is currently disabled by NepalDrive.` });
      }

      const electronicMethod = isManualElectronicMethod(method);
      const cashMethod = isCashMethod(method);

      const txRef = String(rawTxRef || (cashMethod ? `CASH-${booking.id}-${Date.now()}` : '')).trim();
      if (electronicMethod && txRef.length < 3) {
        return res.status(400).json({
          success: false,
          message: 'Please provide a valid Transaction Reference / Bank UTR number.',
        });
      }

      // Prevent duplicate transaction references across non-rejected submissions
      const dupCheck = await dbQuery(
        `SELECT id, booking_id, status FROM payments WHERE LOWER(transaction_ref) = LOWER($1)`,
        [txRef]
      );
      if (dupCheck.rows.length > 0 && !['Rejected', 'Failed'].includes(dupCheck.rows[0].status)) {
        return res.status(409).json({
          success: false,
          message: `Transaction Reference "${txRef}" has already been submitted (${dupCheck.rows[0].status}). Please enter a unique reference.`,
        });
      }

      // Validate payment_date (YYYY-MM-DD)
      const todayIso = new Date().toISOString().slice(0, 10);
      const paymentDateStr = rawPaymentDate ? String(rawPaymentDate).trim() : todayIso;
      if (!/^\d{4}-\d{2}-\d{2}$/.test(paymentDateStr) || isNaN(Date.parse(paymentDateStr))) {
        return res.status(400).json({ success: false, message: 'Payment date must be in YYYY-MM-DD format.' });
      }
      const tomorrowMs = Date.now() + 36 * 3600 * 1000;
      if (Date.parse(paymentDateStr) > tomorrowMs) {
        return res.status(400).json({ success: false, message: 'Payment date cannot be in the future.' });
      }

      // Authoritative expected amount calculated purely on backend
      const advanceRequired = parseFloat(booking.advance_required_amount || totalAmount);
      const advanceRemaining = Math.max(0, advanceRequired - alreadyPaid);
      const expectedAmount = advanceRemaining > 0 ? advanceRemaining : remainingBalance;

      // Submitted amount is recorded strictly as customer claim for reconciliation, never auto-credited
      const parsedClaimed =
        rawSubmittedAmount !== undefined && rawSubmittedAmount !== null && rawSubmittedAmount !== ''
          ? Number(rawSubmittedAmount)
          : expectedAmount;
      if (isNaN(parsedClaimed) || parsedClaimed <= 0 || parsedClaimed > remainingBalance + 100000) {
        return res.status(400).json({
          success: false,
          message: `Submitted payment amount must be a positive NPR figure (Remaining balance: Rs. ${remainingBalance.toLocaleString()}).`,
        });
      }

      // Receipt upload validation & private storage (never public)
      if (electronicMethod && !receiptFileData) {
        return res.status(400).json({
          success: false,
          message: `A payment receipt screenshot or PDF bank slip is required for ${method}.`,
        });
      }

      let receiptStorageKey: string | null = null;
      let receiptMimeType: string | null = null;

      if (receiptFileData) {
        const parsedFile = parseBase64Payload(String(receiptFileData), receiptExplicitMime);
        if (!ALLOWED_RECEIPT_MIMES.has(parsedFile.mimeType)) {
          return res.status(400).json({
            success: false,
            message: 'Unsupported receipt format. Upload JPG, PNG, WEBP, or PDF only.',
          });
        }
        if (parsedFile.buffer.length === 0 || parsedFile.buffer.length > 10 * 1024 * 1024) {
          return res.status(400).json({
            success: false,
            message: 'Receipt file must be non-empty and under 10 MB.',
          });
        }

        const ext = mimeToExt(parsedFile.mimeType, receiptFileName);
        const fileNameOnly = `rcpt_${booking.id}_${Date.now()}_${crypto.randomBytes(6).toString('hex')}${ext}`;
        receiptStorageKey = `receipts/${fileNameOnly}`;
        receiptMimeType = parsedFile.mimeType;

        const localPath = resolveSafePrivateFilePath('receipts', fileNameOnly);
        if (localPath) {
          fs.writeFileSync(localPath, parsedFile.buffer);
        }
        if (isSupabaseStorageConfigured()) {
          await uploadPrivateObjectToSupabase(receiptStorageKey, parsedFile.buffer, parsedFile.mimeType);
        }
      }

      const createdPayment = await withTransaction(async (tx) => {
        const payRes = await tx.query(
          `INSERT INTO payments (
            booking_id, user_id, gateway, amount, expected_amount, submitted_amount,
            currency, status, transaction_ref, payment_date, receipt_storage_key, receipt_mime_type, receipt_url, notes
          ) VALUES (
            $1, $2, $3, $4, $5, $6,
            'NPR', 'Pending Verification', $7, $8, $9, $10, NULL, $11
          ) RETURNING *`,
          [
            booking.id,
            booking.user_id,
            method,
            parsedClaimed,
            expectedAmount,
            parsedClaimed,
            txRef,
            paymentDateStr,
            receiptStorageKey,
            receiptMimeType,
            paymentNotes || null,
          ]
        );
        const payRow = payRes.rows[0];

        const nextBookingPayStatus = alreadyPaid > 0 ? 'Partially Paid' : 'Pending Verification';
        await tx.query(
          `UPDATE bookings SET
            payment_method = $1,
            payment_status = $2,
            payment_transaction_id = $3,
            payment_notes = COALESCE($4, payment_notes),
            status = CASE WHEN status = 'Pending' THEN 'Awaiting Payment' ELSE status END,
            updated_at = CURRENT_TIMESTAMP
           WHERE id = $5`,
          [method, nextBookingPayStatus, txRef, paymentNotes || null, booking.id]
        );

        await tx.query(
          `INSERT INTO payment_verification_audit (
            payment_id, booking_id, actor_id, actor_email, actor_role, action,
            old_status, new_status, expected_amount, verified_amount, notes
          ) VALUES ($1, $2, $3, $4, $5, 'PAYMENT_SUBMITTED', NULL, 'Pending Verification', $6, NULL, $7)`,
          [
            payRow.id,
            booking.id,
            req.user!.id,
            req.user!.email,
            req.user!.role,
            expectedAmount,
            `${method} submitted (Tx: ${txRef}, Claimed: Rs. ${parsedClaimed.toLocaleString()}, Date: ${paymentDateStr})`,
          ]
        );

        return payRow;
      });

      await createNotification({
        userId: booking.user_id,
        title: `Payment Submitted — Pending Verification (#${booking.id})`,
        message: `Your ${method} submission (${txRef}) for Rs. ${parsedClaimed.toLocaleString()} is awaiting administrator verification against our bank ledger.`,
        type: 'payment',
        relatedBookingId: booking.id,
      });

      await logAuditEvent(
        req.user!.id,
        req.user!.email,
        'SUBMIT_MANUAL_PAYMENT',
        'payments',
        `Submitted ${method} proof for Booking #${booking.id} (Tx: ${txRef}, Expected: Rs. ${expectedAmount}, Claimed: Rs. ${parsedClaimed})`
      );

      // Email notification to administrator
      sendTransactionalEmail({
        to: BUSINESS_CONTACT_EMAIL,
        subject: `[Action Required] Payment Verification Pending — Booking #${booking.id} (${txRef})`,
        html: `<div style="font-family:sans-serif;max-width:600px;margin:0 auto;padding:24px;border:1px solid #e7e5e4;border-radius:12px;">
          <h2 style="color:#0f172a;">New Payment Submission Awaiting Verification</h2>
          <p><strong>Customer:</strong> ${req.user!.full_name || 'Customer'} (${req.user!.email})</p>
          <ul>
            <li><strong>Booking ID:</strong> #${booking.id}</li>
            <li><strong>Method:</strong> ${method}</li>
            <li><strong>Transaction Ref:</strong> ${txRef}</li>
            <li><strong>Payment Date:</strong> ${paymentDateStr}</li>
            <li><strong>Backend Expected Payable:</strong> Rs. ${expectedAmount.toLocaleString()} (Remaining Balance: Rs. ${remainingBalance.toLocaleString()})</li>
            <li><strong>Customer Submitted Amount:</strong> Rs. ${parsedClaimed.toLocaleString()}</li>
          </ul>
          <p>Please sign in to the NepalDrive Admin Payment Verification console, confirm receipt in the bank account, and approve or reject this submission.</p>
        </div>`,
      }).catch(() => {});

      const receiptToken = receiptStorageKey ? generateReceiptToken(createdPayment.id, req.user!.id, req.user!.role) : null;

      return res.json({
        success: true,
        message:
          'Payment details submitted! Your submission is Pending Verification and will be confirmed once an administrator verifies the funds.',
        data: {
          payment: {
            ...createdPayment,
            receipt_preview_url: receiptToken
              ? `/api/v1/payments/${createdPayment.id}/receipt?token=${encodeURIComponent(receiptToken)}`
              : null,
          },
          booking_id: booking.id,
          payment_status: alreadyPaid > 0 ? 'Partially Paid' : 'Pending Verification',
          expected_amount: expectedAmount,
          remaining_balance: remainingBalance,
        },
      });
    } catch (err: any) {
      return res.status(500).json({ success: false, message: err?.message || 'Failed to submit payment details.' });
    }
  };

  app.post('/api/v1/payments/submit-manual', authenticateUser, handleManualPaymentSubmission);
  app.post('/api/v1/payments/submit-receipt', authenticateUser, handleManualPaymentSubmission);

  // 8. Live Gateway Verify (Never self-confirms manual methods; live eSewa/Khalti or Admin only)
  app.post('/api/v1/payments/verify', authenticateUser, async (req: AuthenticatedRequest, res: Response) => {
    const { booking_id, transaction_ref, gateway, data: encodedData, pidx } = req.body;
    if (!booking_id || !gateway) {
      return res.status(400).json({ success: false, message: 'booking_id and gateway are required.' });
    }

    try {
      const bResult = await dbQuery('SELECT * FROM bookings WHERE id = $1', [Number(booking_id)]);
      if (bResult.rows.length === 0) {
        return res.status(404).json({ success: false, message: 'Booking not found.' });
      }
      const booking = bResult.rows[0];

      if (booking.user_id !== req.user!.id && req.user!.role !== 'ADMIN') {
        return res.status(403).json({ success: false, message: 'Forbidden. Access denied.' });
      }

      if (booking.payment_status === 'Paid' && Number(booking.remaining_balance ?? 0) <= 0) {
        return res.json({
          success: true,
          idempotent: true,
          message: 'Payment already verified for this booking.',
          data: { booking_id: booking.id, status: booking.status, payment_status: 'Paid' },
        });
      }

      const method = normalizePaymentMethod(gateway);
      const txRefClean = (transaction_ref || `TX-${booking.id}`).toString().trim();

      if (req.user!.role !== 'ADMIN') {
        const verification = await verifyLiveGatewayTransaction({
          gateway: method,
          transactionRef: txRefClean,
          expectedAmount: parseFloat(booking.total_amount),
          encodedData,
          pidx,
        });

        if (!verification.verified) {
          return res.status(400).json({
            success: false,
            code: 'VERIFICATION_REQUIRED',
            status: verification.status,
            message:
              verification.reason ||
              'Manual payments cannot be self-verified. Please submit your receipt for administrator verification.',
          });
        }
      }

      const totalAmount = parseFloat(booking.total_amount);
      await withTransaction(async (tx) => {
        const existingTx = await tx.query('SELECT id, booking_id, status FROM payments WHERE transaction_ref = $1', [txRefClean]);
        let payId: number;
        if (existingTx.rows.length > 0 && ['Approved', 'Successful'].includes(existingTx.rows[0].status)) {
          return;
        }
        if (existingTx.rows.length > 0) {
          payId = existingTx.rows[0].id;
          await tx.query(
            `UPDATE payments SET status = 'Approved', verified_by = $1, verified_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP WHERE id = $2`,
            [req.user!.id, payId]
          );
        } else {
          const ins = await tx.query(
            `INSERT INTO payments (booking_id, user_id, gateway, amount, expected_amount, submitted_amount, currency, status, transaction_ref, verified_by, verified_at)
             VALUES ($1, $2, $3, $4, $4, $4, 'NPR', 'Approved', $5, $6, CURRENT_TIMESTAMP) RETURNING id`,
            [booking.id, booking.user_id, method, totalAmount, txRefClean, req.user!.id]
          );
          payId = ins.rows[0].id;
        }

        await tx.query(
          `UPDATE bookings SET payment_status = 'Paid', paid_amount = total_amount, remaining_balance = 0, status = 'Confirmed', payment_transaction_id = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2`,
          [txRefClean, booking.id]
        );
        await tx.query(
          `INSERT INTO payment_verification_audit (payment_id, booking_id, actor_id, actor_email, actor_role, action, old_status, new_status, expected_amount, verified_amount, notes)
           VALUES ($1, $2, $3, $4, $5, 'PAYMENT_APPROVED', 'Pending', 'Approved', $6, $6, $7)`,
          [payId, booking.id, req.user!.id, req.user!.email, req.user!.role, totalAmount, `Gateway verification (${method})`]
        );
      });

      return res.json({
        success: true,
        message: 'Payment verified and booking confirmed.',
        data: { booking_id: booking.id, status: 'Confirmed', payment_status: 'Paid', tx_ref: txRefClean },
      });
    } catch (err: any) {
      return res.status(500).json({ success: false, message: err?.message || 'Payment verification failed.' });
    }
  });

  // 9. Server-to-Server Live Payment Webhook (Idempotent)
  app.post('/api/v1/payments/webhook', async (req: Request, res: Response) => {
    const { gateway, transaction_ref, booking_id, data: encodedData, pidx } = req.body || {};
    if (!gateway || !transaction_ref || !booking_id) {
      return res.status(400).json({ success: false, message: 'gateway, transaction_ref, and booking_id are required.' });
    }

    try {
      const existing = await dbQuery('SELECT * FROM payments WHERE transaction_ref = $1', [String(transaction_ref)]);
      if (existing.rows.length > 0 && ['Approved', 'Successful'].includes(existing.rows[0].status)) {
        return res.json({ success: true, idempotent: true, message: 'Webhook already processed.' });
      }

      const bRes = await dbQuery('SELECT * FROM bookings WHERE id = $1', [Number(booking_id)]);
      if (bRes.rows.length === 0) return res.status(404).json({ success: false, message: 'Booking not found.' });
      const booking = bRes.rows[0];

      const method = normalizePaymentMethod(gateway);
      const verification = await verifyLiveGatewayTransaction({
        gateway: method,
        transactionRef: String(transaction_ref),
        expectedAmount: parseFloat(booking.total_amount),
        encodedData,
        pidx,
      });

      if (!verification.verified) {
        return res.status(400).json({ success: false, status: verification.status, message: verification.reason || 'Webhook verification failed.' });
      }

      const totalAmount = parseFloat(booking.total_amount);
      await withTransaction(async (tx) => {
        if (existing.rows.length > 0) {
          await tx.query(
            `UPDATE payments SET status = 'Approved', provider_payload = $1, verified_at = CURRENT_TIMESTAMP WHERE id = $2`,
            [JSON.stringify(verification.providerPayload || {}), existing.rows[0].id]
          );
        } else {
          await tx.query(
            `INSERT INTO payments (booking_id, user_id, gateway, amount, expected_amount, submitted_amount, currency, status, transaction_ref, provider_payload, verified_at)
             VALUES ($1, $2, $3, $4, $4, $4, 'NPR', 'Approved', $5, $6, CURRENT_TIMESTAMP)`,
            [booking.id, booking.user_id, method, totalAmount, String(transaction_ref), JSON.stringify(verification.providerPayload || {})]
          );
        }
        await tx.query(
          `UPDATE bookings SET payment_status = 'Paid', paid_amount = total_amount, remaining_balance = 0, status = 'Confirmed', payment_transaction_id = $1 WHERE id = $2`,
          [String(transaction_ref), booking.id]
        );
      });

      return res.json({ success: true, message: 'Webhook processed and payment confirmed.' });
    } catch {
      return res.status(500).json({ success: false, message: 'Webhook error.' });
    }
  });

  // ---------------------------------------------------------------------------
  // ADMIN PAYMENT SETTINGS, VERIFICATION CONSOLE, REFUNDS & DEPOSITS
  // ---------------------------------------------------------------------------
  app.get('/api/v1/admin/payment-settings', authenticateUser, requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const settings = await getPaymentSettingsRow();
      const token = settings.qr_storage_key ? generateQrToken(req.user!.id, req.user!.role) : null;
      return res.json({
        success: true,
        data: {
          ...settings,
          qr_image_url: token ? `/api/v1/payments/qr-image?token=${encodeURIComponent(token)}` : null,
        },
      });
    } catch {
      return res.status(500).json({ success: false, message: 'Failed to load payment settings.' });
    }
  });

  app.put('/api/v1/admin/payment-settings', authenticateUser, requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
    const b = req.body || {};
    try {
      const cur = await getPaymentSettingsRow();
      let qrStorageKey = cur.qr_storage_key || null;
      let qrMimeType = cur.qr_mime_type || null;

      if (b.remove_qr === true) {
        qrStorageKey = null;
        qrMimeType = null;
      } else if (b.qr_image_data) {
        const parsedQr = parseBase64Payload(String(b.qr_image_data), b.qr_mime_type);
        if (!ALLOWED_QR_MIMES.has(parsedQr.mimeType)) {
          return res.status(400).json({ success: false, message: 'QR image must be PNG, JPG, or WEBP.' });
        }
        if (parsedQr.buffer.length === 0 || parsedQr.buffer.length > 5 * 1024 * 1024) {
          return res.status(400).json({ success: false, message: 'QR image must be under 5 MB.' });
        }
        const ext = mimeToExt(parsedQr.mimeType, b.qr_image_name || 'qr.png');
        const fileNameOnly = `bank_qr_${Date.now()}_${crypto.randomBytes(4).toString('hex')}${ext}`;
        qrStorageKey = `payment-qr/${fileNameOnly}`;
        qrMimeType = parsedQr.mimeType;

        const localPath = resolveSafePrivateFilePath('payment-qr', fileNameOnly);
        if (localPath) {
          fs.writeFileSync(localPath, parsedQr.buffer);
        }
        if (isSupabaseStorageConfigured()) {
          await uploadPrivateObjectToSupabase(qrStorageKey, parsedQr.buffer, parsedQr.mimeType, true);
        }
      }

      const advanceType = b.advance_type === 'fixed' ? 'fixed' : 'percent';
      const advanceValueRaw = Number(b.advance_value ?? cur.advance_value ?? 30);
      if (isNaN(advanceValueRaw) || advanceValueRaw < 0 || (advanceType === 'percent' && advanceValueRaw > 100)) {
        return res.status(400).json({
          success: false,
          message: advanceType === 'percent' ? 'Advance percentage must be between 0 and 100.' : 'Advance fixed amount must be 0 or greater.',
        });
      }

      const rawMethods = Array.isArray(b.accepted_methods) ? b.accepted_methods : cur.accepted_methods || [...MANUAL_PAYMENT_METHODS];
      const cleanedMethods = rawMethods
        .map((m: string) => normalizePaymentMethod(m))
        .filter((m: string, idx: number, arr: string[]) => MANUAL_PAYMENT_METHODS.includes(m as any) && arr.indexOf(m) === idx);
      if (cleanedMethods.length === 0) {
        return res.status(400).json({ success: false, message: 'At least one manual payment method must remain enabled.' });
      }

      const cashOffice = b.cash_at_office_enabled !== undefined ? Boolean(b.cash_at_office_enabled) : cur.cash_at_office_enabled !== false;
      const cashPickup = b.cash_on_pickup_enabled !== undefined ? Boolean(b.cash_on_pickup_enabled) : cur.cash_on_pickup_enabled !== false;
      const confirmOnAdvance = b.confirm_booking_on_advance !== undefined ? Boolean(b.confirm_booking_on_advance) : cur.confirm_booking_on_advance !== false;

      const updatedRes = await dbQuery(
        `INSERT INTO payment_settings (
          id, bank_name, account_holder, account_number, branch, qr_storage_key, qr_mime_type,
          payment_instructions, advance_type, advance_value, accepted_methods,
          cash_at_office_enabled, cash_on_pickup_enabled, confirm_booking_on_advance, updated_by, updated_at
        ) VALUES (
          1, $1, $2, $3, $4, $5, $6,
          $7, $8, $9, $10,
          $11, $12, $13, $14, CURRENT_TIMESTAMP
        )
        ON CONFLICT (id) DO UPDATE SET
          bank_name = EXCLUDED.bank_name,
          account_holder = EXCLUDED.account_holder,
          account_number = EXCLUDED.account_number,
          branch = EXCLUDED.branch,
          qr_storage_key = EXCLUDED.qr_storage_key,
          qr_mime_type = EXCLUDED.qr_mime_type,
          payment_instructions = EXCLUDED.payment_instructions,
          advance_type = EXCLUDED.advance_type,
          advance_value = EXCLUDED.advance_value,
          accepted_methods = EXCLUDED.accepted_methods,
          cash_at_office_enabled = EXCLUDED.cash_at_office_enabled,
          cash_on_pickup_enabled = EXCLUDED.cash_on_pickup_enabled,
          confirm_booking_on_advance = EXCLUDED.confirm_booking_on_advance,
          updated_by = EXCLUDED.updated_by,
          updated_at = CURRENT_TIMESTAMP
        RETURNING *`,
        [
          String(b.bank_name ?? cur.bank_name ?? '').trim(),
          String(b.account_holder ?? cur.account_holder ?? '').trim(),
          String(b.account_number ?? cur.account_number ?? '').trim(),
          String(b.branch ?? cur.branch ?? '').trim(),
          qrStorageKey,
          qrMimeType,
          String(b.payment_instructions ?? cur.payment_instructions ?? '').trim(),
          advanceType,
          advanceValueRaw,
          cleanedMethods,
          cashOffice,
          cashPickup,
          confirmOnAdvance,
          req.user!.id,
        ]
      );

      await dbQuery(
        `INSERT INTO payment_verification_audit (
          payment_id, booking_id, actor_id, actor_email, actor_role, action, old_status, new_status, expected_amount, verified_amount, notes
        ) VALUES (NULL, NULL, $1, $2, $3, 'PAYMENT_SETTINGS_UPDATED', NULL, NULL, NULL, NULL, $4)`,
        [
          req.user!.id,
          req.user!.email,
          req.user!.role,
          `Updated Bank/QR & Advance Settings (${advanceType}: ${advanceValueRaw}, Methods: ${cleanedMethods.join(', ')})`,
        ]
      );
      await logAuditEvent(req.user!.id, req.user!.email, 'UPDATE_PAYMENT_SETTINGS', 'payment_settings', 'Updated bank account, QR code, and advance payment rules.');

      const saved = updatedRes.rows[0];
      const qrToken = saved.qr_storage_key ? generateQrToken(req.user!.id, req.user!.role) : null;
      return res.json({
        success: true,
        message: 'Bank, QR, and payment verification settings saved.',
        data: {
          ...saved,
          qr_image_url: qrToken ? `/api/v1/payments/qr-image?token=${encodeURIComponent(qrToken)}` : null,
        },
      });
    } catch (err: any) {
      return res.status(500).json({ success: false, message: err?.message || 'Failed to update payment settings.' });
    }
  });

  // ADMIN: ALL PAYMENTS, RECEIPTS, REFUNDS, DEPOSITS & AUDIT TRAIL
  app.get('/api/v1/admin/payments', authenticateUser, requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const [paymentsRes, refundsRes, depositsRes, auditRes] = await Promise.all([
        dbQuery(
          `SELECT p.*, u.full_name as user_name, u.email as user_email, u.phone as user_phone,
                  b.status as booking_status, b.payment_status as booking_payment_status,
                  b.total_amount as booking_total, b.advance_required_amount, b.paid_amount, b.remaining_balance,
                  v.name as vehicle_name,
                  ver.full_name as verified_by_name, ver.email as verified_by_email
           FROM payments p
           JOIN users u ON p.user_id = u.id
           JOIN bookings b ON p.booking_id = b.id
           JOIN vehicles v ON b.vehicle_id = v.id
           LEFT JOIN users ver ON p.verified_by = ver.id
           ORDER BY p.id DESC`
        ),
        dbQuery(
          `SELECT r.*, b.total_amount as booking_total, u.full_name as user_name
           FROM refunds r
           JOIN bookings b ON r.booking_id = b.id
           JOIN users u ON b.user_id = u.id
           ORDER BY r.id DESC`
        ),
        dbQuery(
          `SELECT sd.*, u.full_name as user_name, v.name as vehicle_name
           FROM security_deposits sd
           JOIN users u ON sd.user_id = u.id
           JOIN bookings b ON sd.booking_id = b.id
           JOIN vehicles v ON b.vehicle_id = v.id
           ORDER BY sd.id DESC`
        ),
        dbQuery(
          `SELECT * FROM payment_verification_audit ORDER BY id DESC LIMIT 100`
        ),
      ]);

      const enrichedPayments = paymentsRes.rows.map((p) => {
        const hasReceipt = Boolean(p.receipt_storage_key || p.receipt_url);
        const token = hasReceipt ? generateReceiptToken(p.id, req.user!.id, req.user!.role) : null;
        return {
          ...p,
          receipt_url: undefined,
          has_receipt: hasReceipt,
          receipt_preview_url: token ? `/api/v1/payments/${p.id}/receipt?token=${encodeURIComponent(token)}` : null,
        };
      });

      return res.json({
        success: true,
        data: {
          payments: enrichedPayments,
          refunds: refundsRes.rows,
          deposits: depositsRes.rows,
          verification_audit: auditRes.rows,
        },
      });
    } catch {
      return res.status(500).json({ success: false, message: 'Failed to load financial records.' });
    }
  });

  // ADMIN: VERIFY OR REJECT A PAYMENT SUBMISSION (IMMUTABLE AUDIT + PARTIAL PAYMENT BALANCES)
  app.post('/api/v1/admin/payments/:id/verify', authenticateUser, requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
    const paymentId = Number(req.params.id);
    const { action, notes, rejection_reason, verified_amount } = req.body || {};

    if (!['approve', 'reject'].includes(action)) {
      return res.status(400).json({ success: false, message: 'action must be "approve" or "reject".' });
    }

    const reasonText = String(rejection_reason ?? notes ?? '').trim();
    if (action === 'reject' && reasonText.length < 3) {
      return res.status(400).json({
        success: false,
        message: 'A clear rejection reason is required before rejecting a payment submission.',
      });
    }

    try {
      const pRes = await dbQuery('SELECT * FROM payments WHERE id = $1', [paymentId]);
      if (pRes.rows.length === 0) return res.status(404).json({ success: false, message: 'Payment record not found.' });
      const payment = pRes.rows[0];

      if (['Approved', 'Successful', 'Refunded'].includes(payment.status)) {
        return res.status(400).json({ success: false, message: `Payment #${paymentId} is already ${payment.status}.` });
      }

      const settings = await getPaymentSettingsRow();
      const isApprove = action === 'approve';
      const newPayStatus = isApprove ? 'Approved' : 'Rejected';

      const verifiedAmt = isApprove
        ? Number(verified_amount ?? payment.submitted_amount ?? payment.expected_amount ?? payment.amount)
        : 0;
      if (isApprove && (isNaN(verifiedAmt) || verifiedAmt <= 0)) {
        return res.status(400).json({ success: false, message: 'Verified NPR amount must be greater than zero.' });
      }

      const resultState = await withTransaction(async (tx) => {
        const bRes = await tx.query('SELECT * FROM bookings WHERE id = $1 FOR UPDATE', [payment.booking_id]);
        if (bRes.rows.length === 0) {
          throw new Error('Associated booking not found.');
        }
        const booking = bRes.rows[0];
        const bookingTotal = parseFloat(booking.total_amount);
        const advanceReq = parseFloat(booking.advance_required_amount || bookingTotal);

        await tx.query(
          `UPDATE payments SET
            status = $1,
            amount = CASE WHEN $2 THEN $3 ELSE amount END,
            notes = COALESCE($4, notes),
            rejection_reason = $5,
            verified_by = $6,
            verified_at = CURRENT_TIMESTAMP,
            updated_at = CURRENT_TIMESTAMP
           WHERE id = $7`,
          [
            newPayStatus,
            isApprove,
            isApprove ? verifiedAmt : payment.amount,
            reasonText || null,
            isApprove ? null : reasonText,
            req.user!.id,
            paymentId,
          ]
        );

        const sumRes = await tx.query(
          `SELECT COALESCE(SUM(amount), 0) AS total_paid
           FROM payments
           WHERE booking_id = $1 AND status IN ('Approved', 'Successful')`,
          [payment.booking_id]
        );
        const totalPaid = Math.min(bookingTotal, Number(sumRes.rows[0]?.total_paid || 0));
        const remainingBalance = Math.max(0, bookingTotal - totalPaid);

        let nextBookingPayStatus = 'Pending';
        if (remainingBalance <= 0 && totalPaid > 0) {
          nextBookingPayStatus = 'Paid';
        } else if (totalPaid > 0) {
          nextBookingPayStatus = 'Partially Paid';
        } else if (!isApprove) {
          nextBookingPayStatus = 'Rejected';
        }

        const shouldConfirmBooking =
          isApprove &&
          !['Cancelled', 'Completed', 'Refunded'].includes(booking.status) &&
          (remainingBalance <= 0 || (settings.confirm_booking_on_advance !== false && totalPaid >= advanceReq));

        const nextBookingStatus = shouldConfirmBooking
          ? 'Confirmed'
          : !isApprove && totalPaid === 0 && !['Cancelled', 'Completed', 'Refunded'].includes(booking.status)
          ? 'Awaiting Payment'
          : booking.status;

        await tx.query(
          `UPDATE bookings SET
            paid_amount = $1,
            remaining_balance = $2,
            payment_status = $3,
            status = $4,
            updated_at = CURRENT_TIMESTAMP
           WHERE id = $5`,
          [totalPaid, remainingBalance, nextBookingPayStatus, nextBookingStatus, payment.booking_id]
        );

        await tx.query(
          `INSERT INTO booking_status_history (booking_id, old_status, new_status, changed_by, notes)
           VALUES ($1, $2, $3, $4, $5)`,
          [
            payment.booking_id,
            booking.status,
            nextBookingStatus,
            req.user!.id,
            isApprove
              ? `Payment #${paymentId} (${payment.transaction_ref}) verified for Rs. ${verifiedAmt.toLocaleString()}. Paid: Rs. ${totalPaid.toLocaleString()} / Rs. ${bookingTotal.toLocaleString()}`
              : `Payment #${paymentId} (${payment.transaction_ref}) rejected: ${reasonText}`,
          ]
        );

        await tx.query(
          `INSERT INTO payment_verification_audit (
            payment_id, booking_id, actor_id, actor_email, actor_role, action,
            old_status, new_status, expected_amount, verified_amount, notes
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
          [
            paymentId,
            payment.booking_id,
            req.user!.id,
            req.user!.email,
            req.user!.role,
            isApprove ? 'PAYMENT_APPROVED' : 'PAYMENT_REJECTED',
            payment.status,
            newPayStatus,
            payment.expected_amount ?? payment.amount,
            isApprove ? verifiedAmt : 0,
            reasonText || (isApprove ? 'Approved against receiving bank statement' : 'Rejected by admin'),
          ]
        );

        return { totalPaid, remainingBalance, nextBookingPayStatus, nextBookingStatus };
      });

      const userRes = await dbQuery('SELECT email, full_name FROM users WHERE id = $1', [payment.user_id]);
      if (userRes.rows[0]) {
        await createNotification({
          userId: payment.user_id,
          title: isApprove ? `Payment Verified (#${payment.booking_id})` : `Payment Rejected (#${payment.booking_id})`,
          message: isApprove
            ? `Your ${payment.gateway} payment of Rs. ${verifiedAmt.toLocaleString()} (${payment.transaction_ref}) has been verified! Paid: Rs. ${resultState.totalPaid.toLocaleString()}, Remaining Balance: Rs. ${resultState.remainingBalance.toLocaleString()}.`
            : `Your ${payment.gateway} payment (${payment.transaction_ref}) was declined: ${reasonText}. Please submit a valid transfer proof.`,
          type: 'payment',
          relatedBookingId: payment.booking_id,
        });

        sendTransactionalEmail({
          to: userRes.rows[0].email,
          subject: `Booking #${payment.booking_id} Payment ${isApprove ? 'Verified' : 'Rejected'} - NepalDrive`,
          html: `<div style="font-family:sans-serif;max-width:600px;margin:0 auto;padding:24px;border:1px solid #e7e5e4;border-radius:12px;">
            <h2 style="color:#0f172a;">Namaste ${userRes.rows[0].full_name},</h2>
            <p>Your payment submission (<strong>${payment.transaction_ref}</strong> via <strong>${payment.gateway}</strong>) has been reviewed and marked <strong>${newPayStatus}</strong>.</p>
            ${
              isApprove
                ? `<ul>
                    <li><strong>Verified Amount:</strong> Rs. ${verifiedAmt.toLocaleString()}</li>
                    <li><strong>Total Paid So Far:</strong> Rs. ${resultState.totalPaid.toLocaleString()}</li>
                    <li><strong>Remaining Balance:</strong> Rs. ${resultState.remainingBalance.toLocaleString()}</li>
                    <li><strong>Booking Status:</strong> ${resultState.nextBookingStatus} (${resultState.nextBookingPayStatus})</li>
                  </ul>`
                : `<p style="color:#b91c1c;"><strong>Rejection Reason:</strong> ${reasonText}</p><p>You may submit an updated transfer reference and receipt from your Account dashboard.</p>`
            }
          </div>`,
        }).catch(() => {});
      }

      await logAuditEvent(
        req.user!.id,
        req.user!.email,
        isApprove ? 'APPROVE_PAYMENT' : 'REJECT_PAYMENT',
        'payments',
        `${isApprove ? 'Approved' : 'Rejected'} payment #${paymentId} (${payment.transaction_ref}) for Booking #${payment.booking_id}`
      );

      return res.json({
        success: true,
        message: isApprove
          ? `Payment #${paymentId} approved (Rs. ${verifiedAmt.toLocaleString()}). Booking status: ${resultState.nextBookingStatus} (${resultState.nextBookingPayStatus}).`
          : `Payment #${paymentId} rejected with reason recorded.`,
        data: resultState,
      });
    } catch (err: any) {
      return res.status(500).json({ success: false, message: err?.message || 'Failed to update payment verification status.' });
    }
  });

  // ADMIN: PROCESS REFUND
  app.post('/api/v1/admin/payments/:id/refund', authenticateUser, requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
    const paymentId = Number(req.params.id);
    const { amount, reason } = req.body;
    try {
      const pRes = await dbQuery('SELECT * FROM payments WHERE id = $1', [paymentId]);
      if (pRes.rows.length === 0) return res.status(404).json({ success: false, message: 'Payment not found.' });
      const payment = pRes.rows[0];
      const refundAmount = Math.min(Number(payment.amount), Number(amount || payment.amount));

      await withTransaction(async (tx) => {
        await tx.query(
          `INSERT INTO refunds (payment_id, booking_id, amount, reason, status, processed_by)
           VALUES ($1, $2, $3, $4, 'Processed', $5)`,
          [paymentId, payment.booking_id, refundAmount, reason || 'Refund processed by administrator', req.user!.id]
        );
        await tx.query(`UPDATE payments SET status = 'Refunded', updated_at = CURRENT_TIMESTAMP WHERE id = $1`, [paymentId]);
        await tx.query(
          `UPDATE bookings SET status = 'Refunded', payment_status = 'Refunded', paid_amount = GREATEST(0, COALESCE(paid_amount, 0) - $1), updated_at = CURRENT_TIMESTAMP WHERE id = $2`,
          [refundAmount, payment.booking_id]
        );
        await tx.query(`UPDATE vehicles SET availability_status = 'Available' WHERE id = (SELECT vehicle_id FROM bookings WHERE id = $1)`, [payment.booking_id]);
        await tx.query(
          `INSERT INTO payment_verification_audit (payment_id, booking_id, actor_id, actor_email, actor_role, action, old_status, new_status, expected_amount, verified_amount, notes)
           VALUES ($1, $2, $3, $4, $5, 'REFUND_ISSUED', $6, 'Refunded', $7, $8, $9)`,
          [paymentId, payment.booking_id, req.user!.id, req.user!.email, req.user!.role, payment.status, payment.amount, refundAmount, reason || 'Refund processed by admin']
        );
      });

      await createNotification({
        userId: payment.user_id,
        title: `Refund Processed (#${payment.booking_id})`,
        message: `A refund of Rs. ${refundAmount.toLocaleString()} has been issued for Booking #${payment.booking_id}.`,
        type: 'payment',
        relatedBookingId: payment.booking_id,
      });

      await logAuditEvent(req.user!.id, req.user!.email, 'PROCESS_REFUND', 'refunds', `Processed Rs. ${refundAmount} refund for payment #${paymentId}`);
      return res.json({ success: true, message: `Refund of Rs. ${refundAmount.toLocaleString()} processed.` });
    } catch {
      return res.status(500).json({ success: false, message: 'Failed to process refund.' });
    }
  });

  // ADMIN: MANAGE SECURITY DEPOSIT (RELEASE / PARTIALLY DEDUCT / FORFEIT)
  app.patch('/api/v1/admin/deposits/:bookingId', authenticateUser, requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
    const bookingId = Number(req.params.bookingId);
    const { status, deduction_amount, deduction_reason } = req.body;
    try {
      const depRes = await dbQuery('SELECT * FROM security_deposits WHERE booking_id = $1', [bookingId]);
      if (depRes.rows.length === 0) return res.status(404).json({ success: false, message: 'Deposit record not found.' });
      const curDep = depRes.rows[0];

      await dbQuery(
        `UPDATE security_deposits SET status = $1, deduction_amount = $2, deduction_reason = $3, updated_at = CURRENT_TIMESTAMP WHERE booking_id = $4`,
        [status || 'Released', Number(deduction_amount || 0), deduction_reason || null, bookingId]
      );
      await dbQuery(
        `INSERT INTO payment_verification_audit (payment_id, booking_id, actor_id, actor_email, actor_role, action, old_status, new_status, expected_amount, verified_amount, notes)
         VALUES (NULL, $1, $2, $3, $4, 'DEPOSIT_UPDATED', $5, $6, $7, $8, $9)`,
        [
          bookingId,
          req.user!.id,
          req.user!.email,
          req.user!.role,
          curDep.status,
          status || 'Released',
          curDep.amount,
          Math.max(0, Number(curDep.amount) - Number(deduction_amount || 0)),
          deduction_reason || `Security deposit marked ${status || 'Released'}`,
        ]
      );
      await logAuditEvent(req.user!.id, req.user!.email, 'UPDATE_DEPOSIT', 'security_deposits', `Booking #${bookingId} deposit set to ${status} (deduction: Rs. ${deduction_amount || 0})`);
      return res.json({ success: true, message: `Security deposit updated to ${status}.` });
    } catch {
      return res.status(500).json({ success: false, message: 'Failed to update security deposit.' });
    }
  });
}
