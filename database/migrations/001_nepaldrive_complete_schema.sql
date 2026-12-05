-- NepalDrive Complete PostgreSQL Schema Migration
-- Compatible with Neon PostgreSQL 15+ (Idempotent)

ALTER TABLE users ADD COLUMN IF NOT EXISTS is_suspended BOOLEAN DEFAULT FALSE;
ALTER TABLE users ADD COLUMN IF NOT EXISTS token_version INTEGER DEFAULT 1;
ALTER TABLE users ADD COLUMN IF NOT EXISTS password_changed_at TIMESTAMP;

ALTER TABLE vehicles ADD COLUMN IF NOT EXISTS has_ac BOOLEAN DEFAULT TRUE;
ALTER TABLE vehicles ADD COLUMN IF NOT EXISTS luggage_capacity INTEGER DEFAULT 3;
ALTER TABLE vehicles ADD COLUMN IF NOT EXISTS hourly_rate NUMERIC(10, 2);
ALTER TABLE vehicles ADD COLUMN IF NOT EXISTS weekly_discount_pct NUMERIC(5, 2) DEFAULT 10;
ALTER TABLE vehicles ADD COLUMN IF NOT EXISTS monthly_discount_pct NUMERIC(5, 2) DEFAULT 20;
ALTER TABLE vehicles ADD COLUMN IF NOT EXISTS mileage_limit VARCHAR(120) DEFAULT 'Unlimited km';
ALTER TABLE vehicles ADD COLUMN IF NOT EXISTS fuel_policy VARCHAR(120) DEFAULT 'Full-to-Full';
ALTER TABLE vehicles ADD COLUMN IF NOT EXISTS cancellation_policy TEXT DEFAULT 'Free cancellation up to 24 hours before pickup; 20% fee within 24 hours.';
ALTER TABLE vehicles ADD COLUMN IF NOT EXISTS is_active BOOLEAN DEFAULT TRUE;
ALTER TABLE vehicles ADD COLUMN IF NOT EXISTS maintenance_notes TEXT;

CREATE TABLE IF NOT EXISTS drivers (
  id SERIAL PRIMARY KEY,
  full_name VARCHAR(255) NOT NULL,
  phone VARCHAR(50) NOT NULL,
  email VARCHAR(255),
  license_number VARCHAR(100) UNIQUE NOT NULL,
  license_expiry DATE,
  city VARCHAR(100) NOT NULL DEFAULT 'Kathmandu',
  experience_years INTEGER DEFAULT 5,
  daily_rate NUMERIC(10, 2) DEFAULT 1500,
  languages VARCHAR(255) DEFAULT 'Nepali, English, Hindi',
  availability_status VARCHAR(50) DEFAULT 'Available',
  is_active BOOLEAN DEFAULT TRUE,
  notes TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

ALTER TABLE bookings ADD COLUMN IF NOT EXISTS pickup_time VARCHAR(20) DEFAULT '09:00';
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS return_time VARCHAR(20) DEFAULT '18:00';
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS rental_unit VARCHAR(20) DEFAULT 'daily';
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS driver_id INTEGER REFERENCES drivers(id) ON DELETE SET NULL;
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS promo_code VARCHAR(50);
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS discount_amount NUMERIC(10, 2) DEFAULT 0;
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS services_amount NUMERIC(10, 2) DEFAULT 0;
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS pickup_fee NUMERIC(10, 2) DEFAULT 0;
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS late_fee NUMERIC(10, 2) DEFAULT 0;
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS cancellation_reason TEXT;

CREATE TABLE IF NOT EXISTS travel_packages (
  id SERIAL PRIMARY KEY,
  title VARCHAR(255) NOT NULL,
  slug VARCHAR(255) UNIQUE NOT NULL,
  category VARCHAR(100) NOT NULL,
  destination VARCHAR(255) NOT NULL,
  duration_days INTEGER NOT NULL DEFAULT 1,
  duration_label VARCHAR(100) NOT NULL,
  vehicle_type VARCHAR(100) NOT NULL,
  base_price NUMERIC(10, 2) NOT NULL,
  includes_driver BOOLEAN DEFAULT TRUE,
  highlights TEXT[] NOT NULL DEFAULT '{}',
  description TEXT NOT NULL,
  image_url TEXT NOT NULL,
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS package_bookings (
  id SERIAL PRIMARY KEY,
  user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
  package_id INTEGER REFERENCES travel_packages(id) ON DELETE RESTRICT,
  start_date DATE NOT NULL,
  travelers_count INTEGER NOT NULL DEFAULT 2,
  pickup_location VARCHAR(255) NOT NULL,
  custom_route_notes TEXT,
  total_amount NUMERIC(10, 2) NOT NULL,
  payment_method VARCHAR(100) DEFAULT 'Nepal QR Payment',
  payment_status VARCHAR(50) DEFAULT 'Pending',
  status VARCHAR(50) DEFAULT 'Pending',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS additional_services (
  id SERIAL PRIMARY KEY,
  name VARCHAR(150) NOT NULL,
  code VARCHAR(80) UNIQUE NOT NULL,
  price_type VARCHAR(20) NOT NULL DEFAULT 'per_day',
  price NUMERIC(10, 2) NOT NULL,
  description TEXT,
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS booking_services (
  id SERIAL PRIMARY KEY,
  booking_id INTEGER REFERENCES bookings(id) ON DELETE CASCADE,
  service_id INTEGER REFERENCES additional_services(id) ON DELETE SET NULL,
  service_name VARCHAR(150) NOT NULL,
  unit_price NUMERIC(10, 2) NOT NULL,
  calculated_amount NUMERIC(10, 2) NOT NULL
);

CREATE TABLE IF NOT EXISTS promo_codes (
  id SERIAL PRIMARY KEY,
  code VARCHAR(50) UNIQUE NOT NULL,
  discount_type VARCHAR(20) NOT NULL DEFAULT 'percent',
  discount_value NUMERIC(10, 2) NOT NULL,
  min_booking_amount NUMERIC(10, 2) DEFAULT 0,
  max_uses INTEGER DEFAULT 500,
  used_count INTEGER DEFAULT 0,
  expires_at TIMESTAMP,
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS booking_status_history (
  id SERIAL PRIMARY KEY,
  booking_id INTEGER REFERENCES bookings(id) ON DELETE CASCADE,
  old_status VARCHAR(50),
  new_status VARCHAR(50) NOT NULL,
  changed_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  notes TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS payments (
  id SERIAL PRIMARY KEY,
  booking_id INTEGER REFERENCES bookings(id) ON DELETE CASCADE,
  user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
  gateway VARCHAR(80) NOT NULL,
  amount NUMERIC(10, 2) NOT NULL,
  currency VARCHAR(10) DEFAULT 'NPR',
  status VARCHAR(50) DEFAULT 'Pending',
  transaction_ref VARCHAR(255) UNIQUE NOT NULL,
  provider_payload JSONB,
  receipt_url TEXT,
  notes TEXT,
  verified_at TIMESTAMP,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS refunds (
  id SERIAL PRIMARY KEY,
  payment_id INTEGER REFERENCES payments(id) ON DELETE SET NULL,
  booking_id INTEGER REFERENCES bookings(id) ON DELETE CASCADE,
  amount NUMERIC(10, 2) NOT NULL,
  reason TEXT NOT NULL,
  status VARCHAR(50) DEFAULT 'Processed',
  processed_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  processed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS security_deposits (
  id SERIAL PRIMARY KEY,
  booking_id INTEGER UNIQUE REFERENCES bookings(id) ON DELETE CASCADE,
  user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
  amount NUMERIC(10, 2) NOT NULL,
  status VARCHAR(50) DEFAULT 'Held',
  deduction_amount NUMERIC(10, 2) DEFAULT 0,
  deduction_reason TEXT,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS notifications (
  id SERIAL PRIMARY KEY,
  user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
  title VARCHAR(255) NOT NULL,
  message TEXT NOT NULL,
  type VARCHAR(50) DEFAULT 'info',
  related_booking_id INTEGER REFERENCES bookings(id) ON DELETE SET NULL,
  is_read BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS faqs (
  id SERIAL PRIMARY KEY,
  question TEXT NOT NULL,
  answer TEXT NOT NULL,
  category VARCHAR(80) DEFAULT 'General',
  sort_order INTEGER DEFAULT 0,
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS company_settings (
  key VARCHAR(120) PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Manual Payment Verification, Partial Payments & Configurable Bank/QR System
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS advance_required_amount NUMERIC(10, 2) DEFAULT 0;
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS paid_amount NUMERIC(10, 2) DEFAULT 0;
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS remaining_balance NUMERIC(10, 2) DEFAULT 0;

ALTER TABLE payments ADD COLUMN IF NOT EXISTS expected_amount NUMERIC(10, 2);
ALTER TABLE payments ADD COLUMN IF NOT EXISTS submitted_amount NUMERIC(10, 2);
ALTER TABLE payments ADD COLUMN IF NOT EXISTS payment_date DATE;
ALTER TABLE payments ADD COLUMN IF NOT EXISTS receipt_storage_key VARCHAR(255);
ALTER TABLE payments ADD COLUMN IF NOT EXISTS receipt_mime_type VARCHAR(100);
ALTER TABLE payments ADD COLUMN IF NOT EXISTS verified_by INTEGER REFERENCES users(id) ON DELETE SET NULL;
ALTER TABLE payments ADD COLUMN IF NOT EXISTS rejection_reason TEXT;

CREATE TABLE IF NOT EXISTS payment_settings (
  id INTEGER PRIMARY KEY DEFAULT 1,
  bank_name VARCHAR(255) DEFAULT '',
  account_holder VARCHAR(255) DEFAULT '',
  account_number VARCHAR(120) DEFAULT '',
  branch VARCHAR(255) DEFAULT '',
  qr_storage_key VARCHAR(255),
  qr_mime_type VARCHAR(100),
  payment_instructions TEXT DEFAULT 'Transfer the advance or full amount using the configured bank details or QR image, then upload your receipt and transaction reference for administrator verification.',
  advance_type VARCHAR(20) DEFAULT 'percent',
  advance_value NUMERIC(10, 2) DEFAULT 30,
  accepted_methods TEXT[] DEFAULT ARRAY['Bank QR Payment', 'Bank Transfer', 'Cash at Rental Office', 'Cash at Vehicle Pickup'],
  cash_at_office_enabled BOOLEAN DEFAULT TRUE,
  cash_on_pickup_enabled BOOLEAN DEFAULT TRUE,
  confirm_booking_on_advance BOOLEAN DEFAULT TRUE,
  updated_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

INSERT INTO payment_settings (id) VALUES (1) ON CONFLICT (id) DO NOTHING;

CREATE TABLE IF NOT EXISTS payment_verification_audit (
  id SERIAL PRIMARY KEY,
  payment_id INTEGER REFERENCES payments(id) ON DELETE CASCADE,
  booking_id INTEGER REFERENCES bookings(id) ON DELETE CASCADE,
  actor_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  actor_email VARCHAR(255),
  actor_role VARCHAR(50),
  action VARCHAR(80) NOT NULL,
  old_status VARCHAR(50),
  new_status VARCHAR(50),
  expected_amount NUMERIC(10, 2),
  verified_amount NUMERIC(10, 2),
  notes TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Indexes for fast queries & concurrency safety
CREATE INDEX IF NOT EXISTS idx_bookings_vehicle_dates ON bookings(vehicle_id, start_date, end_date);
CREATE INDEX IF NOT EXISTS idx_bookings_user_id ON bookings(user_id);
CREATE INDEX IF NOT EXISTS idx_payments_booking_id ON payments(booking_id);
CREATE INDEX IF NOT EXISTS idx_payments_status ON payments(status);
CREATE INDEX IF NOT EXISTS idx_payment_audit_payment_id ON payment_verification_audit(payment_id);
CREATE INDEX IF NOT EXISTS idx_notifications_user_read ON notifications(user_id, is_read);
CREATE INDEX IF NOT EXISTS idx_vehicles_type_status ON vehicles(type, availability_status);

