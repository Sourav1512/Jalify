import { Router } from 'express';
import * as candidateController from '../controllers/candidateController.js';
import { authenticate, requireCandidateEmailVerified, requireRole } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { candidateProfileUpdateSchema } from '../validators/applicationValidator.js';

const router = Router();

router.use(authenticate, requireCandidateEmailVerified);

router.get('/dashboard', requireRole('candidate'), candidateController.getDashboard);
router.get('/profile', requireRole('candidate'), candidateController.getProfile);
router.put(
  '/profile',
  requireRole('candidate'),
  validateBody(candidateProfileUpdateSchema),
  candidateController.updateProfile
);
router.patch('/notifications/:id/read', requireRole('candidate'), candidateController.markNotificationRead);
router.get('/documents/:candidateId/:documentId', candidateController.downloadProtectedDocument);

export default router;
