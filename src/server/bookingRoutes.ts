import { Express, Response } from 'express';
import { z } from 'zod';
import { dbQuery, withTransaction } from '../db/index';
import {
  AuthenticatedRequest,
  authenticateUser,
  requireAdmin,
  rateLimiter,
  logAuditEvent,
  createNotification,
  getCompanySettingsMap,
  sendTransactionalEmail,
} from './helpers';
import { getGatewayCapabilities, normalizePaymentMethod } from '../services/paymentGateways';

const quoteSchema = z.object({
  vehicle_id: z.number().int().positive(),
  start_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Start date must be YYYY-MM-DD'),
  end_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'End date must be YYYY-MM-DD'),
  pickup_location: z.string().min(2),
  dropoff_location: z.string().min(2),
  self_drive: z.boolean().default(true),
  has_driver: z.boolean().default(false),
  rental_unit: z.enum(['hourly', 'daily', 'weekly', 'monthly']).default('daily'),
  hours: z.number().int().min(1).max(24).optional(),
  service_ids: z.array(z.number().int().positive()).optional(),
  promo_code: z.string().optional(),
});

const createBookingSchema = quoteSchema.extend({
  destination_location: z.string().min(2, 'Please enter your travel destination route in Nepal'),
  payment_method: z.string().min(2),
  pickup_time: z.string().optional(),
  return_time: z.string().optional(),
  driving_license: z.string().optional().nullable(),
  citizenship_no: z.string().optional().nullable(),
});

function parseYmd(dateStr: string): Date {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

function getTodayUtc(): Date {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
}

async function computeAuthoritativePrice(
  queryFn: (text: string, params?: any[]) => Promise<{ rows: any[] }>,
  vehicle: any,
  input: z.infer<typeof quoteSchema>
) {
  const settings = await getCompanySettingsMap();
  const start = parseYmd(input.start_date);
  const end = parseYmd(input.end_date);
  const diffMs = end.getTime() - start.getTime();
  if (diffMs < 0) {
    throw new Error('Return date cannot be earlier than pickup date.');
  }

  const diffDays = Math.max(1, Math.ceil(diffMs / (1000 * 60 * 60 * 24)) || 1);
  const dailyRate = parseFloat(vehicle.price_per_day);
  const hourlyRate = vehicle.hourly_rate ? parseFloat(vehicle.hourly_rate) : Math.round(dailyRate * 0.18);

  let baseAmount = dailyRate * diffDays;
  let appliedPlanDiscountNote = '';

  if (input.rental_unit === 'hourly' && diffDays <= 1) {
    const billHours = Math.max(2, Math.min(12, input.hours || 4));
    baseAmount = Math.min(dailyRate, hourlyRate * billHours);
    appliedPlanDiscountNote = `Hourly plan (${billHours} hrs)`;
  } else if (diffDays >= 30 || input.rental_unit === 'monthly') {
    const pct = parseFloat(vehicle.monthly_discount_pct ?? '20');
    baseAmount = Math.round(dailyRate * diffDays * (1 - pct / 100));
    appliedPlanDiscountNote = `${pct}% Monthly fleet rate applied`;
  } else if (diffDays >= 7 || input.rental_unit === 'weekly') {
    const pct = parseFloat(vehicle.weekly_discount_pct ?? '10');
    baseAmount = Math.round(dailyRate * diffDays * (1 - pct / 100));
    appliedPlanDiscountNote = `${pct}% Weekly discount applied`;
  }

  const defaultDriverRate = parseFloat(settings.driver_daily_rate || '1500');
  const needsDriver = input.has_driver || !vehicle.self_drive;
  const driverAmount = needsDriver && vehicle.with_driver ? defaultDriverRate * diffDays : 0;

  // Intercity dropoff fee if pickup and dropoff cities differ
  const intercityFeeSetting = parseFloat(settings.intercity_dropoff_fee || '2500');
  const sameHub = input.pickup_location.trim().toLowerCase() === input.dropoff_location.trim().toLowerCase();
  const pickupFee = sameHub ? 0 : intercityFeeSetting;

  // Additional services
  let servicesAmount = 0;
  const selectedServices: Array<{ id: number; name: string; unit_price: number; calculated_amount: number }> = [];
  if (input.service_ids && input.service_ids.length > 0) {
    const srvRes = await queryFn('SELECT * FROM additional_services WHERE is_active = TRUE');
    for (const srv of srvRes.rows) {
      if (input.service_ids.includes(srv.id)) {
        const unit = parseFloat(srv.price);
        const calc = srv.price_type === 'per_day' ? unit * diffDays : unit;
        servicesAmount += calc;
        selectedServices.push({ id: srv.id, name: srv.name, unit_price: unit, calculated_amount: calc });
      }
    }
  }

  // Promo code discount (applied to rental subtotal before refundable security deposit)
  let discountAmount = 0;
  let appliedPromoCode: string | null = null;
  if (input.promo_code && input.promo_code.trim()) {
    const codeUpper = input.promo_code.trim().toUpperCase();
    const promoRes = await queryFn(
      `SELECT * FROM promo_codes WHERE UPPER(code) = $1 AND is_active = TRUE`,
      [codeUpper]
    );
    if (promoRes.rows.length > 0) {
      const promo = promoRes.rows[0];
      const notExpired = !promo.expires_at || new Date(promo.expires_at) > new Date();
      const underLimit = !promo.max_uses || Number(promo.used_count) < Number(promo.max_uses);
      const subtotal = baseAmount + driverAmount + servicesAmount + pickupFee;
      if (notExpired && underLimit && subtotal >= parseFloat(promo.min_booking_amount || '0')) {
        if (promo.discount_type === 'percent') {
          discountAmount = Math.round(subtotal * (parseFloat(promo.discount_value) / 100));
        } else {
          discountAmount = Math.min(subtotal, parseFloat(promo.discount_value));
        }
        appliedPromoCode = promo.code;
      }
    }
  }

  const securityDeposit = parseFloat(vehicle.security_deposit);
  const rentalTotal = Math.max(0, baseAmount + driverAmount + servicesAmount + pickupFee - discountAmount);
  const totalAmount = rentalTotal + securityDeposit;

  let paymentSettings: any = null;
  try {
    const psRes = await queryFn('SELECT * FROM payment_settings WHERE id = 1');
    paymentSettings = psRes.rows[0] || null;
  } catch {}
  const advType = paymentSettings?.advance_type === 'fixed' ? 'fixed' : 'percent';
  const advValue = Number(paymentSettings?.advance_value ?? 30);
  const advanceRequiredAmount =
    advType === 'fixed'
      ? Math.min(totalAmount, Math.max(0, Math.round(advValue)))
      : Math.min(totalAmount, Math.max(0, Math.round(totalAmount * (Math.min(100, Math.max(0, advValue)) / 100))));

  return {
    days: diffDays,
    base_amount: baseAmount,
    driver_amount: driverAmount,
    services_amount: servicesAmount,
    pickup_fee: pickupFee,
    discount_amount: discountAmount,
    applied_promo_code: appliedPromoCode,
    applied_plan_note: appliedPlanDiscountNote,
    security_deposit: securityDeposit,
    rental_subtotal: rentalTotal,
    total_amount: totalAmount,
    advance_required_amount: advanceRequiredAmount,
    advance_rule: { type: advType, value: advValue },
    selected_services: selectedServices,
  };
}

export function registerBookingRoutes(app: Express) {
  // 1. LIVE VEHICLE AVAILABILITY CALENDAR ENDPOINT
  app.get('/api/v1/vehicles/:id/availability', async (req, res) => {
    const vehicleId = Number(req.params.id);
    if (!vehicleId || isNaN(vehicleId)) {
      return res.status(400).json({ success: false, message: 'Invalid vehicle ID.' });
    }
    try {
      const vRes = await dbQuery('SELECT id, name, availability_status, is_active FROM vehicles WHERE id = $1', [vehicleId]);
      if (vRes.rows.length === 0) {
        return res.status(404).json({ success: false, message: 'Vehicle not found.' });
      }
      const bRes = await dbQuery(
        `SELECT id, start_date, end_date, status
         FROM bookings
         WHERE vehicle_id = $1
           AND status IN ('Pending', 'Awaiting Payment', 'Confirmed', 'Approved', 'Active')
           AND end_date >= CURRENT_DATE
         ORDER BY start_date ASC`,
        [vehicleId]
      );
      return res.json({
        success: true,
        data: {
          vehicle_id: vehicleId,
          availability_status: vRes.rows[0].availability_status,
          is_active: vRes.rows[0].is_active !== false,
          booked_ranges: bRes.rows,
        },
      });
    } catch (err: any) {
      return res.status(500).json({ success: false, message: 'Failed to load availability calendar.' });
    }
  });

  // 2. AUTHORITATIVE SERVER-SIDE PRICING QUOTE ENDPOINT
  app.post('/api/v1/bookings/quote', async (req, res) => {
    try {
      const payload = quoteSchema.parse(req.body);
      const vRes = await dbQuery('SELECT * FROM vehicles WHERE id = $1', [payload.vehicle_id]);
      if (vRes.rows.length === 0) {
        return res.status(404).json({ success: false, message: 'Vehicle not found.' });
      }
      const breakdown = await computeAuthoritativePrice(dbQuery, vRes.rows[0], payload);
      return res.json({ success: true, data: breakdown });
    } catch (err: any) {
      if (err instanceof z.ZodError) {
        return res.status(400).json({ success: false, message: err.issues[0]?.message || 'Invalid quote parameters', errors: err.issues });
      }
      return res.status(400).json({ success: false, message: err.message || 'Unable to compute price quote.' });
    }
  });

  // 3. TRANSACTIONAL BOOKING ENGINE WITH OVERLAP LOCKING & SERVER PRICING
  app.post(
    '/api/v1/bookings',
    authenticateUser,
    rateLimiter(20, 5 * 60 * 1000),
    async (req: AuthenticatedRequest, res: Response) => {
      try {
        const payload = createBookingSchema.parse(req.body);
        const user = req.user!;

        // Validate dates: block past dates and inverted ranges
        const today = getTodayUtc();
        const startDate = parseYmd(payload.start_date);
        const endDate = parseYmd(payload.end_date);

        if (startDate.getTime() < today.getTime()) {
          return res.status(400).json({
            success: false,
            message: 'Pickup date cannot be in the past. Please choose today or an upcoming travel date.',
          });
        }
        if (endDate.getTime() < startDate.getTime()) {
          return res.status(400).json({
            success: false,
            message: 'Return date must be on or after the pickup date.',
          });
        }

        const effectiveSelfDrive = payload.self_drive && !payload.has_driver ? true : payload.self_drive;
        // Conditional document requirement: Self-drive requires driving license & citizenship/passport;
        // Chauffeur-driven / driver-inclusive rentals only need user's profile or optional reference.
        const licenseClean = (payload.driving_license || user.driving_license || '').trim();
        const citizenshipClean = (payload.citizenship_no || user.citizenship_no || '').trim();

        if (effectiveSelfDrive && (!licenseClean || licenseClean.length < 3)) {
          return res.status(400).json({
            success: false,
            message: 'A valid driving license number is required for self-drive rentals.',
          });
        }
        if (effectiveSelfDrive && (!citizenshipClean || citizenshipClean.length < 3)) {
          return res.status(400).json({
            success: false,
            message: 'Citizenship or Passport number is required for self-drive rentals.',
          });
        }

        const createdBooking = await withTransaction(async (tx) => {
          // Lock vehicle row FOR UPDATE to prevent race-condition double bookings
          const vehicleRes = await tx.query('SELECT * FROM vehicles WHERE id = $1 FOR UPDATE', [payload.vehicle_id]);
          if (vehicleRes.rows.length === 0) {
            const e: any = new Error('Vehicle does not exist.');
            e.status = 404;
            throw e;
          }
          const vehicle = vehicleRes.rows[0];

          if (vehicle.is_active === false || vehicle.availability_status === 'Inactive') {
            const e: any = new Error(`Vehicle ${vehicle.name} is currently deactivated.`);
            e.status = 409;
            throw e;
          }
          if (vehicle.availability_status === 'Maintenance') {
            const e: any = new Error(`This vehicle (${vehicle.name}) is currently under scheduled maintenance.`);
            e.status = 409;
            throw e;
          }
          if (vehicle.availability_status === 'Rented') {
            const e: any = new Error(`This vehicle (${vehicle.name}) is currently rented out on an active trip.`);
            e.status = 409;
            throw e;
          }
          if (payload.self_drive && !vehicle.self_drive && !payload.has_driver) {
            const e: any = new Error(`${vehicle.name} is available with a certified driver only.`);
            e.status = 400;
            throw e;
          }

          // Overlap check across all blocking booking statuses
          const overlapResult = await tx.query(
            `SELECT id, start_date, end_date, status FROM bookings
             WHERE vehicle_id = $1
               AND status IN ('Confirmed', 'Pending', 'Awaiting Payment', 'Approved', 'Active')
               AND (
                 (start_date <= $2 AND end_date >= $2) OR
                 (start_date <= $3 AND end_date >= $3) OR
                 (start_date >= $2 AND end_date <= $3)
               )`,
            [payload.vehicle_id, payload.start_date, payload.end_date]
          );

          if (overlapResult.rows.length > 0) {
            const e: any = new Error('The selected vehicle is already booked or reserved for these dates. Please choose different travel dates.');
            e.status = 409;
            throw e;
          }

          const pricing = await computeAuthoritativePrice(tx.query, vehicle, payload);

          // Validate payment method against admin-configured accepted payment methods
          const psRes = await tx.query('SELECT * FROM payment_settings WHERE id = 1');
          const psRow = psRes.rows[0] || null;
          const caps = getGatewayCapabilities(psRow);
          const canonicalMethod = normalizePaymentMethod(payload.payment_method);
          const isConfiguredGateway =
            (canonicalMethod === 'eSewa' && caps.esewa_configured) ||
            (canonicalMethod === 'Khalti' && caps.khalti_configured);
          const isAllowedManual = caps.accepted_methods.includes(canonicalMethod);
          if (!isAllowedManual && !isConfiguredGateway) {
            const e: any = new Error(`Payment method "${canonicalMethod}" is currently not enabled by NepalDrive administration.`);
            e.status = 400;
            throw e;
          }

          const bookingRes = await tx.query(
            `INSERT INTO bookings (
              user_id, vehicle_id, start_date, end_date, pickup_time, return_time, rental_unit,
              pickup_location, dropoff_location, self_drive, has_driver,
              base_amount, driver_amount, deposit_amount, services_amount, pickup_fee, discount_amount, promo_code, total_amount,
              advance_required_amount, paid_amount, remaining_balance,
              payment_method, payment_status, status, driving_license, citizenship_no, destination_location
            ) VALUES (
              $1, $2, $3, $4, $5, $6, $7,
              $8, $9, $10, $11,
              $12, $13, $14, $15, $16, $17, $18, $19,
              $20, 0, $19,
              $21, 'Pending', 'Pending', $22, $23, $24
            ) RETURNING *`,
            [
              user.id,
              vehicle.id,
              payload.start_date,
              payload.end_date,
              payload.pickup_time || '09:00',
              payload.return_time || '18:00',
              payload.rental_unit,
              payload.pickup_location,
              payload.dropoff_location,
              payload.self_drive,
              payload.has_driver || !vehicle.self_drive,
              pricing.base_amount,
              pricing.driver_amount,
              pricing.security_deposit,
              pricing.services_amount,
              pricing.pickup_fee,
              pricing.discount_amount,
              pricing.applied_promo_code,
              pricing.total_amount,
              pricing.advance_required_amount,
              canonicalMethod,
              licenseClean || null,
              citizenshipClean || null,
              payload.destination_location,
            ]
          );

          const newBooking = bookingRes.rows[0];

          // Insert selected additional services
          for (const srv of pricing.selected_services) {
            await tx.query(
              `INSERT INTO booking_services (booking_id, service_id, service_name, unit_price, calculated_amount)
               VALUES ($1, $2, $3, $4, $5)`,
              [newBooking.id, srv.id, srv.name, srv.unit_price, srv.calculated_amount]
            );
          }

          // Increment promo code usage
          if (pricing.applied_promo_code) {
            await tx.query('UPDATE promo_codes SET used_count = used_count + 1 WHERE code = $1', [pricing.applied_promo_code]);
          }

          // Track refundable security deposit explicitly
          await tx.query(
            `INSERT INTO security_deposits (booking_id, user_id, amount, status)
             VALUES ($1, $2, $3, 'Held') ON CONFLICT (booking_id) DO NOTHING`,
            [newBooking.id, user.id, pricing.security_deposit]
          );

          // Initial status history entry
          await tx.query(
            `INSERT INTO booking_status_history (booking_id, old_status, new_status, changed_by, notes)
             VALUES ($1, NULL, 'Pending', $2, $3)`,
            [newBooking.id, user.id, `Booking submitted via ${payload.payment_method}`]
          );

          // Save user license/citizenship if provided and missing on profile
          if (licenseClean || citizenshipClean) {
            await tx.query(
              `UPDATE users SET
                driving_license = COALESCE($1, driving_license),
                citizenship_no = COALESCE($2, citizenship_no)
               WHERE id = $3`,
              [licenseClean || null, citizenshipClean || null, user.id]
            );
          }

          return { booking: newBooking, vehicle, pricing };
        });

        await createNotification({
          userId: user.id,
          title: `Booking #${createdBooking.booking.id} Created`,
          message: `Your reservation for ${createdBooking.vehicle.name} (${payload.start_date} to ${payload.end_date}) is Pending. Complete payment or receipt upload to lock your dates.`,
          type: 'booking',
          relatedBookingId: createdBooking.booking.id,
        });

        await logAuditEvent(
          user.id,
          user.email,
          'CREATE_BOOKING',
          'bookings',
          `Created booking #${createdBooking.booking.id} for ${createdBooking.vehicle.name} (${payload.start_date} to ${payload.end_date}). Total: Rs. ${createdBooking.pricing.total_amount}`
        );

        sendTransactionalEmail({
          to: user.email,
          subject: `Booking Confirmation #${createdBooking.booking.id} - ${createdBooking.vehicle.name} | NepalDrive`,
          html: `<div style="font-family:sans-serif;max-width:600px;margin:0 auto;padding:24px;border:1px solid #e7e5e4;border-radius:12px;">
            <h2 style="color:#0f172a;">Namaste ${user.full_name || 'Traveler'},</h2>
            <p>Your booking request <strong>#${createdBooking.booking.id}</strong> for <strong>${createdBooking.vehicle.name}</strong> has been logged.</p>
            <ul>
              <li><strong>Dates:</strong> ${payload.start_date} to ${payload.end_date}</li>
              <li><strong>Pickup Hub:</strong> ${payload.pickup_location}</li>
              <li><strong>Destination:</strong> ${payload.destination_location}</li>
              <li><strong>Rental Fare:</strong> Rs. ${createdBooking.pricing.rental_subtotal.toLocaleString()}</li>
              <li><strong>Refundable Security Deposit:</strong> Rs. ${createdBooking.pricing.security_deposit.toLocaleString()}</li>
              <li><strong>Total Payable:</strong> Rs. ${createdBooking.pricing.total_amount.toLocaleString()}</li>
            </ul>
            <p>Please complete payment verification in your NepalDrive dashboard.</p>
          </div>`,
        }).catch(() => {});

        return res.status(201).json({
          success: true,
          message: 'Booking created successfully! Complete payment verification to confirm your vehicle.',
          data: {
            ...createdBooking.booking,
            pricing_breakdown: createdBooking.pricing,
          },
        });
      } catch (err: any) {
        if (err instanceof z.ZodError) {
          return res.status(400).json({ success: false, message: err.issues[0]?.message || 'Invalid booking payload', errors: err.issues });
        }
        const statusCode = err?.status && err.status >= 400 && err.status < 500 ? err.status : 500;
        return res.status(statusCode).json({ success: false, message: err?.message || 'Booking failed.' });
      }
    }
  );

  // 4. USER'S OWN BOOKINGS (PRIVACY SCOPED)
  app.get('/api/v1/bookings', authenticateUser, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const result = await dbQuery(
        `SELECT b.*, v.name as vehicle_name, v.image_url, v.slug as vehicle_slug, v.type as vehicle_type,
                d.full_name as driver_name, d.phone as driver_phone,
                sd.status as deposit_status, sd.deduction_amount as deposit_deduction,
                (SELECT COUNT(*) FROM reviews r WHERE r.booking_id = b.id) > 0 as has_reviewed
         FROM bookings b
         JOIN vehicles v ON b.vehicle_id = v.id
         LEFT JOIN drivers d ON b.driver_id = d.id
         LEFT JOIN security_deposits sd ON sd.booking_id = b.id
         WHERE b.user_id = $1
         ORDER BY b.id DESC`,
        [req.user!.id]
      );
      return res.json({ success: true, data: result.rows });
    } catch (err) {
      return res.status(500).json({ success: false, message: 'Failed to load your bookings.' });
    }
  });

  // 5. ADMIN ALL BOOKINGS WITH DRIVER, DEPOSIT & VEHICLE METADATA
  app.get('/api/v1/admin/bookings', authenticateUser, requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const result = await dbQuery(
        `SELECT b.*, u.full_name as user_name, u.email as user_email, u.phone as user_phone,
                u.is_verified as user_is_verified, u.avatar_index as user_avatar_index,
                v.name as vehicle_name, v.image_url, v.type as vehicle_type,
                d.full_name as driver_name, d.phone as driver_phone,
                sd.status as deposit_status, sd.deduction_amount as deposit_deduction, sd.deduction_reason as deposit_reason,
                (SELECT COUNT(*) FROM reviews r WHERE r.booking_id = b.id) > 0 as has_reviewed
         FROM bookings b
         JOIN users u ON b.user_id = u.id
         JOIN vehicles v ON b.vehicle_id = v.id
         LEFT JOIN drivers d ON b.driver_id = d.id
         LEFT JOIN security_deposits sd ON sd.booking_id = b.id
         ORDER BY b.id DESC`
      );
      return res.json({ success: true, data: result.rows });
    } catch (err) {
      return res.status(500).json({ success: false, message: 'Failed to load admin bookings.' });
    }
  });

  // 6. SINGLE BOOKING DETAILS WITH SERVICES & HISTORY (BOLA PROTECTED)
  app.get('/api/v1/bookings/:id', authenticateUser, async (req: AuthenticatedRequest, res: Response) => {
    const user = req.user!;
    const bookingId = Number(req.params.id);
    if (!bookingId || isNaN(bookingId)) {
      return res.status(400).json({ success: false, message: 'Invalid booking ID.' });
    }

    try {
      const result = await dbQuery(
        `SELECT b.*, v.name as vehicle_name, v.image_url, v.slug as vehicle_slug, v.brand, v.model, v.year, v.fuel_policy, v.mileage_limit, v.cancellation_policy,
                u.full_name as user_name, u.email as user_email, u.phone as user_phone,
                d.full_name as driver_name, d.phone as driver_phone, d.license_number as driver_license,
                sd.status as deposit_status, sd.deduction_amount as deposit_deduction, sd.deduction_reason as deposit_reason
         FROM bookings b
         JOIN vehicles v ON b.vehicle_id = v.id
         JOIN users u ON b.user_id = u.id
         LEFT JOIN drivers d ON b.driver_id = d.id
         LEFT JOIN security_deposits sd ON sd.booking_id = b.id
         WHERE b.id = $1`,
        [bookingId]
      );

      if (result.rows.length === 0) {
        return res.status(404).json({ success: false, message: 'Booking not found.' });
      }

      const booking = result.rows[0];
      if (booking.user_id !== user.id && user.role !== 'ADMIN') {
        return res.status(403).json({ success: false, message: 'Forbidden. You do not have permission to view this booking.' });
      }

      const [servicesRes, historyRes, paymentsRes] = await Promise.all([
        dbQuery('SELECT * FROM booking_services WHERE booking_id = $1', [bookingId]),
        dbQuery('SELECT * FROM booking_status_history WHERE booking_id = $1 ORDER BY id DESC', [bookingId]),
        dbQuery('SELECT * FROM payments WHERE booking_id = $1 ORDER BY id DESC', [bookingId]),
      ]);

      return res.json({
        success: true,
        data: {
          ...booking,
          services: servicesRes.rows,
          status_history: historyRes.rows,
          payments: paymentsRes.rows,
        },
      });
    } catch (err) {
      return res.status(500).json({ success: false, message: 'Internal Server Error' });
    }
  });

  // 7. STRUCTURED BOOKING INVOICE ENDPOINT
  app.get('/api/v1/bookings/:id/invoice', authenticateUser, async (req: AuthenticatedRequest, res: Response) => {
    const user = req.user!;
    const bookingId = Number(req.params.id);
    try {
      const result = await dbQuery(
        `SELECT b.*, v.name as vehicle_name, v.brand, v.model, v.year, v.type as vehicle_type,
                u.full_name as user_name, u.email as user_email, u.phone as user_phone
         FROM bookings b
         JOIN vehicles v ON b.vehicle_id = v.id
         JOIN users u ON b.user_id = u.id
         WHERE b.id = $1`,
        [bookingId]
      );
      if (result.rows.length === 0) return res.status(404).json({ success: false, message: 'Booking not found.' });
      const b = result.rows[0];
      if (b.user_id !== user.id && user.role !== 'ADMIN') {
        return res.status(403).json({ success: false, message: 'Forbidden.' });
      }
      const servicesRes = await dbQuery('SELECT * FROM booking_services WHERE booking_id = $1', [bookingId]);
      const settings = await getCompanySettingsMap();

      return res.json({
        success: true,
        data: {
          invoice_number: `ND-INV-${String(b.id).padStart(5, '0')}`,
          issued_at: b.created_at,
          company: {
            name: settings.company_name,
            phone: settings.support_phone,
            email: settings.support_email,
            address: 'Lazimpat Road, Kathmandu 44600, Nepal',
          },
          customer: {
            name: b.user_name,
            email: b.user_email,
            phone: b.user_phone,
          },
          booking: b,
          services: servicesRes.rows,
          currency: 'NPR',
        },
      });
    } catch {
      return res.status(500).json({ success: false, message: 'Failed to generate invoice.' });
    }
  });

  // 8. MODIFY / EXTEND BOOKING DATES OR EARLY RETURN (WITH OVERLAP RE-CHECK)
  app.patch('/api/v1/bookings/:id', authenticateUser, async (req: AuthenticatedRequest, res: Response) => {
    const user = req.user!;
    const bookingId = Number(req.params.id);
    const { end_date, dropoff_location, action } = req.body;

    try {
      const updated = await withTransaction(async (tx) => {
        const bRes = await tx.query('SELECT * FROM bookings WHERE id = $1 FOR UPDATE', [bookingId]);
        if (bRes.rows.length === 0) {
          const e: any = new Error('Booking not found.');
          e.status = 404;
          throw e;
        }
        const booking = bRes.rows[0];
        if (booking.user_id !== user.id && user.role !== 'ADMIN') {
          const e: any = new Error('Forbidden.');
          e.status = 403;
          throw e;
        }
        if (['Cancelled', 'Completed', 'Rejected', 'Refunded'].includes(booking.status)) {
          const e: any = new Error(`Cannot modify a ${booking.status} booking.`);
          e.status = 400;
          throw e;
        }

        const newEndDateStr = end_date || String(booking.end_date).slice(0, 10);
        const startStr = String(booking.start_date).slice(0, 10);
        if (parseYmd(newEndDateStr).getTime() < parseYmd(startStr).getTime()) {
          const e: any = new Error('Return date cannot precede pickup date.');
          e.status = 400;
          throw e;
        }

        // Check if another booking overlaps the extended range
        const overlap = await tx.query(
          `SELECT id FROM bookings
           WHERE vehicle_id = $1 AND id <> $2
             AND status IN ('Confirmed', 'Pending', 'Awaiting Payment', 'Approved', 'Active')
             AND ((start_date <= $3 AND end_date >= $3) OR (start_date <= $4 AND end_date >= $4) OR (start_date >= $3 AND end_date <= $4))`,
          [booking.vehicle_id, bookingId, startStr, newEndDateStr]
        );
        if (overlap.rows.length > 0) {
          const e: any = new Error('Cannot extend booking: another traveler has reserved overlapping dates on this vehicle.');
          e.status = 409;
          throw e;
        }

        const vRes = await tx.query('SELECT * FROM vehicles WHERE id = $1', [booking.vehicle_id]);
        const vehicle = vRes.rows[0];
        const newDropoff = dropoff_location || booking.dropoff_location;
        const pricing = await computeAuthoritativePrice(tx.query, vehicle, {
          vehicle_id: vehicle.id,
          start_date: startStr,
          end_date: newEndDateStr,
          pickup_location: booking.pickup_location,
          dropoff_location: newDropoff,
          self_drive: booking.self_drive,
          has_driver: booking.has_driver,
          rental_unit: booking.rental_unit || 'daily',
          promo_code: booking.promo_code || undefined,
        });

        const updatedTotal = pricing.total_amount + Number(booking.services_amount || 0);
        const alreadyPaid = Number(booking.paid_amount || 0);
        const updatedRemaining = Math.max(0, updatedTotal - alreadyPaid);
        await tx.query(
          `UPDATE bookings
           SET end_date = $1, dropoff_location = $2, base_amount = $3, driver_amount = $4, pickup_fee = $5,
               total_amount = $6, advance_required_amount = $7, remaining_balance = $8, updated_at = CURRENT_TIMESTAMP
           WHERE id = $9`,
          [newEndDateStr, newDropoff, pricing.base_amount, pricing.driver_amount, pricing.pickup_fee, updatedTotal, pricing.advance_required_amount, updatedRemaining, bookingId]
        );

        const noteText = action === 'early_return'
          ? `Early return updated to ${newEndDateStr}`
          : `Booking dates/dropoff updated to end ${newEndDateStr} (${newDropoff})`;

        await tx.query(
          `INSERT INTO booking_status_history (booking_id, old_status, new_status, changed_by, notes)
           VALUES ($1, $2, $2, $3, $4)`,
          [bookingId, booking.status, user.id, noteText]
        );

        return { bookingId, newEndDateStr, total_amount: pricing.total_amount + Number(booking.services_amount || 0) };
      });

      await createNotification({
        userId: user.id,
        title: `Booking #${bookingId} Updated`,
        message: `Return date updated to ${updated.newEndDateStr}. Updated total: Rs. ${updated.total_amount.toLocaleString()}.`,
        type: 'booking',
        relatedBookingId: bookingId,
      });

      return res.json({ success: true, message: 'Booking modified successfully.', data: updated });
    } catch (err: any) {
      const status = err?.status && err.status >= 400 && err.status < 500 ? err.status : 500;
      return res.status(status).json({ success: false, message: err?.message || 'Failed to modify booking.' });
    }
  });

  // 9. CANCEL BOOKING WITH CANCELLATION POLICY, DEPOSIT RELEASE & NOTIFICATION
  app.post('/api/v1/bookings/:id/cancel', authenticateUser, async (req: AuthenticatedRequest, res: Response) => {
    const user = req.user!;
    const bookingId = Number(req.params.id);
    const reason = (req.body?.reason || 'Cancelled by customer').toString().slice(0, 300);

    try {
      const settings = await getCompanySettingsMap();
      const freeHours = Number(settings.free_cancellation_hours || '24');
      const lateFeePct = Number(settings.late_cancellation_fee_pct || '20');

      const cancelResult = await withTransaction(async (tx) => {
        const bookingRes = await tx.query('SELECT * FROM bookings WHERE id = $1 FOR UPDATE', [bookingId]);
        if (bookingRes.rows.length === 0) {
          const e: any = new Error('Booking not found.');
          e.status = 404;
          throw e;
        }
        const booking = bookingRes.rows[0];
        if (booking.user_id !== user.id && user.role !== 'ADMIN') {
          const e: any = new Error('Forbidden. You do not own this booking.');
          e.status = 403;
          throw e;
        }
        if (['Completed', 'Cancelled', 'Refunded'].includes(booking.status)) {
          const e: any = new Error(`Booking cannot be cancelled once it is ${booking.status}.`);
          e.status = 400;
          throw e;
        }

        const pickupDate = new Date(booking.start_date);
        const hoursUntilPickup = (pickupDate.getTime() - Date.now()) / (1000 * 60 * 60);
        const withinFreeWindow = hoursUntilPickup >= freeHours;

        const baseRental = Number(booking.base_amount || 0) + Number(booking.driver_amount || 0);
        const cancellationFee = withinFreeWindow ? 0 : Math.round(baseRental * (lateFeePct / 100));
        const refundableAmount = Math.max(0, Number(booking.total_amount || 0) - cancellationFee);

        const nextStatus = booking.payment_status === 'Paid' ? 'Cancelled' : 'Cancelled';
        await tx.query(
          `UPDATE bookings SET status = $1, cancellation_reason = $2, updated_at = CURRENT_TIMESTAMP WHERE id = $3`,
          [nextStatus, reason, bookingId]
        );

        await tx.query(`UPDATE vehicles SET availability_status = 'Available' WHERE id = $1 AND availability_status = 'Rented'`, [booking.vehicle_id]);
        await tx.query(`UPDATE security_deposits SET status = 'Released', updated_at = CURRENT_TIMESTAMP WHERE booking_id = $1`, [bookingId]);

        await tx.query(
          `INSERT INTO booking_status_history (booking_id, old_status, new_status, changed_by, notes)
           VALUES ($1, $2, 'Cancelled', $3, $4)`,
          [bookingId, booking.status, user.id, `${reason} (Cancellation fee: Rs. ${cancellationFee})`]
        );

        if (booking.payment_status === 'Paid') {
          await tx.query(
            `INSERT INTO refunds (booking_id, amount, reason, status, processed_by)
             VALUES ($1, $2, $3, 'Pending Review', $4)`,
            [bookingId, refundableAmount, `Booking cancelled (${withinFreeWindow ? 'Free window' : `${lateFeePct}% late fee applied`})`, user.id]
          );
        }

        return { booking, cancellationFee, refundableAmount, withinFreeWindow };
      });

      await createNotification({
        userId: cancelResult.booking.user_id,
        title: `Booking #${bookingId} Cancelled`,
        message: cancelResult.withinFreeWindow
          ? `Booking #${bookingId} cancelled cleanly within the free cancellation window.`
          : `Booking #${bookingId} cancelled with Rs. ${cancelResult.cancellationFee.toLocaleString()} late cancellation fee.`,
        type: 'alert',
        relatedBookingId: bookingId,
      });

      await logAuditEvent(user.id, user.email, 'CANCEL_BOOKING', 'bookings', `Cancelled booking #${bookingId}: ${reason}`);

      return res.json({
        success: true,
        message: 'Booking cancelled successfully.',
        data: {
          booking_id: bookingId,
          status: 'Cancelled',
          cancellation_fee: cancelResult.cancellationFee,
          refundable_amount: cancelResult.refundableAmount,
          within_free_window: cancelResult.withinFreeWindow,
        },
      });
    } catch (err: any) {
      const status = err?.status && err.status >= 400 && err.status < 500 ? err.status : 500;
      return res.status(status).json({ success: false, message: err?.message || 'Failed to cancel booking.' });
    }
  });
}
