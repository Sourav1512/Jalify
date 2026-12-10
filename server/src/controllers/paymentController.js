import Payment from '../models/Payment.js';
import { AppError, asyncHandler, sendSuccess } from '../utils/errors.js';
import {
  createPaymentOrder,
  recordSimulatedPayment,
  processRazorpayWebhook,
  recordPaymentFailure,
  verifyCheckoutPayment,
} from '../services/paymentService.js';

export const createOrder = asyncHandler(async (req, res) => {
  const result = await createPaymentOrder({
    applicationObjectId: req.body.applicationObjectId,
    userId: req.user._id,
  });

  return sendSuccess(res, {
    statusCode: 201,
    message: 'Payment order initialized.',
    data: result,
  });
});

export const verifyPayment = asyncHandler(async (req, res) => {
  const { razorpayOrderId, razorpayPaymentId, razorpaySignature } = req.body;
  const result = await verifyCheckoutPayment({
    userId: req.user._id,
    razorpayOrderId,
    razorpayPaymentId,
    razorpaySignature,
  });

  return sendSuccess(res, {
    message: result.pending
      ? 'Payment is awaiting Razorpay capture confirmation.'
      : result.idempotent
        ? 'Payment was already verified.'
        : 'Payment verified and aptitude assessment unlocked.',
    data: {
      payment: result.payment,
      application: result.application,
      idempotent: result.idempotent,
      pending: Boolean(result.pending),
    },
  });
});

export const reportFailure = asyncHandler(async (req, res) => {
  const payment = await recordPaymentFailure({
    userId: req.user._id,
    razorpayOrderId: req.body.razorpayOrderId,
    reason: req.body.reason,
  });

  return sendSuccess(res, {
    message: 'Payment failure recorded. You may retry payment anytime.',
    data: { payment },
  });
});

export const handleWebhook = asyncHandler(async (req, res) => {
  const signature = req.headers['x-razorpay-signature'];
  const rawBody = req.rawBody;

  if (!signature) {
    throw new AppError('Missing Razorpay webhook signature header.', 400, 'MISSING_SIGNATURE');
  }
  if (!Buffer.isBuffer(rawBody)) {
    throw new AppError('Webhook raw request body is unavailable.', 400, 'MISSING_RAW_BODY');
  }

  const result = await processRazorpayWebhook({
    rawBody,
    signature,
    eventIdHeader: req.headers['x-razorpay-event-id'],
  });

  return sendSuccess(res, {
    message: 'Webhook processed.',
    data: result,
  });
});

export const getMyPayments = asyncHandler(async (req, res) => {
  const payments = await Payment.find({ user: req.user._id })
    .populate('application', 'applicationId status internship')
    .sort({ createdAt: -1 });

  return sendSuccess(res, { data: { payments } });
});

export const generateSimulatedCheckoutPayload = asyncHandler(async (req, res) => {
  const payment = await recordSimulatedPayment({
    userId: req.user._id,
    razorpayOrderId: req.body.razorpayOrderId,
    outcome: req.body.outcome,
  });

  return sendSuccess(res, {
    message: 'Simulation recorded; no real payment was made and assessment access remains locked.',
    data: { payment, simulated: true },
  });
});
