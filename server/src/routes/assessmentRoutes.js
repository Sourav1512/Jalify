import { Router } from 'express';
import * as assessmentController from '../controllers/assessmentController.js';
import { authenticate, requireEmailVerified, requireRole } from '../middleware/auth.js';
import { assessmentLimiter } from '../middleware/rateLimit.js';
import { validateBody } from '../middleware/validate.js';
import { saveAnswerSchema, startAssessmentSchema } from '../validators/assessmentValidator.js';

const router = Router();

router.use(authenticate);

router.post('/start', requireRole('candidate'), requireEmailVerified, assessmentLimiter, validateBody(startAssessmentSchema), assessmentController.startAssessment);
router.get('/:id/questions', requireRole('candidate'), requireEmailVerified, assessmentLimiter, assessmentController.getQuestions);
router.put('/:id/answers', requireRole('candidate'), requireEmailVerified, assessmentLimiter, validateBody(saveAnswerSchema), assessmentController.saveAnswer);
router.post('/:id/submit', requireRole('candidate'), requireEmailVerified, assessmentLimiter, assessmentController.submitAssessment);
router.get('/:id/result', assessmentController.getResult);

export default router;
