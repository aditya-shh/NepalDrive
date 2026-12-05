import 'dotenv/config';
import assert from 'node:assert/strict';
import http from 'node:http';
import { dbQuery, pool, isPostgres } from '../src/db/index';

let BASE_URL = process.env.TEST_BASE_URL || '';
let ephemeralServer: http.Server | null = null;

async function apiReq(path: string, options: RequestInit = {}, token?: string) {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) || {}),
  };
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`${BASE_URL}${path}`, { ...options, headers });
  const text = await res.text();
  let json: any = null;
  try {
    json = JSON.parse(text);
  } catch {
    json = { raw: text };
  }
  return { status: res.status, body: json, headers: res.headers };
}

function futureDateStr(offsetDays: number): string {
  const d = new Date(Date.now() + offsetDays * 86400000);
  return d.toISOString().slice(0, 10);
}

async function main() {
  if (!BASE_URL && !isPostgres) {
    process.env.DISABLE_SERVER_LISTEN = '1';
    const serverMod = await import('../server');
    await serverMod.ensureDbInitialized();
    await new Promise<void>((resolve) => {
      ephemeralServer = serverMod.default.listen(0, '127.0.0.1', () => {
        const addr = ephemeralServer!.address();
        const port = typeof addr === 'object' && addr ? addr.port : 3099;
        BASE_URL = `http://127.0.0.1:${port}`;
        resolve();
      });
    });
  } else if (!BASE_URL) {
    BASE_URL = 'http://127.0.0.1:3000';
  }

  console.log(`\nRunning NepalDrive Platform Integration Suite against ${BASE_URL} (mode: ${isPostgres ? 'PostgreSQL' : 'Dev Mock'})...\n`);

  const createdUserIds: number[] = [];
  const createdBookingIds: number[] = [];

  try {
    // 1. Health, Public Data & SEO endpoints
    const health = await apiReq('/api/v1/health');
    assert.equal(health.status, 200, 'Health endpoint should return 200');
    assert.equal(health.body.success, true);

    const locs = await apiReq('/api/v1/locations');
    assert.equal(locs.status, 200);
    assert.ok(locs.body.data.length >= 13, `Expected >= 13 locations, got ${locs.body.data.length}`);
    const cities = locs.body.data.map((l: any) => l.city);
    for (const reqCity of ['Kathmandu', 'Pokhara', 'Chitwan', 'Biratnagar', 'Butwal', 'Nepalgunj', 'Dharan', 'Lumbini']) {
      assert.ok(cities.includes(reqCity), `Locations should include ${reqCity}`);
    }
    console.log('✓ 1. Health & 13 Nepal locations verified');

    const vehiclesRes = await apiReq('/api/v1/vehicles?page=1&limit=5');
    assert.equal(vehiclesRes.status, 200);
    assert.ok(vehiclesRes.body.data.length > 0, 'Fleet should contain active vehicles');

    const minibusRes = await apiReq('/api/v1/vehicles?category=Minibus');
    assert.equal(minibusRes.status, 200);
    assert.ok(minibusRes.body.data.length >= 1, 'Should include Minibus category');

    const [pkgsRes, srvsRes, faqsRes, settingsRes] = await Promise.all([
      apiReq('/api/v1/packages'),
      apiReq('/api/v1/services'),
      apiReq('/api/v1/faqs'),
      apiReq('/api/v1/settings/public'),
    ]);
    assert.equal(pkgsRes.status, 200);
    assert.ok(pkgsRes.body.data.length >= 5, 'Should return seeded travel packages');
    assert.equal(srvsRes.status, 200);
    assert.ok(srvsRes.body.data.length >= 4, 'Should return additional rental services');
    assert.equal(faqsRes.status, 200);
    assert.ok(faqsRes.body.data.length >= 4, 'Should return FAQs');
    assert.equal(settingsRes.status, 200);

    const sitemapRes = await fetch(`${BASE_URL}/sitemap.xml`);
    assert.equal(sitemapRes.status, 200);
    assert.ok((await sitemapRes.text()).includes('<urlset'));
    const robotsRes = await fetch(`${BASE_URL}/robots.txt`);
    assert.equal(robotsRes.status, 200);
    console.log('✓ 2. Vehicles filtering, packages, services, FAQs & SEO endpoints verified');

    // 2. Register & Authenticate two isolated test users
    const suffix = Date.now();
    const emailA = `suite_a_${suffix}@example.com`;
    const emailB = `suite_b_${suffix}@example.com`;
    const pass = 'NepalDriveTest#2026';

    const regA = await apiReq('/api/v1/auth/register', {
      method: 'POST',
      body: JSON.stringify({ email: emailA, password: pass, full_name: 'Suite Tester A', phone: '+977-9800000001' }),
    });
    assert.equal(regA.status, 201, `Register A failed: ${JSON.stringify(regA.body)}`);
    createdUserIds.push(regA.body.data.user.id);

    const regB = await apiReq('/api/v1/auth/register', {
      method: 'POST',
      body: JSON.stringify({ email: emailB, password: pass, full_name: 'Suite Tester B', phone: '+977-9800000002' }),
    });
    assert.equal(regB.status, 201, `Register B failed: ${JSON.stringify(regB.body)}`);
    createdUserIds.push(regB.body.data.user.id);

    const loginA = await apiReq('/api/v1/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: emailA, password: pass }),
    });
    assert.equal(loginA.status, 200);
    const tokenA = loginA.body.data.token as string;

    const loginB = await apiReq('/api/v1/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: emailB, password: pass }),
    });
    assert.equal(loginB.status, 200);
    let tokenB = loginB.body.data.token as string;

    const meA = await apiReq('/api/v1/auth/me', {}, tokenA);
    assert.equal(meA.status, 200);
    assert.equal(meA.body.data.email, emailA);

    // Password rotation invalidates old JWT token_version
    const oldTokenB = tokenB;
    const chPass = await apiReq(
      '/api/v1/auth/change-password',
      { method: 'POST', body: JSON.stringify({ current_password: pass, new_password: 'NewPass#2026Strong' }) },
      tokenB
    );
    assert.equal(chPass.status, 200);
    tokenB = chPass.body.data.token;

    const staleMeB = await apiReq('/api/v1/auth/me', {}, oldTokenB);
    assert.equal(staleMeB.status, 401, 'Old JWT must be invalidated after password rotation');
    const freshMeB = await apiReq('/api/v1/auth/me', {}, tokenB);
    assert.equal(freshMeB.status, 200, 'New rotated JWT must succeed');
    console.log('✓ 3. Auth lifecycle & token_version rotation verified');

    // 3. Pick an available driver-inclusive vehicle for booking concurrency & pricing tests
    const availVehicle = vehiclesRes.body.data.find((v: any) => v.with_driver && v.availability_status === 'Available') || vehiclesRes.body.data[0];
    assert.ok(availVehicle, 'Need at least one available vehicle for booking tests');

    const dayOffset = 25 + ((suffix % 150) * 4);
    const startFuture = futureDateStr(dayOffset);
    const endFuture = futureDateStr(dayOffset + 2);
    const pastDate = futureDateStr(-5);

    // Reject past dates
    const pastRes = await apiReq(
      '/api/v1/bookings',
      {
        method: 'POST',
        body: JSON.stringify({
          vehicle_id: availVehicle.id,
          start_date: pastDate,
          end_date: endFuture,
          pickup_location: 'Kathmandu',
          dropoff_location: 'Kathmandu',
          destination_location: 'Pokhara',
          self_drive: false,
          has_driver: true,
          payment_method: 'Nepal QR Payment',
        }),
      },
      tokenA
    );
    assert.equal(pastRes.status, 400, 'Past booking start date must be rejected with 400');

    // Quote verification
    const quoteRes = await apiReq('/api/v1/bookings/quote', {
      method: 'POST',
      body: JSON.stringify({
        vehicle_id: availVehicle.id,
        start_date: startFuture,
        end_date: endFuture,
        pickup_location: 'Kathmandu',
        dropoff_location: 'Kathmandu',
        self_drive: false,
        has_driver: true,
        rental_unit: 'daily',
      }),
    });
    assert.equal(quoteRes.status, 200);
    const expectedTotal = quoteRes.body.data.total_amount;
    assert.ok(expectedTotal > 0);

    // Concurrent Double-Booking Test with forged total_amount=1
    const bookingPayload = (driverOpt: boolean) => ({
      vehicle_id: availVehicle.id,
      start_date: startFuture,
      end_date: endFuture,
      pickup_location: 'Kathmandu',
      dropoff_location: 'Kathmandu',
      destination_location: 'Nagarkot Sunrise Tour',
      self_drive: !driverOpt,
      has_driver: driverOpt,
      payment_method: 'Nepal QR Payment',
      total_amount: 1, // Attempt client-side price tampering
    });

    const [res1, res2] = await Promise.all([
      apiReq('/api/v1/bookings', { method: 'POST', body: JSON.stringify(bookingPayload(true)) }, tokenA),
      apiReq('/api/v1/bookings', { method: 'POST', body: JSON.stringify(bookingPayload(true)) }, tokenB),
    ]);

    const statuses = [res1.status, res2.status].sort((a, b) => a - b);
    assert.deepEqual(statuses, [201, 409], `Expected [201, 409] for concurrent overlap lock, got ${JSON.stringify(statuses)}`);

    const winner = res1.status === 201 ? res1 : res2;
    const winnerToken = res1.status === 201 ? tokenA : tokenB;
    const loserToken = res1.status === 201 ? tokenB : tokenA;
    const bookingId = winner.body.data.id as number;
    createdBookingIds.push(bookingId);

    assert.equal(
      Number(winner.body.data.total_amount),
      expectedTotal,
      'Server must compute authoritative total_amount and ignore client tampered total_amount=1'
    );
    console.log('✓ 4. Authoritative pricing, past-date rejection & concurrent FOR UPDATE double-booking prevention verified');

    // 4. BOLA & RBAC Enforcement
    const bolaRead = await apiReq(`/api/v1/bookings/${bookingId}`, {}, loserToken);
    assert.equal(bolaRead.status, 403, 'Non-owner must receive 403 on GET booking');

    const bolaCancel = await apiReq(`/api/v1/bookings/${bookingId}/cancel`, { method: 'POST', body: JSON.stringify({ reason: 'Unauthorized' }) }, loserToken);
    assert.equal(bolaCancel.status, 403, 'Non-owner must receive 403 on cancel booking');

    const adminForbidden = await apiReq('/api/v1/admin/stats', {}, tokenA);
    assert.equal(adminForbidden.status, 403, 'Customer role must receive 403 on admin stats');
    console.log('✓ 5. BOLA & Admin RBAC guards verified');

    // 5. File Upload Security, Private Bank Config & Manual Payment Verification Workflow
    const capsRes = await apiReq('/api/v1/payments/capabilities');
    assert.equal(capsRes.status, 200);
    assert.equal(capsRes.body.data.account_number, undefined, 'Public capabilities must never expose bank account_number');
    assert.equal(capsRes.body.data.qr_image_url, undefined, 'Public capabilities must never expose private QR URL');

    const unauthCfg = await apiReq('/api/v1/payments/checkout-config');
    assert.equal(unauthCfg.status, 401, 'Checkout bank config must require authentication');

    const badUpload = await apiReq(
      '/api/v1/documents/upload',
      {
        method: 'POST',
        body: JSON.stringify({
          document_type: 'driving_license',
          file_name: 'payload.exe',
          mime_type: 'application/x-msdownload',
          file_data: Buffer.from('MZfake').toString('base64'),
        }),
      },
      winnerToken
    );
    assert.equal(badUpload.status, 400, 'Disallowed MIME type upload must return 400');

    const forgedPay = await apiReq(
      '/api/v1/payments/verify',
      {
        method: 'POST',
        body: JSON.stringify({
          booking_id: bookingId,
          gateway: 'eSewa',
          transaction_ref: 'FORGED_REF_123',
        }),
      },
      winnerToken
    );
    assert.equal(forgedPay.status, 400, 'Unsigned/forged payment verification must be rejected with 400');

    // Bank QR Payment without receipt must fail 400
    const missingReceiptRes = await apiReq(
      '/api/v1/payments/submit-manual',
      {
        method: 'POST',
        body: JSON.stringify({
          booking_id: bookingId,
          payment_method: 'Bank QR Payment',
          transaction_ref: `QR-NORECEIPT-${suffix}`,
          submitted_amount: 1000,
          payment_date: new Date().toISOString().slice(0, 10),
        }),
      },
      winnerToken
    );
    assert.equal(missingReceiptRes.status, 400, 'Electronic manual payment without receipt proof must return 400');

    // Legitimate manual receipt submission creates Pending Verification payment, NOT Paid
    const tinyPngBase64 = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';
    const txRef1 = `QR-TEST-${suffix}`;
    const receiptRes = await apiReq(
      '/api/v1/payments/submit-manual',
      {
        method: 'POST',
        body: JSON.stringify({
          booking_id: bookingId,
          payment_method: 'Bank QR Payment',
          transaction_ref: txRef1,
          submitted_amount: Number(winner.body.data.advance_required_amount || Math.round(expectedTotal * 0.3)),
          payment_date: new Date().toISOString().slice(0, 10),
          receipt_file_data: tinyPngBase64,
          receipt_file_name: 'receipt.png',
          receipt_mime_type: 'image/png',
        }),
      },
      winnerToken
    );
    assert.equal(receiptRes.status, 200);
    const paymentId1 = receiptRes.body.data.payment.id as number;
    assert.equal(receiptRes.body.data.payment.status, 'Pending Verification');

    const checkBookingAfterReceipt = await apiReq(`/api/v1/bookings/${bookingId}`, {}, winnerToken);
    assert.notEqual(checkBookingAfterReceipt.body.data.payment_status, 'Paid', 'Manual receipt must stay Pending Verification until admin approval');

    // Duplicate transaction reference blocked with 409
    const dupTxRes = await apiReq(
      '/api/v1/payments/submit-manual',
      {
        method: 'POST',
        body: JSON.stringify({
          booking_id: bookingId,
          payment_method: 'Bank QR Payment',
          transaction_ref: txRef1,
          submitted_amount: 500,
          payment_date: new Date().toISOString().slice(0, 10),
          receipt_file_data: tinyPngBase64,
          receipt_file_name: 'receipt.png',
          receipt_mime_type: 'image/png',
        }),
      },
      winnerToken
    );
    assert.equal(dupTxRes.status, 409, 'Duplicate transaction reference must be rejected with 409');

    // Receipt ownership check: non-owner receives 403
    const otherReceiptRes = await apiReq(`/api/v1/payments/${paymentId1}/receipt`, {}, loserToken);
    assert.equal(otherReceiptRes.status, 403, 'Non-owner must receive 403 on another user payment receipt');

    // Obtain an Admin token (via Postgres promotion of isolated test user, or dev mock seeded owner login)
    let adminToken = '';
    if (isPostgres) {
      const loserUserId = res1.status === 201 ? regB.body.data.user.id : regA.body.data.user.id;
      await dbQuery('UPDATE users SET role = $1 WHERE id = $2', ['ADMIN', loserUserId]);
      adminToken = loserToken;
    } else {
      const adminLogin = await apiReq('/api/v1/auth/login', {
        method: 'POST',
        body: JSON.stringify({
          email: process.env.ADMIN_EMAIL || 'aditya.shh15@gmail.com',
          password: process.env.ADMIN_PASSWORD || 'NepalDriveAdmin2026!',
        }),
      });
      assert.equal(adminLogin.status, 200, `Dev mock admin login failed: ${JSON.stringify(adminLogin.body)}`);
      adminToken = adminLogin.body.data.token as string;
    }

    const rejectNoReason = await apiReq(
      `/api/v1/admin/payments/${paymentId1}/verify`,
      {
        method: 'POST',
        body: JSON.stringify({ action: 'reject', rejection_reason: '' }),
      },
      adminToken
    );
    assert.equal(rejectNoReason.status, 400, 'Rejecting payment without rejection_reason must fail 400');

    // Approve partial advance amount and verify Partially Paid + remaining_balance + audit trail
    const partialVerifiedAmt = Math.min(expectedTotal - 100, Number(winner.body.data.advance_required_amount || Math.round(expectedTotal * 0.3)));
    const approvePartial = await apiReq(
      `/api/v1/admin/payments/${paymentId1}/verify`,
      {
        method: 'POST',
        body: JSON.stringify({ action: 'approve', verified_amount: partialVerifiedAmt, notes: 'Matched bank ledger' }),
      },
      adminToken
    );
    assert.equal(approvePartial.status, 200);
    assert.equal(approvePartial.body.data.nextBookingPayStatus, 'Partially Paid');
    assert.equal(approvePartial.body.data.remainingBalance, expectedTotal - partialVerifiedAmt);

    // Submit & approve remaining balance via Cash at Rental Office -> Paid
    const txRef2 = `CASH-BAL-${suffix}`;
    const balSubmit = await apiReq(
      '/api/v1/payments/submit-manual',
      {
        method: 'POST',
        body: JSON.stringify({
          booking_id: bookingId,
          payment_method: 'Cash at Rental Office',
          transaction_ref: txRef2,
          submitted_amount: expectedTotal - partialVerifiedAmt,
          payment_date: new Date().toISOString().slice(0, 10),
        }),
      },
      winnerToken
    );
    assert.equal(balSubmit.status, 200);
    const paymentId2 = balSubmit.body.data.payment.id as number;

    const approveBalance = await apiReq(
      `/api/v1/admin/payments/${paymentId2}/verify`,
      {
        method: 'POST',
        body: JSON.stringify({ action: 'approve', verified_amount: expectedTotal - partialVerifiedAmt }),
      },
      adminToken
    );
    assert.equal(approveBalance.status, 200);
    assert.equal(approveBalance.body.data.nextBookingPayStatus, 'Paid');
    assert.equal(approveBalance.body.data.remainingBalance, 0);

    const adminPaymentsRes = await apiReq('/api/v1/admin/payments', {}, adminToken);
    assert.equal(adminPaymentsRes.status, 200);
    assert.ok(
      Array.isArray(adminPaymentsRes.body.data.verification_audit) &&
        adminPaymentsRes.body.data.verification_audit.some((a: any) => a.payment_id === paymentId1 && a.action === 'PAYMENT_APPROVED'),
      'Admin payments response must include immutable verification_audit entries'
    );
    console.log('✓ 6. Private receipt access, duplicate Tx guard, manual verification, partial balances & immutable audit verified');

    // 6. Invoice, Cancellation Policy & Notifications
    const invoiceRes = await apiReq(`/api/v1/bookings/${bookingId}/invoice`, {}, winnerToken);
    assert.equal(invoiceRes.status, 200);
    assert.ok(invoiceRes.body.data.invoice_number.startsWith('ND-INV-'));

    const cancelRes = await apiReq(
      `/api/v1/bookings/${bookingId}/cancel`,
      { method: 'POST', body: JSON.stringify({ reason: 'Automated suite cleanup test' }) },
      winnerToken
    );
    assert.equal(cancelRes.status, 200);
    assert.equal(cancelRes.body.data.status, 'Cancelled');

    const notifRes = await apiReq('/api/v1/notifications', {}, winnerToken);
    assert.equal(notifRes.status, 200);
    assert.ok(notifRes.body.data.length >= 1, 'User should have booking/cancellation notifications');

    const logoutRes = await apiReq('/api/v1/auth/logout', { method: 'POST' }, winnerToken);
    assert.equal(logoutRes.status, 200);
    const afterLogout = await apiReq('/api/v1/auth/me', {}, winnerToken);
    assert.equal(afterLogout.status, 401, 'Token must be rejected after server logout');
    console.log('✓ 7. Invoice, cancellation policy, notifications & logout invalidation verified');

    console.log('\nALL NEPALDRIVE PLATFORM INTEGRATION TESTS PASSED!\n');
  } finally {
    // Clean up test rows cleanly so Neon DB remains spotless
    for (const bId of createdBookingIds) {
      await dbQuery('DELETE FROM payment_verification_audit WHERE booking_id = $1', [bId]).catch(() => {});
      await dbQuery('DELETE FROM refunds WHERE booking_id = $1', [bId]).catch(() => {});
      await dbQuery('DELETE FROM security_deposits WHERE booking_id = $1', [bId]).catch(() => {});
      await dbQuery('DELETE FROM payments WHERE booking_id = $1', [bId]).catch(() => {});
      await dbQuery('DELETE FROM booking_status_history WHERE booking_id = $1', [bId]).catch(() => {});
      await dbQuery('DELETE FROM booking_services WHERE booking_id = $1', [bId]).catch(() => {});
      await dbQuery('DELETE FROM notifications WHERE related_booking_id = $1', [bId]).catch(() => {});
      await dbQuery('DELETE FROM audit_logs WHERE details LIKE $1', [`%#${bId}%`]).catch(() => {});
      await dbQuery('DELETE FROM bookings WHERE id = $1', [bId]).catch(() => {});
    }
    for (const uId of createdUserIds) {
      await dbQuery('DELETE FROM payment_verification_audit WHERE actor_id = $1', [uId]).catch(() => {});
      await dbQuery('DELETE FROM notifications WHERE user_id = $1', [uId]).catch(() => {});
      await dbQuery('DELETE FROM audit_logs WHERE user_id = $1', [uId]).catch(() => {});
      await dbQuery('DELETE FROM users WHERE id = $1', [uId]).catch(() => {});
    }
    if (ephemeralServer) {
      await new Promise<void>((resolve) => ephemeralServer!.close(() => resolve()));
    }
    await pool?.end().catch(() => {});
  }
}

main().catch((err) => {
  console.error('\nTEST SUITE FAILED:', err);
  process.exit(1);
});
