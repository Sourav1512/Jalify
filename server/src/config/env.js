import dotenv from 'dotenv';
import { randomBytes } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const serverRoot = path.resolve(__dirname, '../..');

dotenv.config({ path: path.join(serverRoot, '.env') });

const nodeEnv = process.env.NODE_ENV || 'development';

export function normalizeOrigin(value) {
  try {
    const url = new URL(String(value).trim());
    if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) return '';
    return url.origin;
  } catch {
    return '';
  }
}

const configuredOrigins = (
  process.env.CLIENT_URLS ||
  process.env.ALLOWED_ORIGINS ||
  process.env.CLIENT_URL ||
  'http://localhost:5173'
)
  .split(',')
  .map(normalizeOrigin)
  .filter(Boolean);

export const env = {
  nodeEnv,
  port: Number(process.env.PORT || 5000),
  clientUrl: process.env.CLIENT_URL || 'http://localhost:5173',
  allowedOrigins: [...new Set(['https://jalify.vercel.app', ...configuredOrigins])],
  mongodbUri: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/jalify',
  useInMemoryDb: process.env.USE_IN_MEMORY_DB === 'true',

  jwtSecret: process.env.JWT_SECRET?.trim() || (nodeEnv === 'production' ? '' : randomBytes(32).toString('hex')),
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  cookieName: process.env.COOKIE_NAME || 'jalify_token',
  cookieSecure: nodeEnv === 'production' || process.env.COOKIE_SECURE === 'true',
  cookieSameSite: nodeEnv === 'production' ? 'lax' : process.env.COOKIE_SAME_SITE || 'lax',

  smtpHost: process.env.SMTP_HOST?.trim() || '',
  smtpPort: Number(process.env.SMTP_PORT || 0),
  smtpSecure:
    process.env.SMTP_SECURE === 'true'
      ? true
      : process.env.SMTP_SECURE === 'false'
        ? false
        : null,
  smtpUser: process.env.SMTP_USER?.trim() || '',
  smtpPass: process.env.SMTP_PASS || '',
  emailFromName: process.env.EMAIL_FROM_NAME || 'Jalify Recruitment',
  emailFromAddress: process.env.EMAIL_FROM_ADDRESS?.trim() || '',

  razorpayKeyId: (process.env.RAZORPAY_KEY_ID || '').trim(),
  razorpayKeySecret: (process.env.RAZORPAY_KEY_SECRET || '').trim(),
  razorpayWebhookSecret: (process.env.RAZORPAY_WEBHOOK_SECRET || '').trim(),
  paymentSimulatorEnabled: process.env.PAYMENT_SIMULATOR_ENABLED === 'true',

  storageDriver: process.env.STORAGE_DRIVER || 'local',
  s3Bucket: process.env.S3_BUCKET || '',
  s3Region: process.env.S3_REGION || '',
  s3AccessKeyId: process.env.S3_ACCESS_KEY_ID || '',
  s3SecretAccessKey: process.env.S3_SECRET_ACCESS_KEY || '',
  s3Endpoint: process.env.S3_ENDPOINT || '',
  maxUploadSizeMb: Number(process.env.MAX_UPLOAD_SIZE_MB || 5),
  uploadDir: path.join(serverRoot, 'storage', 'uploads'),

  companyContactEmail: process.env.COMPANY_CONTACT_EMAIL || 'careers@jalify.example',
  companySupportPhone: process.env.COMPANY_SUPPORT_PHONE || '+91-00000-00000',
};

function isWeakProductionJwtSecret(secret) {
  const normalized = String(secret || '').trim();
  return (
    Buffer.byteLength(normalized, 'utf8') < 32 ||
    /(?:replace[_ -]?with|change[_ -]?me|development|jalify[-_ ]?(?:dev|test)|your[_ -]?jwt)/i.test(
      normalized
    )
  );
}

export function isEmailConfigured(configuration = env) {
  const smtpHost = String(configuration.smtpHost || '').trim();
  const smtpUser = String(configuration.smtpUser || '').trim();
  const smtpPass = String(configuration.smtpPass || '');
  const emailFromAddress = String(configuration.emailFromAddress || '').trim();
  const placeholderPattern = /(?:replace[_ -]?with|your[_ -]?)/i;

  return Boolean(
    smtpHost &&
      !/\s/.test(smtpHost) &&
      !placeholderPattern.test(smtpHost) &&
      Number.isInteger(configuration.smtpPort) &&
      configuration.smtpPort >= 1 &&
      configuration.smtpPort <= 65535 &&
      typeof configuration.smtpSecure === 'boolean' &&
      smtpUser &&
      !placeholderPattern.test(smtpUser) &&
      smtpPass.trim() &&
      !placeholderPattern.test(smtpPass) &&
      /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailFromAddress)
  );
}

export function validateProductionConfiguration(configuration = env) {
  if (configuration.nodeEnv !== 'production') return;

  const missing = [];
  if (isWeakProductionJwtSecret(configuration.jwtSecret)) {
    missing.push('a strong JWT_SECRET (at least 32 bytes and not a placeholder)');
  }
  try {
    const clientUrl = new URL(configuration.clientUrl);
    const hostname = clientUrl.hostname.replace(/^\[|\]$/g, '').toLowerCase();
    if (
      clientUrl.protocol !== 'https:' ||
      ['localhost', '127.0.0.1', '0.0.0.0', '::1'].includes(hostname) ||
      hostname.endsWith('.localhost')
    ) {
      missing.push('a public HTTPS CLIENT_URL');
    }
  } catch {
    missing.push('a public HTTPS CLIENT_URL');
  }
  if (!isEmailConfigured(configuration)) {
    missing.push(
      'valid SMTP_HOST, SMTP_PORT, SMTP_SECURE, SMTP_USER, SMTP_PASS, and EMAIL_FROM_ADDRESS'
    );
  }

  let hasInsecureS3Endpoint = false;
  if (configuration.s3Endpoint) {
    try {
      hasInsecureS3Endpoint = new URL(configuration.s3Endpoint).protocol !== 'https:';
    } catch {
      hasInsecureS3Endpoint = true;
    }
  }
  if (
    configuration.storageDriver !== 's3' ||
    !configuration.s3Bucket ||
    !configuration.s3Region ||
    !configuration.s3AccessKeyId ||
    !configuration.s3SecretAccessKey ||
    hasInsecureS3Endpoint
  ) {
    missing.push(
      'STORAGE_DRIVER=s3 with S3_BUCKET, S3_REGION, both S3 credentials, and an HTTPS S3_ENDPOINT if used'
    );
  }

  if (missing.length) {
    throw new Error(`Invalid production configuration: ${missing.join('; ')}.`);
  }
}

export const isRazorpayConfigured = () =>
  Boolean(
    /^rzp_(test|live)_[A-Za-z0-9]+$/.test(env.razorpayKeyId.trim()) &&
      env.razorpayKeySecret.trim() &&
      !env.razorpayKeySecret.toLowerCase().includes('replace_with')
  );

export const isPaymentSimulatorEnabled = () =>
  env.paymentSimulatorEnabled && ['development', 'test'].includes(env.nodeEnv);

export function validatePaymentConfiguration() {
  const simulatorSetting = process.env.PAYMENT_SIMULATOR_ENABLED;
  if (simulatorSetting && !['true', 'false'].includes(simulatorSetting)) {
    throw new Error('PAYMENT_SIMULATOR_ENABLED must be either "true" or "false".');
  }

  if (env.nodeEnv === 'production') {
    const missing = [];
    if (!isRazorpayConfigured()) {
      missing.push('valid RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET');
    }
    if (
      !env.razorpayWebhookSecret.trim() ||
      env.razorpayWebhookSecret.toLowerCase().includes('replace_with') ||
      env.razorpayWebhookSecret.trim() === env.razorpayKeySecret.trim()
    ) {
      missing.push('a separate RAZORPAY_WEBHOOK_SECRET');
    }
    if (env.paymentSimulatorEnabled) {
      missing.push('PAYMENT_SIMULATOR_ENABLED=false');
    }
    if (missing.length) {
      throw new Error(`Invalid production payment configuration: ${missing.join(', ')} required.`);
    }
  }
}
