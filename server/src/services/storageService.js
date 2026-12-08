import fs from 'node:fs/promises';
import path from 'node:path';
import { v4 as uuidv4 } from 'uuid';
import { env } from '../config/env.js';
import { verifyFileMagicBytes } from '../middleware/upload.js';
import { AppError } from '../utils/errors.js';

const MIME_TO_EXT = {
  'application/pdf': '.pdf',
  'image/png': '.png',
  'image/jpeg': '.jpg',
};

function sanitizeOriginalName(name = 'document') {
  return path.basename(name).replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 120);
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
  } else {
    // S3 or Cloudinary drivers require external SDK configuration & credentials in production.
    // To avoid silent data loss if misconfigured, fail explicitly unless local storage is selected.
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
  throw new AppError('Configured cloud storage driver is unavailable.', 500, 'STORAGE_DRIVER_UNCONFIGURED');
}
