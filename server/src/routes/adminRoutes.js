import { Router } from 'express';
import * as adminController from '../controllers/adminController.js';
import { authenticate, requireRole } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import {
  driveUpdateSchema,
  internshipUpsertSchema,
  questionSchema,
  updateApplicationStatusSchema,
  waiverDecisionSchema,
} from '../validators/adminValidator.js';

const router = Router();

// All admin endpoints strictly require authenticated admin role
router.use(authenticate, requireRole('admin'));

router.get('/dashboard', adminController.getDashboardAnalytics);

router.get('/candidates', adminController.getCandidates);
router.get('/candidates/:id', adminController.getCandidateDetail);

router.get('/applications', adminController.getApplications);
router.get('/applications/:id', adminController.getApplicationDetailAdmin);
router.patch(
  '/applications/:id/status',
  validateBody(updateApplicationStatusSchema),
  adminController.updateApplicationStatus
);
router.patch(
  '/applications/:id/waiver',
  validateBody(waiverDecisionSchema),
  adminController.reviewFeeWaiver
);

router.get('/payments', adminController.getPaymentsAdmin);
router.get('/assessments/results', adminController.getAssessmentResultsAdmin);

router.get('/questions', adminController.getQuestionsAdmin);
router.post('/questions', validateBody(questionSchema), adminController.createQuestion);
router.put('/questions/:id', validateBody(questionSchema.partial()), adminController.updateQuestion);
router.delete('/questions/:id', adminController.deleteQuestion);

router.get('/drives', adminController.getDrivesAdmin);
router.put('/drives/:id', validateBody(driveUpdateSchema), adminController.updateDriveAdmin);

router.get('/internships', adminController.getInternshipsAdmin);
router.post('/internships', validateBody(internshipUpsertSchema), adminController.upsertInternshipAdmin);
router.put('/internships/:id', validateBody(internshipUpsertSchema), adminController.upsertInternshipAdmin);

router.get('/reports/excel', adminController.exportExcelReport);
router.get('/audit-logs', adminController.getAuditLogsAdmin);

export default router;
