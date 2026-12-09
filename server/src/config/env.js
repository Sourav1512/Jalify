import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const serverRoot = path.resolve(__dirname, '../..');

dotenv.config({ path: path.join(serverRoot, '.env') });

export const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: Number(process.env.PORT || 5000),
  apiBaseUrl: process.env.API_BASE_URL || 'http://localhost:5000',
  clientUrl: process.env.CLIENT_URL || 'http://localhost:5173',
  mongodbUri: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/jalify',
  useInMemoryDb: process.env.USE_IN_MEMORY_DB === 'true',

  jwtSecret:
    process.env.JWT_SECRET ||
    (process.env.NODE_ENV === 'test'
      ? 'jalify-test-secret-key-at-least-32-chars'
      : 'jalify-dev-only-secret-change-in-production-env'),
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  cookieName: process.env.COOKIE_NAME || 'jalify_token',
  cookieSecure: process.env.COOKIE_SECURE === 'true' || process.env.NODE_ENV === 'production',
  cookieSameSite: process.env.COOKIE_SAME_SITE || 'lax',

  emailHost: process.env.EMAIL_HOST || '',
  emailPort: Number(process.env.EMAIL_PORT || 587),
  emailSecure: process.env.EMAIL_SECURE === 'true',
  emailUser: process.env.EMAIL_USER || '',
  emailPassword: process.env.EMAIL_PASSWORD || '',
  emailFromName: process.env.EMAIL_FROM_NAME || 'Jalify Recruitment',
  emailFromAddress: process.env.EMAIL_FROM_ADDRESS || 'careers@jalify.example',

  razorpayKeyId: (process.env.RAZORPAY_KEY_ID || '').trim(),
  razorpayKeySecret: (process.env.RAZORPAY_KEY_SECRET || '').trim(),
  razorpayWebhookSecret: (process.env.RAZORPAY_WEBHOOK_SECRET || '').trim(),
  paymentSimulatorEnabled: process.env.PAYMENT_SIMULATOR_ENABLED === 'true',

  storageDriver: process.env.STORAGE_DRIVER || 'local',
  maxUploadSizeMb: Number(process.env.MAX_UPLOAD_SIZE_MB || 5),
  uploadDir: path.join(serverRoot, 'storage', 'uploads'),

  companyContactEmail: process.env.COMPANY_CONTACT_EMAIL || 'careers@jalify.example',
  companySupportPhone: process.env.COMPANY_SUPPORT_PHONE || '+91-00000-00000',
};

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

export const isEmailConfigured = () =>
  Boolean(
    env.emailHost &&
      env.emailUser &&
      env.emailPassword &&
      !env.emailHost.includes('example.com') &&
      !env.emailPassword.includes('replace_with')
  );
