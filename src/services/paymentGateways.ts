import crypto from 'crypto';

export type ManualPaymentMethod =
  | 'Bank QR Payment'
  | 'Bank Transfer'
  | 'Cash at Rental Office'
  | 'Cash at Vehicle Pickup';

export type FutureGatewayMethod = 'eSewa' | 'Khalti' | 'Fonepay' | 'NEPALPAY QR';

export type SupportedGateway =
  | ManualPaymentMethod
  | FutureGatewayMethod
  | 'Nepal QR Payment'
  | 'Cash on Pickup'
  | 'Pay at Office';

export const MANUAL_PAYMENT_METHODS: ManualPaymentMethod[] = [
  'Bank QR Payment',
  'Bank Transfer',
  'Cash at Rental Office',
  'Cash at Vehicle Pickup',
];

const ESEWA_MERCHANT_CODE = process.env.ESEWA_MERCHANT_CODE || '';
const ESEWA_SECRET_KEY = process.env.ESEWA_SECRET_KEY || '';
const ESEWA_API_BASE_URL = process.env.ESEWA_API_BASE_URL || 'https://rc-epay.esewa.com.np';

const KHALTI_SECRET_KEY = process.env.KHALTI_SECRET_KEY || '';
const KHALTI_API_BASE_URL = process.env.KHALTI_API_BASE_URL || 'https://a.khalti.com/api/v2';

export function normalizePaymentMethod(raw: string): SupportedGateway {
  const clean = String(raw || '').trim();
  const lower = clean.toLowerCase();
  if (lower === 'bank qr payment' || lower === 'nepal qr payment' || lower === 'bank qr' || lower === 'qr') {
    return 'Bank QR Payment';
  }
  if (lower === 'bank transfer' || lower === 'manual bank transfer') {
    return 'Bank Transfer';
  }
  if (lower === 'cash at rental office' || lower === 'pay at office') {
    return 'Cash at Rental Office';
  }
  if (lower === 'cash at vehicle pickup' || lower === 'cash on pickup') {
    return 'Cash at Vehicle Pickup';
  }
  if (lower === 'esewa') return 'eSewa';
  if (lower === 'khalti') return 'Khalti';
  if (lower === 'fonepay') return 'Fonepay';
  if (lower === 'nepalpay qr') return 'NEPALPAY QR';
  return (clean as SupportedGateway) || 'Bank QR Payment';
}

export function isManualElectronicMethod(method: string): boolean {
  const norm = normalizePaymentMethod(method);
  return norm === 'Bank QR Payment' || norm === 'Bank Transfer';
}

export function isCashMethod(method: string): boolean {
  const norm = normalizePaymentMethod(method);
  return norm === 'Cash at Rental Office' || norm === 'Cash at Vehicle Pickup';
}

export function getGatewayCapabilities(paymentSettings?: any) {
  const accepted: string[] = Array.isArray(paymentSettings?.accepted_methods)
    ? paymentSettings.accepted_methods
    : [...MANUAL_PAYMENT_METHODS];
  const cashOffice = paymentSettings?.cash_at_office_enabled !== false && accepted.includes('Cash at Rental Office');
  const cashPickup = paymentSettings?.cash_on_pickup_enabled !== false && accepted.includes('Cash at Vehicle Pickup');

  return {
    esewa_configured: Boolean(ESEWA_MERCHANT_CODE && ESEWA_SECRET_KEY),
    khalti_configured: Boolean(KHALTI_SECRET_KEY),
    fonepay_configured: false,
    nepalpay_configured: false,
    bank_qr_enabled: accepted.includes('Bank QR Payment'),
    bank_transfer_enabled: accepted.includes('Bank Transfer'),
    cash_at_office_enabled: cashOffice,
    cash_on_pickup_enabled: cashPickup,
    accepted_methods: accepted.filter((m) => {
      if (m === 'Cash at Rental Office') return cashOffice;
      if (m === 'Cash at Vehicle Pickup') return cashPickup;
      return true;
    }),
    advance_type: paymentSettings?.advance_type === 'fixed' ? 'fixed' : 'percent',
    advance_value: Number(paymentSettings?.advance_value ?? 30),
    confirm_booking_on_advance: paymentSettings?.confirm_booking_on_advance !== false,
  };
}

export function signEsewaPayload(totalAmount: string, transactionUuid: string, productCode: string): string {
  const message = `total_amount=${totalAmount},transaction_uuid=${transactionUuid},product_code=${productCode}`;
  return crypto.createHmac('sha256', ESEWA_SECRET_KEY).update(message).digest('base64');
}

export function verifyEsewaResponseSignature(payload: Record<string, any>): boolean {
  if (!ESEWA_SECRET_KEY) return false;
  const signedFieldNames = String(payload.signed_field_names || '');
  const receivedSignature = String(payload.signature || '');
  if (!signedFieldNames || !receivedSignature) return false;

  const message = signedFieldNames
    .split(',')
    .map((field) => `${field}=${payload[field] ?? ''}`)
    .join(',');

  const expectedSignature = crypto.createHmac('sha256', ESEWA_SECRET_KEY).update(message).digest('base64');
  try {
    return crypto.timingSafeEqual(Buffer.from(receivedSignature), Buffer.from(expectedSignature));
  } catch {
    return false;
  }
}

export async function initiateGatewayPayment(params: {
  gateway: SupportedGateway;
  bookingId: number;
  amount: number;
  transactionRef: string;
  customerName: string;
  customerEmail: string;
  customerPhone?: string;
  originUrl: string;
  customInstructions?: string;
}): Promise<{
  mode: 'live' | 'manual_verification';
  configured: boolean;
  payment_url?: string;
  form_fields?: Record<string, string>;
  pidx?: string;
  instructions: string;
}> {
  const method = normalizePaymentMethod(params.gateway);

  if (method === 'eSewa') {
    if (!ESEWA_MERCHANT_CODE || !ESEWA_SECRET_KEY) {
      return {
        mode: 'manual_verification',
        configured: false,
        instructions:
          'eSewa merchant credentials are not configured on this server. Please complete payment via Bank QR or Bank Transfer and upload your receipt for administrator verification.',
      };
    }

    const totalStr = params.amount.toFixed(2);
    const signature = signEsewaPayload(totalStr, params.transactionRef, ESEWA_MERCHANT_CODE);
    return {
      mode: 'live',
      configured: true,
      payment_url: `${ESEWA_API_BASE_URL}/api/epay/main/v2/form`,
      form_fields: {
        amount: totalStr,
        tax_amount: '0',
        total_amount: totalStr,
        transaction_uuid: params.transactionRef,
        product_code: ESEWA_MERCHANT_CODE,
        product_service_charge: '0',
        product_delivery_charge: '0',
        success_url: `${params.originUrl}/#/account?payment=esewa_callback`,
        failure_url: `${params.originUrl}/#/account?payment=failed`,
        signed_field_names: 'total_amount,transaction_uuid,product_code',
        signature,
      },
      instructions: 'Redirecting to live eSewa gateway checkout.',
    };
  }

  if (method === 'Khalti') {
    if (!KHALTI_SECRET_KEY) {
      return {
        mode: 'manual_verification',
        configured: false,
        instructions:
          'Khalti merchant credentials are not configured on this server. Please complete payment via Bank QR or Bank Transfer and upload your receipt for administrator verification.',
      };
    }

    const res = await fetch(`${KHALTI_API_BASE_URL}/epayment/initiate/`, {
      method: 'POST',
      headers: {
        Authorization: `Key ${KHALTI_SECRET_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        return_url: `${params.originUrl}/#/account?payment=khalti_callback`,
        website_url: params.originUrl,
        amount: Math.round(params.amount * 100),
        purchase_order_id: params.transactionRef,
        purchase_order_name: `NepalDrive Booking #${params.bookingId}`,
        customer_info: {
          name: params.customerName,
          email: params.customerEmail,
          phone: params.customerPhone || '9800000000',
        },
      }),
    });

    const data: any = await res.json().catch(() => ({}));
    if (!res.ok || !data?.payment_url) {
      throw new Error(data?.detail || 'Khalti ePayment initiation failed.');
    }

    return {
      mode: 'live',
      configured: true,
      payment_url: data.payment_url,
      pidx: data.pidx,
      instructions: 'Redirecting to live Khalti ePayment portal.',
    };
  }

  if (method === 'Cash at Rental Office') {
    return {
      mode: 'manual_verification',
      configured: true,
      instructions:
        params.customInstructions ||
        'Pay the required NPR advance or balance directly at our NepalDrive rental office. Staff will verify and record your receipt.',
    };
  }

  if (method === 'Cash at Vehicle Pickup') {
    return {
      mode: 'manual_verification',
      configured: true,
      instructions:
        params.customInstructions ||
        'Pay in NPR cash at vehicle pickup handover. Your booking remains pending verification until confirmed by our dispatch team.',
    };
  }

  if (method === 'Bank Transfer') {
    return {
      mode: 'manual_verification',
      configured: true,
      instructions:
        params.customInstructions ||
        'Transfer the payable NPR amount to the configured bank account and submit your transaction reference, payment date, and bank slip/screenshot for administrator verification.',
    };
  }

  return {
    mode: 'manual_verification',
    configured: true,
    instructions:
      params.customInstructions ||
      'Scan the administrator-configured Bank QR code, complete the transfer, and upload your receipt, payment date, and transaction reference for verification.',
  };
}

export async function verifyLiveGatewayTransaction(params: {
  gateway: SupportedGateway;
  transactionRef: string;
  expectedAmount: number;
  encodedData?: string;
  pidx?: string;
}): Promise<{ verified: boolean; status: string; providerPayload?: any; reason?: string }> {
  const method = normalizePaymentMethod(params.gateway);

  if (method === 'eSewa') {
    if (!ESEWA_MERCHANT_CODE || !ESEWA_SECRET_KEY) {
      return {
        verified: false,
        status: 'NotConfigured',
        reason: 'eSewa credentials not configured on server; manual admin verification required.',
      };
    }

    if (params.encodedData) {
      try {
        const decoded = JSON.parse(Buffer.from(params.encodedData, 'base64').toString('utf8'));
        const sigValid = verifyEsewaResponseSignature(decoded);
        const amountMatches = Math.abs(parseFloat(decoded.total_amount) - params.expectedAmount) < 0.5;
        if (!sigValid || !amountMatches || decoded.status !== 'COMPLETE') {
          return { verified: false, status: 'Failed', providerPayload: decoded, reason: 'Invalid eSewa signature or amount mismatch.' };
        }
      } catch {
        return { verified: false, status: 'Failed', reason: 'Malformed eSewa callback payload.' };
      }
    }

    const statusUrl = `${ESEWA_API_BASE_URL}/api/epay/transaction/status/?product_code=${encodeURIComponent(ESEWA_MERCHANT_CODE)}&total_amount=${params.expectedAmount.toFixed(2)}&transaction_uuid=${encodeURIComponent(params.transactionRef)}`;
    const statusRes = await fetch(statusUrl);
    const statusJson: any = await statusRes.json().catch(() => ({}));
    if (statusRes.ok && statusJson.status === 'COMPLETE') {
      return { verified: true, status: 'Successful', providerPayload: statusJson };
    }
    return { verified: false, status: statusJson.status || 'Pending', providerPayload: statusJson, reason: 'eSewa status is not COMPLETE.' };
  }

  if (method === 'Khalti') {
    if (!KHALTI_SECRET_KEY || !params.pidx) {
      return {
        verified: false,
        status: 'NotConfigured',
        reason: 'Khalti lookup requires KHALTI_SECRET_KEY and pidx; manual admin verification required.',
      };
    }

    const res = await fetch(`${KHALTI_API_BASE_URL}/epayment/lookup/`, {
      method: 'POST',
      headers: {
        Authorization: `Key ${KHALTI_SECRET_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ pidx: params.pidx }),
    });
    const data: any = await res.json().catch(() => ({}));
    const expectedPaisa = Math.round(params.expectedAmount * 100);
    if (res.ok && data.status === 'Completed' && Math.abs(Number(data.total_amount) - expectedPaisa) <= 50) {
      return { verified: true, status: 'Successful', providerPayload: data };
    }
    return { verified: false, status: data.status || 'Failed', providerPayload: data, reason: 'Khalti payment not completed or amount mismatch.' };
  }

  return {
    verified: false,
    status: 'Pending Verification',
    reason: 'Manual payments cannot be self-confirmed and must be verified by an authorized administrator.',
  };
}
