import { Express, Response } from 'express';
import { z } from 'zod';
import { dbQuery } from '../db/index';
import {
  AuthenticatedRequest,
  authenticateUser,
  requireAdmin,
  logAuditEvent,
  createNotification,
  getCompanySettingsMap,
} from './helpers';

export function registerPlatformRoutes(app: Express) {
  // ---------------------------------------------------------------------------
  // 1. NOTIFICATIONS (IN-APP CENTER)
  // ---------------------------------------------------------------------------
  app.get('/api/v1/notifications', authenticateUser, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const result = await dbQuery(
        'SELECT * FROM notifications WHERE user_id = $1 ORDER BY id DESC LIMIT 50',
        [req.user!.id]
      );
      const unreadCount = result.rows.filter((n) => !n.is_read).length;
      return res.json({ success: true, unread_count: unreadCount, data: result.rows });
    } catch {
      return res.status(500).json({ success: false, message: 'Failed to load notifications.' });
    }
  });

  app.patch('/api/v1/notifications/:id/read', authenticateUser, async (req: AuthenticatedRequest, res: Response) => {
    const id = Number(req.params.id);
    try {
      await dbQuery('UPDATE notifications SET is_read = TRUE WHERE id = $1 AND user_id = $2', [id, req.user!.id]);
      return res.json({ success: true });
    } catch {
      return res.status(500).json({ success: false, message: 'Failed to update notification.' });
    }
  });

  app.patch('/api/v1/notifications/read-all', authenticateUser, async (req: AuthenticatedRequest, res: Response) => {
    try {
      await dbQuery('UPDATE notifications SET is_read = TRUE WHERE user_id = $1', [req.user!.id]);
      return res.json({ success: true });
    } catch {
      return res.status(500).json({ success: false, message: 'Failed to mark notifications read.' });
    }
  });

  // ---------------------------------------------------------------------------
  // 2. PUBLIC SERVICES, PROMO VALIDATION, FAQS & SETTINGS
  // ---------------------------------------------------------------------------
  app.get('/api/v1/services', async (_req, res: Response) => {
    try {
      res.setHeader('Cache-Control', 'public, s-maxage=60, stale-while-revalidate=300');
      const resRows = await dbQuery('SELECT * FROM additional_services WHERE is_active = TRUE ORDER BY id ASC');
      return res.json({ success: true, data: resRows.rows });
    } catch {
      return res.status(500).json({ success: false, message: 'Failed to load additional services.' });
    }
  });

  app.post('/api/v1/promos/validate', async (req, res: Response) => {
    const { code, subtotal } = req.body || {};
    if (!code) return res.status(400).json({ success: false, message: 'Promo code is required.' });
    try {
      const resRow = await dbQuery('SELECT * FROM promo_codes WHERE UPPER(code) = $1 AND is_active = TRUE', [String(code).trim().toUpperCase()]);
      if (resRow.rows.length === 0) {
        return res.status(404).json({ success: false, message: 'Promo code is invalid or inactive.' });
      }
      const p = resRow.rows[0];
      if (p.expires_at && new Date(p.expires_at) <= new Date()) {
        return res.status(400).json({ success: false, message: 'This promo code has expired.' });
      }
      if (p.max_uses && Number(p.used_count) >= Number(p.max_uses)) {
        return res.status(400).json({ success: false, message: 'Promo code redemption limit reached.' });
      }
      if (subtotal && Number(subtotal) < parseFloat(p.min_booking_amount || '0')) {
        return res.status(400).json({
          success: false,
          message: `Minimum rental subtotal of Rs. ${parseFloat(p.min_booking_amount).toLocaleString()} required for ${p.code}.`,
        });
      }
      return res.json({ success: true, data: p });
    } catch {
      return res.status(500).json({ success: false, message: 'Failed to validate promo code.' });
    }
  });

  app.get('/api/v1/faqs', async (_req, res: Response) => {
    try {
      res.setHeader('Cache-Control', 'public, s-maxage=120, stale-while-revalidate=600');
      const resRows = await dbQuery('SELECT * FROM faqs WHERE is_active = TRUE ORDER BY sort_order ASC, id ASC');
      return res.json({ success: true, data: resRows.rows });
    } catch {
      return res.status(500).json({ success: false, message: 'Failed to load FAQs.' });
    }
  });

  app.get('/api/v1/settings/public', async (_req, res: Response) => {
    res.setHeader('Cache-Control', 'public, s-maxage=60, stale-while-revalidate=300');
    const settings = await getCompanySettingsMap();
    return res.json({ success: true, data: settings });
  });

  // ---------------------------------------------------------------------------
  // 3. TRAVEL PACKAGES (PUBLIC + CUSTOMER BOOKING + ADMIN CRUD)
  // ---------------------------------------------------------------------------
  app.get('/api/v1/packages', async (req, res: Response) => {
    try {
      res.setHeader('Cache-Control', 'public, s-maxage=60, stale-while-revalidate=300');
      const category = req.query.category?.toString();
      const rows = await dbQuery('SELECT * FROM travel_packages WHERE is_active = TRUE ORDER BY id ASC');
      const filtered = category && category !== 'All'
        ? rows.rows.filter((p) => p.category.toLowerCase().includes(category.toLowerCase()))
        : rows.rows;
      return res.json({ success: true, data: filtered });
    } catch {
      return res.status(500).json({ success: false, message: 'Failed to load travel packages.' });
    }
  });

  app.get('/api/v1/packages/:slug', async (req, res: Response) => {
    try {
      const r = await dbQuery('SELECT * FROM travel_packages WHERE slug = $1', [req.params.slug]);
      if (r.rows.length === 0) return res.status(404).json({ success: false, message: 'Package not found.' });
      return res.json({ success: true, data: r.rows[0] });
    } catch {
      return res.status(500).json({ success: false, message: 'Internal Server Error' });
    }
  });

  app.post('/api/v1/packages/:id/book', authenticateUser, async (req: AuthenticatedRequest, res: Response) => {
    const packageId = Number(req.params.id);
    const { start_date, travelers_count, pickup_location, custom_route_notes, payment_method } = req.body;

    if (!start_date || !pickup_location) {
      return res.status(400).json({ success: false, message: 'Start date and pickup location are required.' });
    }

    const startDt = new Date(start_date);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    if (isNaN(startDt.getTime()) || startDt < today) {
      return res.status(400).json({ success: false, message: 'Travel start date must be today or in the future.' });
    }

    try {
      const pkgRes = await dbQuery('SELECT * FROM travel_packages WHERE id = $1 AND is_active = TRUE', [packageId]);
      if (pkgRes.rows.length === 0) return res.status(404).json({ success: false, message: 'Travel package not found.' });
      const pkg = pkgRes.rows[0];

      const totalAmount = parseFloat(pkg.base_price);
      const result = await dbQuery(
        `INSERT INTO package_bookings (user_id, package_id, start_date, travelers_count, pickup_location, custom_route_notes, total_amount, payment_method, payment_status, status)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'Pending', 'Pending') RETURNING *`,
        [req.user!.id, packageId, start_date, Math.max(1, Number(travelers_count || 2)), pickup_location, custom_route_notes || null, totalAmount, payment_method || 'Nepal QR Payment']
      );

      await createNotification({
        userId: req.user!.id,
        title: `Package Booking #${result.rows[0].id} Confirmed`,
        message: `Your request for ${pkg.title} starting ${start_date} from ${pickup_location} has been logged.`,
        type: 'booking',
      });

      await logAuditEvent(req.user!.id, req.user!.email, 'BOOK_TRAVEL_PACKAGE', 'package_bookings', `Booked package ${pkg.title} (#${result.rows[0].id})`);

      return res.status(201).json({ success: true, message: 'Travel package booked successfully!', data: result.rows[0] });
    } catch {
      return res.status(500).json({ success: false, message: 'Failed to book travel package.' });
    }
  });

  app.get('/api/v1/package-bookings/my', authenticateUser, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const resRows = await dbQuery(
        `SELECT pb.*, tp.title as package_title, tp.destination, tp.duration_label, tp.image_url
         FROM package_bookings pb
         JOIN travel_packages tp ON pb.package_id = tp.id
         WHERE pb.user_id = $1
         ORDER BY pb.id DESC`,
        [req.user!.id]
      );
      return res.json({ success: true, data: resRows.rows });
    } catch {
      return res.status(500).json({ success: false, message: 'Failed to load package bookings.' });
    }
  });

  // ---------------------------------------------------------------------------
  // 4. ADMIN VEHICLE FULL EDIT + LOCATION EDIT + DRIVER MANAGEMENT
  // ---------------------------------------------------------------------------
  app.put('/api/v1/admin/vehicles/:id', authenticateUser, requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
    const id = Number(req.params.id);
    const b = req.body;
    try {
      const check = await dbQuery('SELECT * FROM vehicles WHERE id = $1', [id]);
      if (check.rows.length === 0) return res.status(404).json({ success: false, message: 'Vehicle not found.' });
      const cur = check.rows[0];

      const gallery = Array.isArray(b.image_gallery) && b.image_gallery.length > 0
        ? b.image_gallery
        : b.image_url ? [b.image_url] : cur.image_gallery;

      const updated = await dbQuery(
        `UPDATE vehicles SET
          name = $1, brand = $2, model = $3, year = $4, type = $5,
          price_per_day = $6, hourly_rate = $7, security_deposit = $8, seats = $9,
          has_ac = $10, luggage_capacity = $11, transmission = $12, fuel_type = $13,
          is_electric = $14, self_drive = $15, with_driver = $16, is_featured = $17,
          is_popular = $18, is_active = $19, availability_status = $20,
          mileage_limit = $21, fuel_policy = $22, cancellation_policy = $23,
          maintenance_notes = $24, image_url = $25, image_gallery = $26,
          pickup_locations = $27, description = $28, updated_at = CURRENT_TIMESTAMP
         WHERE id = $29 RETURNING *`,
        [
          b.name ?? cur.name,
          b.brand ?? cur.brand,
          b.model ?? cur.model,
          Number(b.year ?? cur.year),
          b.type ?? cur.type,
          Number(b.price_per_day ?? cur.price_per_day),
          b.hourly_rate !== undefined ? Number(b.hourly_rate) : cur.hourly_rate,
          Number(b.security_deposit ?? cur.security_deposit),
          Number(b.seats ?? cur.seats),
          b.has_ac !== undefined ? Boolean(b.has_ac) : cur.has_ac,
          Number(b.luggage_capacity ?? cur.luggage_capacity ?? 3),
          b.transmission ?? cur.transmission,
          b.fuel_type ?? cur.fuel_type,
          b.is_electric !== undefined ? Boolean(b.is_electric) : cur.is_electric,
          b.self_drive !== undefined ? Boolean(b.self_drive) : cur.self_drive,
          b.with_driver !== undefined ? Boolean(b.with_driver) : cur.with_driver,
          b.is_featured !== undefined ? Boolean(b.is_featured) : cur.is_featured,
          b.is_popular !== undefined ? Boolean(b.is_popular) : cur.is_popular,
          b.is_active !== undefined ? Boolean(b.is_active) : cur.is_active !== false,
          b.availability_status ?? cur.availability_status,
          b.mileage_limit ?? cur.mileage_limit ?? 'Unlimited km',
          b.fuel_policy ?? cur.fuel_policy ?? 'Full-to-Full',
          b.cancellation_policy ?? cur.cancellation_policy,
          b.maintenance_notes ?? cur.maintenance_notes,
          b.image_url ?? cur.image_url,
          gallery,
          Array.isArray(b.pickup_locations) ? b.pickup_locations : cur.pickup_locations,
          b.description ?? cur.description,
          id,
        ]
      );

      await logAuditEvent(req.user!.id, req.user!.email, 'UPDATE_VEHICLE', 'vehicles', `Updated vehicle #${id} (${updated.rows[0].name})`);
      return res.json({ success: true, message: 'Vehicle updated successfully.', data: updated.rows[0] });
    } catch (err: any) {
      return res.status(500).json({ success: false, message: err?.message || 'Failed to update vehicle.' });
    }
  });

  app.patch('/api/v1/admin/locations/:id', authenticateUser, requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
    const id = Number(req.params.id);
    const b = req.body;
    try {
      const check = await dbQuery('SELECT * FROM locations WHERE id = $1', [id]);
      if (check.rows.length === 0) return res.status(404).json({ success: false, message: 'Location not found.' });
      const cur = check.rows[0];
      const updated = await dbQuery(
        `UPDATE locations SET
          name = $1, city = $2, address = $3, latitude = $4, longitude = $5,
          is_active = $6, phone = $7, operating_hours = $8, description = $9, updated_at = CURRENT_TIMESTAMP
         WHERE id = $10 RETURNING *`,
        [
          b.name ?? cur.name,
          b.city ?? cur.city,
          b.address ?? cur.address,
          Number(b.latitude ?? cur.latitude),
          Number(b.longitude ?? cur.longitude),
          b.is_active !== undefined ? Boolean(b.is_active) : cur.is_active,
          b.phone ?? cur.phone,
          b.operating_hours ?? cur.operating_hours,
          b.description ?? cur.description,
          id,
        ]
      );
      await logAuditEvent(req.user!.id, req.user!.email, 'UPDATE_LOCATION', 'locations', `Updated hub #${id} (${updated.rows[0].name})`);
      return res.json({ success: true, data: updated.rows[0] });
    } catch {
      return res.status(500).json({ success: false, message: 'Failed to update location.' });
    }
  });

  // DRIVERS CRUD + ASSIGNMENT
  app.get('/api/v1/admin/drivers', authenticateUser, requireAdmin, async (_req, res: Response) => {
    try {
      const r = await dbQuery('SELECT * FROM drivers ORDER BY id DESC');
      return res.json({ success: true, data: r.rows });
    } catch {
      return res.status(500).json({ success: false, message: 'Failed to load drivers.' });
    }
  });

  app.post('/api/v1/admin/drivers', authenticateUser, requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
    const driverSchema = z.object({
      full_name: z.string().min(2),
      phone: z.string().min(6),
      email: z.string().email().optional().or(z.literal('')),
      license_number: z.string().min(4),
      city: z.string().min(2),
      experience_years: z.number().int().nonnegative().default(5),
      daily_rate: z.number().positive().default(1500),
      languages: z.string().optional(),
      notes: z.string().optional(),
    });
    try {
      const p = driverSchema.parse(req.body);
      const r = await dbQuery(
        `INSERT INTO drivers (full_name, phone, email, license_number, city, experience_years, daily_rate, languages, notes)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) RETURNING *`,
        [p.full_name, p.phone, p.email || null, p.license_number, p.city, p.experience_years, p.daily_rate, p.languages || 'Nepali, English', p.notes || '']
      );
      await logAuditEvent(req.user!.id, req.user!.email, 'CREATE_DRIVER', 'drivers', `Added driver ${p.full_name} (${p.city})`);
      return res.status(201).json({ success: true, data: r.rows[0] });
    } catch (err: any) {
      if (err instanceof z.ZodError) return res.status(400).json({ success: false, message: err.issues[0]?.message, errors: err.issues });
      return res.status(500).json({ success: false, message: err?.message || 'Failed to add driver.' });
    }
  });

  app.patch('/api/v1/admin/drivers/:id', authenticateUser, requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
    const id = Number(req.params.id);
    const { availability_status, is_active, city, phone, daily_rate } = req.body;
    try {
      const r = await dbQuery(
        `UPDATE drivers SET
          availability_status = COALESCE($1, availability_status),
          is_active = COALESCE($2, is_active),
          city = COALESCE($3, city),
          phone = COALESCE($4, phone),
          daily_rate = COALESCE($5, daily_rate),
          updated_at = CURRENT_TIMESTAMP
         WHERE id = $6 RETURNING *`,
        [availability_status || null, is_active ?? null, city || null, phone || null, daily_rate ?? null, id]
      );
      if (r.rows.length === 0) return res.status(404).json({ success: false, message: 'Driver not found.' });
      return res.json({ success: true, data: r.rows[0] });
    } catch {
      return res.status(500).json({ success: false, message: 'Failed to update driver.' });
    }
  });

  app.delete('/api/v1/admin/drivers/:id', authenticateUser, requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
    const id = Number(req.params.id);
    try {
      await dbQuery('DELETE FROM drivers WHERE id = $1', [id]);
      return res.json({ success: true, message: 'Driver removed.' });
    } catch {
      return res.status(500).json({ success: false, message: 'Failed to delete driver.' });
    }
  });

  app.post('/api/v1/admin/bookings/:id/assign-driver', authenticateUser, requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
    const bookingId = Number(req.params.id);
    const { driver_id } = req.body;
    try {
      const bRes = await dbQuery('SELECT * FROM bookings WHERE id = $1', [bookingId]);
      if (bRes.rows.length === 0) return res.status(404).json({ success: false, message: 'Booking not found.' });
      const dRes = await dbQuery('SELECT * FROM drivers WHERE id = $1', [Number(driver_id)]);
      if (dRes.rows.length === 0) return res.status(404).json({ success: false, message: 'Driver not found.' });

      const driver = dRes.rows[0];
      await dbQuery('UPDATE bookings SET driver_id = $1, has_driver = TRUE, updated_at = CURRENT_TIMESTAMP WHERE id = $2', [driver.id, bookingId]);
      await dbQuery(`UPDATE drivers SET availability_status = 'Assigned' WHERE id = $1`, [driver.id]);
      await dbQuery(
        `INSERT INTO booking_status_history (booking_id, old_status, new_status, changed_by, notes)
         VALUES ($1, $2, $2, $3, $4)`,
        [bookingId, bRes.rows[0].status, req.user!.id, `Assigned certified driver: ${driver.full_name} (${driver.phone})`]
      );

      await createNotification({
        userId: bRes.rows[0].user_id,
        title: `Driver Assigned for Booking #${bookingId}`,
        message: `${driver.full_name} (${driver.phone}) has been assigned to your trip.`,
        type: 'booking',
        relatedBookingId: bookingId,
      });

      return res.json({ success: true, message: `Driver ${driver.full_name} assigned to Booking #${bookingId}.` });
    } catch {
      return res.status(500).json({ success: false, message: 'Failed to assign driver.' });
    }
  });

  // ---------------------------------------------------------------------------
  // 5. ADMIN PACKAGES, PROMOS, SERVICES, FAQS, SETTINGS, USERS & ANALYTICS
  // ---------------------------------------------------------------------------
  app.get('/api/v1/admin/packages', authenticateUser, requireAdmin, async (_req, res: Response) => {
    try {
      const [pkgs, bookings] = await Promise.all([
        dbQuery('SELECT * FROM travel_packages ORDER BY id DESC'),
        dbQuery(
          `SELECT pb.*, tp.title as package_title, u.full_name as user_name, u.email as user_email, u.phone as user_phone
           FROM package_bookings pb
           JOIN travel_packages tp ON pb.package_id = tp.id
           JOIN users u ON pb.user_id = u.id
           ORDER BY pb.id DESC`
        ),
      ]);
      return res.json({ success: true, data: { packages: pkgs.rows, package_bookings: bookings.rows } });
    } catch {
      return res.status(500).json({ success: false, message: 'Failed to load packages data.' });
    }
  });

  app.post('/api/v1/admin/packages', authenticateUser, requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
    const b = req.body;
    try {
      const slug = (b.title || 'package').toLowerCase().replace(/[^a-z0-9]+/g, '-') + '-' + Date.now();
      const highlights = Array.isArray(b.highlights) ? b.highlights : String(b.highlights || '').split(',').map((s) => s.trim()).filter(Boolean);
      const r = await dbQuery(
        `INSERT INTO travel_packages (title, slug, category, destination, duration_days, duration_label, vehicle_type, base_price, includes_driver, highlights, description, image_url, is_active)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, TRUE) RETURNING *`,
        [b.title, slug, b.category || 'Tour Package', b.destination, Number(b.duration_days || 1), b.duration_label || `${b.duration_days || 1} Days`, b.vehicle_type || 'SUV', Number(b.base_price), b.includes_driver !== false, highlights, b.description || '', b.image_url || '/assets/images/hero_nepal_roadtrip_1791105653973.jpg']
      );
      return res.status(201).json({ success: true, data: r.rows[0] });
    } catch (err: any) {
      return res.status(500).json({ success: false, message: err?.message || 'Failed to create travel package.' });
    }
  });

  app.delete('/api/v1/admin/packages/:id', authenticateUser, requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
    try {
      await dbQuery('DELETE FROM travel_packages WHERE id = $1', [Number(req.params.id)]);
      return res.json({ success: true, message: 'Travel package removed.' });
    } catch {
      return res.status(500).json({ success: false, message: 'Cannot delete package with active bookings.' });
    }
  });

  app.patch('/api/v1/admin/package-bookings/:id', authenticateUser, requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
    const id = Number(req.params.id);
    const { status, payment_status } = req.body;
    try {
      await dbQuery('UPDATE package_bookings SET status = COALESCE($1, status), payment_status = COALESCE($2, payment_status), updated_at = CURRENT_TIMESTAMP WHERE id = $3', [status || null, payment_status || null, id]);
      return res.json({ success: true, message: 'Package booking updated.' });
    } catch {
      return res.status(500).json({ success: false, message: 'Failed to update package booking.' });
    }
  });

  // PROMO CODES CRUD
  app.get('/api/v1/admin/promos', authenticateUser, requireAdmin, async (_req, res: Response) => {
    try {
      const r = await dbQuery('SELECT * FROM promo_codes ORDER BY id DESC');
      return res.json({ success: true, data: r.rows });
    } catch {
      return res.status(500).json({ success: false, message: 'Failed to load promo codes.' });
    }
  });

  app.post('/api/v1/admin/promos', authenticateUser, requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
    const { code, discount_type, discount_value, min_booking_amount, max_uses } = req.body;
    if (!code || !discount_value) return res.status(400).json({ success: false, message: 'Code and discount_value required.' });
    try {
      const r = await dbQuery(
        `INSERT INTO promo_codes (code, discount_type, discount_value, min_booking_amount, max_uses, is_active)
         VALUES ($1, $2, $3, $4, $5, TRUE) RETURNING *`,
        [String(code).trim().toUpperCase(), discount_type || 'percent', Number(discount_value), Number(min_booking_amount || 0), Number(max_uses || 500)]
      );
      return res.status(201).json({ success: true, data: r.rows[0] });
    } catch (err: any) {
      return res.status(500).json({ success: false, message: err?.message || 'Failed to create promo code.' });
    }
  });

  app.delete('/api/v1/admin/promos/:id', authenticateUser, requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
    try {
      await dbQuery('DELETE FROM promo_codes WHERE id = $1', [Number(req.params.id)]);
      return res.json({ success: true });
    } catch {
      return res.status(500).json({ success: false, message: 'Failed to delete promo code.' });
    }
  });

  // FAQS & SETTINGS ADMIN
  app.post('/api/v1/admin/faqs', authenticateUser, requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
    const { category, question, answer, sort_order } = req.body;
    try {
      const r = await dbQuery(
        'INSERT INTO faqs (category, question, answer, sort_order, is_active) VALUES ($1, $2, $3, $4, TRUE) RETURNING *',
        [category || 'General', question, answer, Number(sort_order || 10)]
      );
      return res.status(201).json({ success: true, data: r.rows[0] });
    } catch {
      return res.status(500).json({ success: false, message: 'Failed to create FAQ.' });
    }
  });

  app.delete('/api/v1/admin/faqs/:id', authenticateUser, requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
    try {
      await dbQuery('DELETE FROM faqs WHERE id = $1', [Number(req.params.id)]);
      return res.json({ success: true });
    } catch {
      return res.status(500).json({ success: false, message: 'Failed to delete FAQ.' });
    }
  });

  app.put('/api/v1/admin/settings', authenticateUser, requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
    const updates = req.body as Record<string, string>;
    try {
      for (const [k, v] of Object.entries(updates)) {
        await dbQuery(
          `INSERT INTO company_settings (key, value, updated_at) VALUES ($1, $2, CURRENT_TIMESTAMP)
           ON CONFLICT (key) DO UPDATE SET value = $2, updated_at = CURRENT_TIMESTAMP`,
          [k, String(v)]
        );
      }
      await logAuditEvent(req.user!.id, req.user!.email, 'UPDATE_SETTINGS', 'company_settings', 'Updated platform pricing & contact settings.');
      return res.json({ success: true, message: 'Settings saved successfully.' });
    } catch {
      return res.status(500).json({ success: false, message: 'Failed to save settings.' });
    }
  });

  // CUSTOMER SUSPEND / UNSUSPEND + CUSTOMER DETAILS
  app.patch('/api/v1/admin/users/:id/suspend', authenticateUser, requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
    const targetId = Number(req.params.id);
    const { is_suspended } = req.body;
    try {
      const target = await dbQuery('SELECT email, role FROM users WHERE id = $1', [targetId]);
      if (target.rows.length === 0) return res.status(404).json({ success: false, message: 'User not found.' });
      if (target.rows[0].role === 'ADMIN') {
        return res.status(403).json({ success: false, message: 'Cannot suspend the primary administrator account.' });
      }
      await dbQuery('UPDATE users SET is_suspended = $1, token_version = COALESCE(token_version, 1) + 1 WHERE id = $2', [Boolean(is_suspended), targetId]);
      await logAuditEvent(req.user!.id, req.user!.email, Boolean(is_suspended) ? 'SUSPEND_USER' : 'UNSUSPEND_USER', 'users', `Admin set is_suspended=${Boolean(is_suspended)} for ${target.rows[0].email}`);
      return res.json({ success: true, message: Boolean(is_suspended) ? 'Customer account suspended.' : 'Customer account reactivated.' });
    } catch {
      return res.status(500).json({ success: false, message: 'Failed to update suspension status.' });
    }
  });

  app.get('/api/v1/admin/users/:id/details', authenticateUser, requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
    const targetId = Number(req.params.id);
    try {
      const [uRes, bRes, dRes] = await Promise.all([
        dbQuery('SELECT id, email, role, full_name, phone, is_verified, is_suspended, driving_license, citizenship_no, avatar_index, created_at FROM users WHERE id = $1', [targetId]),
        dbQuery('SELECT b.*, v.name as vehicle_name FROM bookings b JOIN vehicles v ON b.vehicle_id = v.id WHERE b.user_id = $1 ORDER BY b.id DESC', [targetId]),
        dbQuery('SELECT id, document_type, original_filename, verification_status, uploaded_at FROM user_documents WHERE user_id = $1 AND deleted_at IS NULL ORDER BY id DESC', [targetId]),
      ]);
      if (uRes.rows.length === 0) return res.status(404).json({ success: false, message: 'User not found.' });
      return res.json({ success: true, data: { user: uRes.rows[0], bookings: bRes.rows, documents: dRes.rows } });
    } catch {
      return res.status(500).json({ success: false, message: 'Failed to fetch customer details.' });
    }
  });
}
