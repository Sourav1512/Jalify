import { Router } from 'express';
import * as applicationController from '../controllers/applicationController.js';
import {
  authenticate,
  requireCandidateEmailVerified,
  requireRole,
} from '../middleware/auth.js';
import { uploadMiddleware } from '../middleware/upload.js';
import { validateBody } from '../middleware/validate.js';
import { applicationSubmissionSchema } from '../validators/applicationValidator.js';

const router = Router();

router.use(authenticate, requireCandidateEmailVerified);

router.post(
  '/upload-documents',
  requireRole('candidate'),
  uploadMiddleware.fields([
    { name: 'resume', maxCount: 1 },
    { name: 'certificates', maxCount: 3 },
    { name: 'additionalDocs', maxCount: 2 },
  ]),
  applicationController.uploadDocuments
);

router.post(
  '/',
  requireRole('candidate'),
  validateBody(applicationSubmissionSchema),
  applicationController.submitApplication
);

router.get('/me', requireRole('candidate'), applicationController.getMyApplications);
router.get('/:id', applicationController.getApplicationById);
router.post('/:id/withdraw', requireRole('candidate'), applicationController.withdrawApplication);

export default router;
