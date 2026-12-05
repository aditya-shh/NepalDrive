# NepalDrive Platform Architecture & Deployment Guide

## 1. System Architecture
- **Frontend**: React 19, TypeScript, Vite, Tailwind CSS (`src/pages/*`, `src/components/*`).
- **Backend**: Express.js (`server.ts` + modular registrars in `src/server/bookingRoutes.ts`, `src/server/paymentRoutes.ts`, `src/server/platformRoutes.ts`), packaged for both local Node (`tsx server.ts`) and Vercel Serverless (`api/index.ts`).
- **Database**: Neon PostgreSQL (`src/db/index.ts`, `pg` connection pool with TLS and idempotent startup schema bootstrap `database/migrations/001_nepaldrive_complete_schema.sql`).
- **Payments**: Server-authoritative eSewa v2 HMAC-SHA256 & Khalti ePayment v2 adapters (`src/services/paymentGateways.ts`), plus authenticated bank/QR receipt manual review (`POST /api/v1/payments/submit-receipt`).
- **KYC Storage**: Authenticated document storage under local `uploads/documents/` or private Supabase Storage bucket (`src/services/supabaseStorage.ts`) served only via short-lived signed tokens.

## 2. Database Schema & Migrations
- Core tables: `users`, `vehicles`, `locations`, `drivers`, `additional_services`, `promo_codes`, `bookings`, `booking_services`, `booking_status_history`, `payments`, `security_deposits`, `refunds`, `travel_packages`, `package_bookings`, `reviews`, `user_documents`, `rental_agreements`, `document_custody_records`, `notifications`, `faqs`, `company_settings`, `contact_enquiries`, `audit_logs`, `favorites`.
- **Single-Query Overlap Protection**: `POST /api/v1/bookings` executes inside `withTransaction`, acquires `FOR UPDATE` row lock on `vehicles`, checks active status overlaps (`Pending`, `Awaiting Payment`, `Confirmed`, `Approved`, `Active`), and computes all prices strictly from DB rates (`computeAuthoritativePrice`).
- Manual SQL migration file: `database/migrations/001_nepaldrive_complete_schema.sql`.

## 3. Environment Variables (Vercel & Local `.env`)

### Required in Production
- `DATABASE_URL`: Neon PostgreSQL pooled connection string (`sslmode=require`).
- `JWT_SECRET`: High-entropy random secret (`>= 32` characters). Required in `NODE_ENV=production` (never use fallback secrets).
- `APP_URL`: Public HTTPS origin (e.g. `https://nepal-drive.vercel.app`) used for CORS, eSewa/Khalti callbacks, sitemap, and reset emails.

### Fleet Owner Account & Notifications
- `ADMIN_EMAIL`: Initial owner email seeded if absent.
- `ADMIN_PASSWORD`: Initial owner password (used only when inserting/bootstrapping the owner user).
- `RESEND_API_KEY`: Enables transactional email delivery for booking confirmations, enquiry replies, and password resets.

### Live Payment Gateways (Optional — defaults to manual receipt review if unset)
- `ESEWA_MERCHANT_CODE`, `ESEWA_SECRET_KEY`, `ESEWA_ENVIRONMENT` (`uat` or `prod`)
- `KHALTI_SECRET_KEY`, `KHALTI_ENVIRONMENT` (`sandbox` or `prod`)

### Private Object Storage (Optional)
- `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_DOCS_BUCKET`

## 4. Vercel Deployment Checklist
1. Configure all required environment variables (`DATABASE_URL`, `JWT_SECRET`, `APP_URL`) in Vercel Project Settings -> Environment Variables.
2. Run `npm run build` (`vite build` + `esbuild` bundle for server + Vercel entrypoint check).
3. Verify `vercel.json` routes `/api/(.*)` to `/api/index.ts` and SPA routes to `/index.html`.
4. After deployment, verify `GET /api/v1/health`, `GET /api/v1/locations`, `GET /api/v1/vehicles`, and `POST /api/v1/auth/login` against production URL.

## 5. Backups & Operations
- Neon automated branch snapshots / PITR protect against accidental mutations; schedule periodic `pg_dump` exports for compliance archives.
- Audit log entries in `audit_logs` record authentication, booking mutations, payment approvals, deposit settlements, and admin actions.
