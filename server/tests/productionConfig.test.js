import { afterEach, describe, expect, it, vi } from 'vitest';
import { env, validateProductionConfiguration } from '../src/config/env.js';
import { saveUploadedFile, readStoredFile } from '../src/services/storageService.js';
import { sendEmail, verifyEmailTransport } from '../src/services/emailService.js';

const mocks = vi.hoisted(() => ({
  s3Send: vi.fn(),
  createTransport: vi.fn(),
  verifyTransport: vi.fn(),
  sendMail: vi.fn(),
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

vi.mock('nodemailer', () => ({
  default: {
    createTransport: (...args) => {
      mocks.createTransport(...args);
      return { sendMail: mocks.sendMail, verify: mocks.verifyTransport };
    },
  },
}));

const originalEnv = { ...env };
const productionConfig = {
  ...env,
  nodeEnv: 'production',
  jwtSecret: 'a'.repeat(64),
  clientUrl: 'https://jalify.example.test',
  emailHost: 'smtp.mailprovider.test',
  emailUser: 'mailer',
  emailPassword: 'configured-smtp-password',
  emailFromAddress: 'notifications@jalify.test',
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
  mocks.verifyTransport.mockReset();
  mocks.sendMail.mockReset();
  vi.restoreAllMocks();
});

describe('production configuration', () => {
  it('accepts strong JWT, SMTP, and durable S3 configuration', () => {
    expect(() => validateProductionConfiguration(productionConfig)).not.toThrow();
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
        emailPassword: '',
        storageDriver: 'local',
      })
    ).toThrow(/SMTP credentials.*STORAGE_DRIVER=s3/);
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
  it('does not use the development fallback or report success when SMTP is unavailable', async () => {
    Object.assign(env, productionConfig, {
      emailHost: '',
      emailUser: '',
      emailPassword: '',
      emailFromAddress: '',
    });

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
    expect(mocks.createTransport).not.toHaveBeenCalled();
  });

  it('returns a sanitized error when configured SMTP delivery fails', async () => {
    Object.assign(env, productionConfig);
    mocks.verifyTransport.mockResolvedValue(undefined);
    mocks.sendMail.mockRejectedValue(new Error('SMTP error containing configured credentials'));
    const errorLog = vi.spyOn(console, 'error');

    await expect(verifyEmailTransport()).resolves.toBeUndefined();
    expect(mocks.verifyTransport).toHaveBeenCalledOnce();
    await expect(
      sendEmail({
        to: 'candidate@example.test',
        subject: 'Verification',
        text: 'Sensitive verification token',
        html: '<p>Verification</p>',
      })
    ).rejects.toMatchObject({
      code: 'EMAIL_DELIVERY_FAILED',
      message: 'Email delivery is temporarily unavailable.',
    });
    expect(errorLog).not.toHaveBeenCalled();
  });
});
