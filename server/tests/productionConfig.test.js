import { afterEach, describe, expect, it, vi } from 'vitest';
import { env, validateProductionConfiguration } from '../src/config/env.js';
import { saveUploadedFile, readStoredFile } from '../src/services/storageService.js';
import { sendEmail, verifyEmailTransport } from '../src/services/emailService.js';
import { JALIFY_BRANDING } from '../../shared/branding.js';

const mocks = vi.hoisted(() => ({
  s3Send: vi.fn(),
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
  resendApiKey: 're_test-api-key',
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
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('production configuration', () => {
  it('accepts strong JWT, Resend, and durable S3 configuration', () => {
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

  it('rejects a missing Resend API key and local-only production storage', () => {
    expect(() =>
      validateProductionConfiguration({
        ...productionConfig,
        resendApiKey: '',
        storageDriver: 'local',
      })
    ).toThrow(/RESEND_API_KEY.*STORAGE_DRIVER=s3/);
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
  it('requires Resend configuration without sending a startup test email', async () => {
    Object.assign(env, productionConfig, { resendApiKey: '' });
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    await expect(
      verifyEmailTransport()
    ).rejects.toThrow('Production Resend configuration is required.');
    await expect(
      sendEmail({
        to: 'candidate@example.test',
        subject: 'Verification',
        text: 'Sensitive verification token',
        html: '<p>Verification</p>',
      })
    ).rejects.toMatchObject({ code: 'EMAIL_DELIVERY_FAILED' });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('sends email through Resend and preserves the response shape', async () => {
    Object.assign(env, productionConfig);
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ id: 'resend-message-id' }),
    });
    vi.stubGlobal('fetch', fetchMock);

    await expect(verifyEmailTransport()).resolves.toBeUndefined();
    expect(fetchMock).not.toHaveBeenCalled();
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
      messageId: 'resend-message-id',
    });
    const requestBody = JSON.parse(fetchMock.mock.calls[0][1].body);
    expect(fetchMock).toHaveBeenCalledWith(
      'https://api.resend.com/emails',
      expect.objectContaining({
        method: 'POST',
        headers: expect.objectContaining({
          Authorization: `Bearer ${productionConfig.resendApiKey}`,
        }),
      })
    );
    expect(requestBody).toMatchObject({
      from: `"${productionConfig.emailFromName}" <onboarding@resend.dev>`,
      to: 'candidate@example.test',
      subject: `[${JALIFY_BRANDING.companyName}] Verification`,
      text: 'Sensitive verification token',
      html: expect.stringContaining('<!doctype html>'),
    });
    expect(requestBody.html).toContain('<p>Verification</p>');
  });

  it('returns a sanitized error when configured Resend delivery fails', async () => {
    Object.assign(env, productionConfig);
    const fetchMock = vi.fn().mockResolvedValue({ ok: false });
    vi.stubGlobal('fetch', fetchMock);
    const errorLog = vi.spyOn(console, 'error');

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
