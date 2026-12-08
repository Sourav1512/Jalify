import multer from 'multer';
import { env } from '../config/env.js';
import { AppError } from '../utils/errors.js';

const MAX_BYTES = env.maxUploadSizeMb * 1024 * 1024;

const ALLOWED_RESUME_MIMES = new Set(['application/pdf']);
const ALLOWED_SUPPORTING_MIMES = new Set([
  'application/pdf',
  'image/png',
  'image/jpeg',
]);

export const uploadMiddleware = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_BYTES,
    files: 6,
  },
  fileFilter: (req, file, cb) => {
    if (file.fieldname === 'resume') {
      if (!ALLOWED_RESUME_MIMES.has(file.mimetype)) {
        return cb(new AppError('Resume must be a PDF file.', 400, 'INVALID_FILE_TYPE'));
      }
      return cb(null, true);
    }
    if (file.fieldname === 'certificates' || file.fieldname === 'additionalDocs') {
      if (!ALLOWED_SUPPORTING_MIMES.has(file.mimetype)) {
        return cb(
          new AppError(
            'Supporting documents must be PDF, PNG, or JPEG files.',
            400,
            'INVALID_FILE_TYPE'
          )
        );
      }
      return cb(null, true);
    }
    return cb(new AppError('Unexpected upload field.', 400, 'INVALID_UPLOAD_FIELD'));
  },
});

export function verifyFileMagicBytes(file) {
  if (!file || !file.buffer || file.buffer.length < 4) {
    throw new AppError(`Uploaded file "${file?.originalname || 'unknown'}" is empty or invalid.`, 400, 'INVALID_FILE_CONTENT');
  }
  const head = file.buffer.subarray(0, 5).toString('ascii');
  if (file.mimetype === 'application/pdf') {
    if (!head.startsWith('%PDF-')) {
      throw new AppError(`File "${file.originalname}" is not a valid PDF document.`, 400, 'INVALID_PDF_SIGNATURE');
    }
    return;
  }
  if (file.mimetype === 'image/png') {
    const pngSig = Buffer.from([0x89, 0x50, 0x4e, 0x47]);
    if (!file.buffer.subarray(0, 4).equals(pngSig)) {
      throw new AppError(`File "${file.originalname}" is not a valid PNG image.`, 400, 'INVALID_IMAGE_SIGNATURE');
    }
    return;
  }
  if (file.mimetype === 'image/jpeg') {
    if (file.buffer[0] !== 0xff || file.buffer[1] !== 0xd8) {
      throw new AppError(`File "${file.originalname}" is not a valid JPEG image.`, 400, 'INVALID_IMAGE_SIGNATURE');
    }
  }
}
