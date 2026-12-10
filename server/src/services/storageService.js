import fs from 'node:fs/promises';
import path from 'node:path';
import { v4 as uuidv4 } from 'uuid';
import { GetObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { env } from '../config/env.js';
import { verifyFileMagicBytes } from '../middleware/upload.js';
import { AppError } from '../utils/errors.js';

const MIME_TO_EXT = {
  'application/pdf': '.pdf',
  'image/png': '.png',
  'image/jpeg': '.jpg',
};

let s3Client;

function sanitizeOriginalName(name = 'document') {
  return path.basename(name).replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 120);
}

function getS3Client() {
  if (!env.s3Bucket || !env.s3Region) {
    throw new AppError('S3 storage is not configured.', 503, 'FILE_STORAGE_UNAVAILABLE');
  }
  if (Boolean(env.s3AccessKeyId) !== Boolean(env.s3SecretAccessKey)) {
    throw new AppError('S3 storage credentials are incomplete.', 503, 'FILE_STORAGE_UNAVAILABLE');
  }
  if (!s3Client) {
    s3Client = new S3Client({
      region: env.s3Region,
      ...(env.s3Endpoint
        ? { endpoint: env.s3Endpoint, forcePathStyle: true }
        : {}),
      ...(env.s3AccessKeyId
        ? {
            credentials: {
              accessKeyId: env.s3AccessKeyId,
              secretAccessKey: env.s3SecretAccessKey,
            },
          }
        : {}),
    });
  }
  return s3Client;
}

export async function saveUploadedFile(file, ownerId) {
  verifyFileMagicBytes(file);

  const documentId = uuidv4();
  const ext = MIME_TO_EXT[file.mimetype] || '.bin';
  const storedName = `${documentId}${ext}`;
  const safeOwner = String(ownerId).replace(/[^a-zA-Z0-9_-]/g, '');
  const storageKey = `${safeOwner}/${storedName}`;

  if (env.storageDriver === 'local') {
    const ownerDir = path.join(env.uploadDir, safeOwner);
    await fs.mkdir(ownerDir, { recursive: true });
    const fullPath = path.join(ownerDir, storedName);
    await fs.writeFile(fullPath, file.buffer);
  } else if (env.storageDriver === 's3') {
    try {
      await getS3Client().send(
        new PutObjectCommand({
          Bucket: env.s3Bucket,
          Key: storageKey,
          Body: file.buffer,
          ContentType: file.mimetype,
          ServerSideEncryption: 'AES256',
        })
      );
    } catch {
      throw new AppError('Unable to store the uploaded document.', 503, 'FILE_STORAGE_FAILED');
    }
  } else {
    throw new AppError(
      `Storage driver "${env.storageDriver}" requires configured cloud storage credentials.`,
      500,
      'STORAGE_DRIVER_UNCONFIGURED'
    );
  }

  return {
    documentId,
    originalName: sanitizeOriginalName(file.originalname),
    storedName,
    mimeType: file.mimetype,
    sizeBytes: file.size,
    driver: env.storageDriver,
    storageKey,
    uploadedAt: new Date(),
  };
}

export async function readStoredFile(docMetadata) {
  if (!docMetadata || !docMetadata.storageKey) {
    throw new AppError('Document metadata not found.', 404, 'DOCUMENT_NOT_FOUND');
  }
  if (docMetadata.driver === 'local') {
    const resolvedBase = path.resolve(env.uploadDir);
    const resolvedTarget = path.resolve(env.uploadDir, docMetadata.storageKey);
    if (!resolvedTarget.startsWith(resolvedBase + path.sep)) {
      throw new AppError('Invalid document storage path.', 403, 'INVALID_PATH');
    }
    try {
      const buffer = await fs.readFile(resolvedTarget);
      return buffer;
    } catch {
      throw new AppError('Document file is unavailable on storage.', 404, 'DOCUMENT_MISSING');
    }
  }
  if (docMetadata.driver === 's3') {
    try {
      const { Body } = await getS3Client().send(
        new GetObjectCommand({
          Bucket: env.s3Bucket,
          Key: docMetadata.storageKey,
        })
      );
      if (!Body) {
        throw new AppError('Document file is unavailable on storage.', 404, 'DOCUMENT_MISSING');
      }
      return Buffer.from(await Body.transformToByteArray());
    } catch (error) {
      if (error instanceof AppError) throw error;
      throw new AppError('Unable to retrieve the stored document.', 503, 'FILE_STORAGE_FAILED');
    }
  }
  throw new AppError('Configured cloud storage driver is unavailable.', 500, 'STORAGE_DRIVER_UNCONFIGURED');
}
