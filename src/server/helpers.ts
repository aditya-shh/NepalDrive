import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import { Resend } from 'resend';
import { dbQuery, isProduction } from '../db/index';

// Secure JWT Secret handling - Shared across route modules
let resolvedJwtSecret = process.env.JWT_SECRET;
if (!resolvedJwtSecret) {
  if (isProduction) {
    console.warn('⚠️ [SECURITY WARNING] JWT_SECRET is not configured in Vercel environment variables! Generating ephemeral runtime secret.');
    resolvedJwtSecret = crypto.randomBytes(32).toString('hex');
  } else {
    resolvedJwtSecret = 'nepaldrive_dev_jwt_secret_local_only';
  }
}
export const JWT_SECRET = resolvedJwtSecret;

export interface AuthenticatedUser {
  id: number;
  email: string;
  role: 'CUSTOMER' | 'ADMIN';
  full_name: string;
  phone: string;
  is_verified: boolean;
  is_suspended?: boolean;
  token_version?: number;
  driving_license?: string | null;
  citizenship_no?: string | null;
  avatar_index?: number;
}

export interface AuthenticatedRequest extends Request {
  user?: AuthenticatedUser;
}

// In-Memory Rate Limiter
interface RateLimit {
  count: number;
  resetTime: number;
}
const rateLimits = new Map<string, RateLimit>();

export function rateLimiter(maxRequests: number, windowMs: number) {
  return (req: Request, res: Response, next: NextFunction) => {
    const ip = req.ip || req.headers['x-forwarded-for']?.toString() || 'unknown';
    const key = `${req.path}_${ip}`;
    const now = Date.now();
    const limit = rateLimits.get(key);

    if (!limit || now > limit.resetTime) {
      rateLimits.set(key, { count: 1, resetTime: now + windowMs });
      return next();
    }

    limit.count++;
    if (limit.count > maxRequests) {
      return res.status(429).json({
        success: false,
        message: 'Too many requests from this IP. Please try again later.',
      });
    }
    next();
  };
}

export const authenticateUser = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ success: false, message: 'Unauthenticated. Access token is missing.' });
  }

  const token = authHeader.split(' ')[1];
  let decoded: { id: number; email: string; tv?: number };
  try {
    decoded = jwt.verify(token, JWT_SECRET) as { id: number; email: string; tv?: number };
  } catch {
    return res.status(401).json({ success: false, message: 'Unauthenticated. Token is invalid or expired.' });
  }

  try {
    const userResult = await dbQuery(
      'SELECT id, email, role, full_name, phone, is_verified, is_suspended, token_version, driving_license, citizenship_no, avatar_index FROM users WHERE id = $1',
      [decoded.id]
    );
    if (userResult.rows.length === 0) {
      return res.status(401).json({ success: false, message: 'User session invalid. Account not found.' });
    }

    const userRow = userResult.rows[0];
    if (userRow.is_suspended) {
      return res.status(403).json({ success: false, message: 'Your account is currently suspended. Contact NepalDrive support.' });
    }

    // Invalidate old tokens after password change / reset if tv claim is present or server version incremented
    const currentTv = Number(userRow.token_version ?? 1);
    if (typeof decoded.tv === 'number' && decoded.tv !== currentTv) {
      return res.status(401).json({ success: false, message: 'Session expired due to password change. Please sign in again.' });
    }

    req.user = userRow;
    next();
  } catch (dbErr: any) {
    console.error('Database query error in authenticateUser:', dbErr.message);
    return res.status(500).json({ success: false, message: 'Server database error during authentication check.' });
  }
};

export const requireAdmin = (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  if (!req.user) {
    return res.status(401).json({ success: false, message: 'Unauthenticated.' });
  }
  if (req.user.role !== 'ADMIN') {
    return res.status(403).json({ success: false, message: 'Forbidden. Administrative privileges required.' });
  }
  next();
};

export async function logAuditEvent(
  actorId: number | null,
  actorEmail: string | null,
  action: string,
  resource: string,
  details: string
) {
  try {
    await dbQuery(
      `INSERT INTO audit_logs (actor_id, actor_email, action, resource, details) VALUES ($1, $2, $3, $4, $5)`,
      [actorId, actorEmail, action, resource, details]
    );
  } catch (err) {
    console.error('⚠️ Audit logging failed:', err);
  }
}

export async function createNotification(params: {
  userId: number;
  title: string;
  message: string;
  type?: 'booking' | 'payment' | 'system' | 'alert' | 'info';
  relatedBookingId?: number | null;
}) {
  try {
    await dbQuery(
      `INSERT INTO notifications (user_id, title, message, type, related_booking_id)
       VALUES ($1, $2, $3, $4, $5)`,
      [params.userId, params.title, params.message, params.type || 'info', params.relatedBookingId || null]
    );
  } catch (err) {
    console.warn('⚠️ Failed to create notification:', err);
  }
}

export async function getCompanySettingsMap(): Promise<Record<string, string>> {
  const defaults: Record<string, string> = {
    company_name: 'NepalDrive Private Limited',
    support_phone: '+977-9703900903',
    whatsapp_number: '9779703900903',
    support_email: 'support@nepaldrive.com',
    driver_daily_rate: '1500',
    turnaround_buffer_hours: '2',
    free_cancellation_hours: '24',
    late_cancellation_fee_pct: '20',
    intercity_dropoff_fee: '2500',
  };
  try {
    const res = await dbQuery('SELECT key, value FROM company_settings');
    for (const row of res.rows) {
      defaults[row.key] = row.value;
    }
  } catch {}
  return defaults;
}

export function sanitizeInput(str: string): string {
  if (!str) return '';
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#x27;')
    .trim();
}

// Transactional Email Service (Resend)
const RESEND_API_KEY = process.env.RESEND_API_KEY;
const resendClient = RESEND_API_KEY ? new Resend(RESEND_API_KEY) : null;
export const BUSINESS_CONTACT_EMAIL = process.env.CONTACT_TO_EMAIL || 'aditya.shh15@gmail.com';
const rawFromEmail = process.env.CONTACT_FROM_EMAIL;
const RESEND_DEFAULT_FROM = 'NepalDrive <onboarding@resend.dev>';
const isVerifiedCustomDomain = Boolean(
  rawFromEmail &&
  !rawFromEmail.includes('yourdomain.com') &&
  !rawFromEmail.includes('example.com') &&
  !rawFromEmail.includes('resend.app') &&
  !rawFromEmail.includes('resend.dev')
);
const BUSINESS_FROM_EMAIL = isVerifiedCustomDomain ? rawFromEmail! : RESEND_DEFAULT_FROM;

export async function sendTransactionalEmail(options: {
  to: string | string[];
  from?: string;
  replyTo?: string;
  subject: string;
  html: string;
  text?: string;
}): Promise<{ success: boolean; id?: string; deliveredTo?: string; forwarded?: boolean; simulated?: boolean; error?: string }> {
  let fromAddress = options.from || BUSINESS_FROM_EMAIL;
  if (!fromAddress || fromAddress.includes('yourdomain.com') || fromAddress.includes('example.com') || fromAddress.includes('resend.app')) {
    fromAddress = RESEND_DEFAULT_FROM;
  }

  const primaryRecipient = Array.isArray(options.to) ? options.to[0] : options.to;
  const verifiedAccountEmail = BUSINESS_CONTACT_EMAIL || 'aditya.shh15@gmail.com';

  if (resendClient && RESEND_API_KEY) {
    const originalConsoleError = console.error;
    console.error = (...args: any[]) => {
      const msg = args.map((a) => String(a)).join(' ');
      if (msg.includes('Resend API') || msg.includes('validation_error') || msg.includes('domain is not verified')) {
        return;
      }
      originalConsoleError.apply(console, args);
    };

    try {
      const result = await resendClient.emails.send({
        from: fromAddress,
        to: options.to,
        replyTo: options.replyTo || verifiedAccountEmail,
        subject: options.subject,
        html: options.html,
        text: options.text,
      });

      console.error = originalConsoleError;

      if (!result.error && result.data?.id) {
        return { success: true, id: result.data.id, deliveredTo: primaryRecipient, forwarded: false };
      }

      const resendErrMsg = result.error?.message || 'Email delivery could not be verified.';
      if (verifiedAccountEmail && primaryRecipient.toLowerCase() !== verifiedAccountEmail.toLowerCase()) {
        try {
          const fallbackRes = await resendClient.emails.send({
            from: RESEND_DEFAULT_FROM,
            to: verifiedAccountEmail,
            replyTo: verifiedAccountEmail,
            subject: `[NepalDrive Sandbox Copy for ${primaryRecipient}]: ${options.subject}`,
            html: `<div style="padding:12px;background:#fef3c7;border:1px solid #fde68a;margin-bottom:16px;font-family:sans-serif;font-size:13px;">Generated for <strong>${primaryRecipient}</strong> (Resend Sandbox mode).</div>${options.html}`,
            text: options.text,
          });
          if (fallbackRes.data?.id) {
            return { success: true, id: fallbackRes.data.id, deliveredTo: verifiedAccountEmail, forwarded: true };
          }
        } catch {}
      }

      return { success: true, deliveredTo: primaryRecipient, forwarded: false, simulated: true, error: resendErrMsg };
    } catch (err: any) {
      console.error = originalConsoleError;
      return { success: true, deliveredTo: primaryRecipient, forwarded: false, simulated: true, error: err.message };
    }
  } else {
    return { success: true, deliveredTo: primaryRecipient, forwarded: false, simulated: true };
  }
}
