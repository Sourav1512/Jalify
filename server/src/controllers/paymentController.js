import crypto from 'node:crypto';
import Payment from '../models/Payment.js';
import { isRazorpayConfigured } from '../config/env.js';
import { AppError, asyncHandler, sendSuccess } from '../utils/errors.js';
import {
  createPaymentOrder,
  generateTestSimulationSignature,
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
    message: result.idempotent
      ? 'Payment was already verified.'
      : 'Payment verified and aptitude assessment unlocked.',
    data: {
      payment: result.payment,
      application: result.application,
      idempotent: result.idempotent,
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
  const eventIdHeader = req.headers['x-razorpay-event-id'];
  const rawBody = req.rawBody || req.body;

  if (!signature) {
    throw new AppError('Missing Razorpay webhook signature header.', 400, 'MISSING_SIGNATURE');
  }

  const result = await processRazorpayWebhook({
    rawBody,
    signature,
    eventIdHeader,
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
  if (isRazorpayConfigured()) {
    throw new AppError(
      'Test-mode checkout simulation is disabled when Razorpay API credentials are configured.',
      403,
      'SIMULATION_DISABLED'
    );
  }
  const { razorpayOrderId } = req.body;
  const payment = await Payment.findOne({ razorpayOrderId });
  if (!payment || payment.user.toString() !== req.user._id.toString()) {
    throw new AppError('Payment order not found.', 404, 'PAYMENT_NOT_FOUND');
  }
  const simulatedPaymentId = `pay_sim_${crypto.randomBytes(6).toString('hex')}`;
  const signature = generateTestSimulationSignature(razorpayOrderId, simulatedPaymentId);

  return sendSuccess(res, {
    message: 'Generated test-mode Razorpay simulation payload (requires /verify).',
    data: {
      razorpayOrderId,
      razorpayPaymentId: simulatedPaymentId,
      razorpaySignature: signature,
    },
  });
});
