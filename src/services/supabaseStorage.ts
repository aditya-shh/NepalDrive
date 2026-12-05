import crypto from 'crypto';
import fs from 'fs';
import path from 'path';

const SUPABASE_URL = process.env.SUPABASE_URL?.replace(/\/$/, '') || '';
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
const SUPABASE_BUCKET = process.env.SUPABASE_STORAGE_BUCKET || 'nepaldrive-kyc-private';
const isServerlessProd = Boolean(process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME);

export function isSupabaseStorageConfigured(): boolean {
  return Boolean(SUPABASE_URL && SUPABASE_SERVICE_ROLE_KEY);
}

/**
 * Resolves a safe local private directory for fallback storage (dev or ephemeral /tmp on serverless).
 * Strictly enforces path confinement to block traversal.
 */
export function resolveLocalPrivateDir(folder: 'documents' | 'receipts' | 'payment-qr'): string {
  const rootDir = isServerlessProd
    ? path.resolve('/tmp', 'nepaldrive_private_uploads')
    : path.resolve(process.cwd(), 'uploads');
  const dir = path.resolve(rootDir, folder);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  return dir;
}

export function resolveSafePrivateFilePath(
  folder: 'documents' | 'receipts' | 'payment-qr',
  storageKey: string
): string | null {
  const baseDir = resolveLocalPrivateDir(folder);
  const fileNameOnly = path.basename(storageKey.replace(/^\/+/, ''));
  if (!fileNameOnly || fileNameOnly !== storageKey.replace(/^\/+/, '').split('/').pop()) {
    return null;
  }
  const resolved = path.resolve(baseDir, fileNameOnly);
  if (!resolved.startsWith(baseDir + path.sep)) {
    return null;
  }
  return resolved;
}

/**
 * Uploads a private object (KYC document, payment receipt, or admin QR asset)
 * to Supabase Storage when configured, plus writes local private fallback when safe.
 * Uses server-side service_role credentials exclusively; never exposed to browser bundles.
 */
export async function uploadPrivateObjectToSupabase(
  storageKey: string,
  buffer: Buffer,
  mimeType: string,
  upsert = false
): Promise<{ uploaded: boolean; provider: 'supabase' | 'local'; path?: string; error?: string }> {
  if (!isSupabaseStorageConfigured()) {
    return { uploaded: false, provider: 'local' };
  }

  try {
    const cleanKey = storageKey.replace(/^\/+/, '');
    const uploadUrl = `${SUPABASE_URL}/storage/v1/object/${SUPABASE_BUCKET}/${cleanKey}`;
    const res = await fetch(uploadUrl, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`,
        apikey: SUPABASE_SERVICE_ROLE_KEY,
        'Content-Type': mimeType,
        'x-upsert': upsert ? 'true' : 'false',
      },
      body: new Uint8Array(buffer),
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      return { uploaded: false, provider: 'local', error: errText || `HTTP ${res.status}` };
    }

    return { uploaded: true, provider: 'supabase', path: cleanKey };
  } catch (err: any) {
    return { uploaded: false, provider: 'local', error: err?.message || 'Supabase upload failed' };
  }
}

// Backwards-compatible alias for KYC document upload
export const uploadPrivateDocumentToSupabase = uploadPrivateObjectToSupabase;

/**
 * Generates a short-lived signed URL for viewing a private object stored in Supabase Storage.
 */
export async function createSupabaseSignedUrl(
  storageKey: string,
  expiresInSeconds = 300
): Promise<string | null> {
  if (!isSupabaseStorageConfigured() || !storageKey) return null;

  try {
    const cleanKey = storageKey.replace(/^\/+/, '');
    const signEndpoint = `${SUPABASE_URL}/storage/v1/object/sign/${SUPABASE_BUCKET}/${cleanKey}`;
    const res = await fetch(signEndpoint, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`,
        apikey: SUPABASE_SERVICE_ROLE_KEY,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ expiresIn: expiresInSeconds }),
    });

    if (!res.ok) return null;
    const data: any = await res.json();
    if (data?.signedURL) {
      return data.signedURL.startsWith('http')
        ? data.signedURL
        : `${SUPABASE_URL}/storage/v1${data.signedURL}`;
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Downloads a private object directly via server-side Supabase credentials (used as secure proxy stream).
 */
export async function downloadPrivateObjectFromSupabase(
  storageKey: string
): Promise<{ buffer: Buffer; contentType: string } | null> {
  if (!isSupabaseStorageConfigured() || !storageKey) return null;

  try {
    const cleanKey = storageKey.replace(/^\/+/, '');
    const downloadUrl = `${SUPABASE_URL}/storage/v1/object/${SUPABASE_BUCKET}/${cleanKey}`;
    const res = await fetch(downloadUrl, {
      headers: {
        Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`,
        apikey: SUPABASE_SERVICE_ROLE_KEY,
      },
    });
    if (!res.ok) return null;
    const arrayBuffer = await res.arrayBuffer();
    return {
      buffer: Buffer.from(arrayBuffer),
      contentType: res.headers.get('content-type') || 'application/octet-stream',
    };
  } catch {
    return null;
  }
}

export function generatePrivateObjectHash(userId: number, originalFilename: string): string {
  return crypto
    .createHash('sha256')
    .update(`${userId}:${originalFilename}:${Date.now()}`)
    .digest('hex')
    .slice(0, 16);
}
