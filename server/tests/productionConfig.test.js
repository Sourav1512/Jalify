import { afterEach, describe, expect, it, vi } from 'vitest';
import { env, isEmailConfigured, validateProductionConfiguration } from '../src/config/env.js';
import { saveUploadedFile, readStoredFile } from '../src/services/storageService.js';
import { sendEmail, verifyEmailTransport } from '../src/services/emailService.js';
import { JALIFY_BRANDING } from '../../shared/branding.js';

const mocks = vi.hoisted(() => ({
  s3Send: vi.fn(),
  createTransport: vi.fn(),
  smtpSendMail: vi.fn(),
}));

vi.mock('nodemailer', () => ({
  default: {
    createTransport: (...args) => {
      mocks.createTransport(...args);
      return { sendMail: mocks.smtpSendMail };
    },
  },
}));

vi.mock('@aws-sdk/client-s3', () => ({
  S3Client: class {
    send(...args) {
      return mocks.s3Send(...args);
    }
  },
  PutObjectCommand: class {
    constructor(input) {
      Object.assign(this, input);
    }
  },
  GetObjectCommand: class {
    constructor(input) {
      Object.assign(this, input);
    }
  },
}));

const originalEnv = { ...env };
const productionConfig = {
  ...env,
  nodeEnv: 'production',
  jwtSecret: 'a'.repeat(64),
  clientUrl: 'https://jalify.example.test',
  smtpHost: 'smtp.gmail.com',
  smtpPort: 465,
  smtpSecure: true,
  smtpUser: 'test@gmail.com',
  smtpPass: 'test-gmail-app-password',
  emailFromName: 'Jalify Recruitment',
  emailFromAddress: 'test@gmail.com',
  storageDriver: 's3',
  s3Bucket: 'jalify-private-documents',
  s3Region: 'ap-south-1',
  s3AccessKeyId: 'test-storage-access-key',
  s3SecretAccessKey: 'test-storage-secret-key',
  s3Endpoint: '',
};

afterEach(() => {
  Object.assign(env, originalEnv);
  mocks.s3Send.mockReset();
  mocks.createTransport.mockReset();
  mocks.smtpSendMail.mockReset();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('production configuration', () => {
  it('accepts strong JWT, SMTP, and durable S3 configuration', () => {
    expect(() => validateProductionConfiguration(productionConfig)).not.toThrow();
    expect(isEmailConfigured(productionConfig)).toBe(true);
  });

  it.each([
    ['', 'missing'],
    ['short', 'weak'],
    ['jalify-dev-only-secret-change-in-production-env', 'development placeholder'],
  ])('rejects a %s JWT secret', (jwtSecret) => {
    expect(() =>
      validateProductionConfiguration({ ...productionConfig, jwtSecret })
    ).toThrow('JWT_SECRET');
  });

  it('rejects missing SMTP credentials and local-only production storage', () => {
    expect(() =>
      validateProductionConfiguration({
        ...productionConfig,
        smtpPass: '',
        storageDriver: 'local',
      })
    ).toThrow(/SMTP_HOST.*EMAIL_FROM_ADDRESS.*STORAGE_DRIVER=s3/);
  });

  it.each([
    { smtpPort: 0 },
    { smtpPort: 65536 },
    { smtpPort: 465.5 },
    { smtpSecure: null },
    { smtpPass: '   ' },
    { emailFromAddress: 'not-an-email' },
  ])('rejects invalid SMTP configuration %#', (overrides) => {
    expect(isEmailConfigured({ ...productionConfig, ...overrides })).toBe(false);
    expect(() =>
      validateProductionConfiguration({ ...productionConfig, ...overrides })
    ).toThrow(/SMTP_HOST/);
  });
});

describe('S3 document storage', () => {
  it('stores and reads documents through the configured S3 adapter', async () => {
    Object.assign(env, productionConfig);
    mocks.s3Send
      .mockResolvedValueOnce({})
      .mockResolvedValueOnce({
        Body: { transformToByteArray: async () => Uint8Array.from([1, 2, 3]) },
      });

    const metadata = await saveUploadedFile(
      {
        originalname: 'resume.pdf',
        mimetype: 'application/pdf',
        size: 12,
        buffer: Buffer.from('%PDF-1.4\n'),
      },
      'candidate-id'
    );
    const contents = await readStoredFile(metadata);

    expect(metadata.driver).toBe('s3');
    expect(mocks.s3Send).toHaveBeenCalledTimes(2);
    expect(mocks.s3Send.mock.calls[0][0]).toMatchObject({
      Bucket: productionConfig.s3Bucket,
      Key: metadata.storageKey,
      ContentType: 'application/pdf',
      ServerSideEncryption: 'AES256',
    });
    expect(contents).toEqual(Buffer.from([1, 2, 3]));
  });
});

describe('production email delivery', () => {
  it('requires SMTP configuration without sending a startup test email', async () => {
    Object.assign(env, productionConfig, { smtpPass: '' });
    const warningLog = vi.spyOn(console, 'warn');

    await expect(
      verifyEmailTransport()
    ).rejects.toThrow('Production SMTP configuration is required.');
    await expect(
      sendEmail({
        to: 'candidate@example.test',
        subject: 'Verification',
        text: 'Sensitive verification token',
        html: '<p>Verification</p>',
      })
    ).rejects.toMatchObject({ code: 'EMAIL_DELIVERY_FAILED' });
    expect(warningLog).toHaveBeenCalledWith(
      'Production SMTP configuration is incomplete; email delivery is unavailable.'
    );
    expect(JSON.stringify(warningLog.mock.calls)).not.toContain('test-gmail-app-password');
    expect(JSON.stringify(warningLog.mock.calls)).not.toContain('test@gmail.com');
    expect(mocks.createTransport).not.toHaveBeenCalled();
  });

  it('sends email through Gmail SMTP and preserves the response shape', async () => {
    Object.assign(env, productionConfig);
    mocks.smtpSendMail.mockResolvedValue({
      messageId: 'smtp-message-id',
      accepted: ['candidate@example.test'],
    });

    await expect(verifyEmailTransport()).resolves.toBeUndefined();
    expect(mocks.createTransport).not.toHaveBeenCalled();
    await expect(
      sendEmail({
        to: 'candidate@example.test',
        subject: 'Verification',
        text: 'Sensitive verification token',
        html: '<p>Verification</p>',
      })
    ).resolves.toEqual({
      delivered: true,
      simulated: false,
      messageId: 'smtp-message-id',
    });
    expect(mocks.createTransport).toHaveBeenCalledWith({
      host: productionConfig.smtpHost,
      port: productionConfig.smtpPort,
      secure: productionConfig.smtpSecure,
      connectionTimeout: 8000,
      greetingTimeout: 8000,
      socketTimeout: 15000,
      auth: {
        user: productionConfig.smtpUser,
        pass: productionConfig.smtpPass,
      },
    });
    expect(mocks.smtpSendMail).toHaveBeenCalledWith({
      from: `"${productionConfig.emailFromName}" <${productionConfig.emailFromAddress}>`,
      to: 'candidate@example.test',
      subject: `[${JALIFY_BRANDING.companyName}] Verification`,
      text: 'Sensitive verification token',
      html: expect.stringContaining('<!doctype html>'),
    });
    expect(mocks.smtpSendMail.mock.calls[0][0].html).toContain('<p>Verification</p>');
  });

  it('treats a successful SMTP call with no accepted recipients as delivery failure', async () => {
    Object.assign(env, productionConfig);
    mocks.smtpSendMail.mockResolvedValue({
      messageId: 'smtp-message-id',
      accepted: [],
      rejected: ['candidate@example.test'],
    });

    await expect(
      sendEmail({
        to: 'candidate@example.test',
        subject: 'Verification',
        text: 'Verification instructions',
        html: '<p>Verification</p>',
      })
    ).rejects.toMatchObject({
      code: 'EMAIL_DELIVERY_FAILED',
      message: 'Email delivery is temporarily unavailable.',
    });
  });

  it('returns a sanitized error when configured SMTP delivery fails', async () => {
    Object.assign(env, productionConfig);
    const smtpError = Object.assign(
      new Error(
        'SMTP auth failed: test-gmail-app-password Sensitive verification token reset-token recipient@example.test'
      ),
      {
        code: 'EAUTH',
        command: 'AUTH PLAIN',
        responseCode: 535,
      }
    );
    mocks.smtpSendMail.mockRejectedValue(smtpError);
    const errorLog = vi.spyOn(console, 'error');

    await expect(
      sendEmail({
        to: 'recipient@example.test',
        subject: 'Verification',
        text: 'Sensitive verification token reset-token',
        html: '<p>Verification token and reset-token</p>',
      })
    ).rejects.toMatchObject({
      code: 'EMAIL_DELIVERY_FAILED',
      message: 'Email delivery is temporarily unavailable.',
    });
    expect(errorLog).toHaveBeenCalledTimes(1);
    expect(errorLog).toHaveBeenCalledWith('SMTP email delivery failed', {
      code: 'EAUTH',
      command: 'AUTH PLAIN',
      responseCode: 535,
    });
    const loggedError = JSON.stringify(errorLog.mock.calls);
    for (const secret of [
      productionConfig.smtpPass,
      productionConfig.smtpUser,
      'Sensitive verification token',
      'reset-token',
      'recipient@example.test',
      smtpError.message,
      'message body',
    ]) {
      expect(loggedError).not.toContain(secret);
    }
    expect(mocks.smtpSendMail).toHaveBeenCalledTimes(1);
  });

  it('preserves non-production delivery failure behavior while logging only safe SMTP fields', async () => {
    Object.assign(env, productionConfig, { nodeEnv: 'test' });
    mocks.smtpSendMail.mockRejectedValue(
      Object.assign(new Error('Sensitive SMTP details'), {
        code: 'EAUTH',
        command: 'AUTH PLAIN',
        responseCode: 535,
      })
    );
    const errorLog = vi.spyOn(console, 'error');

    await expect(
      sendEmail({
        to: 'recipient@example.test',
        subject: 'Verification',
        text: 'Sensitive verification token',
        html: '<p>Verification token</p>',
      })
    ).resolves.toEqual({ delivered: false, error: 'Email delivery failed.' });
    expect(errorLog).toHaveBeenCalledWith('SMTP email delivery failed', {
      code: 'EAUTH',
      command: 'AUTH PLAIN',
      responseCode: 535,
    });
    const loggedError = JSON.stringify(errorLog.mock.calls);
    expect(loggedError).not.toContain('test-gmail-app-password');
    expect(loggedError).not.toContain('recipient@example.test');
    expect(loggedError).not.toContain('Sensitive verification token');
    expect(loggedError).not.toContain('Sensitive SMTP details');
  });
});
