import { Router } from 'express';
import * as paymentController from '../controllers/paymentController.js';
import {
  authenticate,
  requireCandidateEmailVerified,
  requireRole,
} from '../middleware/auth.js';
import { paymentLimiter } from '../middleware/rateLimit.js';
import { validateBody } from '../middleware/validate.js';
import {
  createOrderSchema,
  paymentFailureSchema,
  simulatedPaymentSchema,
  verifyPaymentSchema,
} from '../validators/paymentValidator.js';

const router = Router();

// Webhook is called directly by Razorpay servers (verified via HMAC signature, no user cookie)
router.post('/webhook', paymentController.handleWebhook);

router.use(authenticate, requireRole('candidate'), requireCandidateEmailVerified);

router.post('/create-order', paymentLimiter, validateBody(createOrderSchema), paymentController.createOrder);
router.post('/verify', paymentLimiter, validateBody(verifyPaymentSchema), paymentController.verifyPayment);
router.post('/failure', paymentLimiter, validateBody(paymentFailureSchema), paymentController.reportFailure);
router.post(
  '/simulate-test-checkout',
  paymentLimiter,
  validateBody(simulatedPaymentSchema),
  paymentController.generateSimulatedCheckoutPayload
);
router.get('/me', paymentController.getMyPayments);

export default router;
