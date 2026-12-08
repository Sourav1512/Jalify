import { Router } from 'express';
import * as publicController from '../controllers/publicController.js';
import { validateBody } from '../middleware/validate.js';
import { contactInquirySchema } from '../validators/publicValidator.js';

const router = Router();

router.get('/public/config', publicController.getPublicConfig);
router.post('/public/contact', validateBody(contactInquirySchema), publicController.submitContactInquiry);
router.get('/internships', publicController.getInternships);
router.get('/internships/:id', publicController.getInternshipById);

export default router;
