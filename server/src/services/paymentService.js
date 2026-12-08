import crypto from 'node:crypto';
import Razorpay from 'razorpay';
import { env, isRazorpayConfigured } from '../config/env.js';
import { withOptionalTransaction } from '../config/db.js';
import Application from '../models/Application.js';
import Payment from '../models/Payment.js';
import User from '../models/User.js';
import { AppError } from '../utils/errors.js';
import {
  verifyRazorpayCheckoutSignature,
  verifyRazorpayWebhookSignature,
} from '../utils/crypto.js';
import { sendEmail, emailTemplates } from './emailService.js';
import { createNotification } from './notificationService.js';
import { recordAuditLog } from './auditService.js';
import { ASSESSMENT_FEE_INR, ASSESSMENT_FEE_PAISE } from '../../../shared/constants.js';

function getRazorpayClient() {
  if (!isRazorpayConfigured()) return null;
  return new Razorpay({
    key_id: env.razorpayKeyId,
    key_secret: env.razorpayKeySecret,
  });
}

function getEffectiveKeySecret() {
  return isRazorpayConfigured()
    ? env.razorpayKeySecret
    : env.razorpayKeySecret || 'jalify_unconfigured_test_secret';
}

function getEffectiveWebhookSecret() {
  return env.razorpayWebhookSecret && !env.razorpayWebhookSecret.includes('replace_with')
    ? env.razorpayWebhookSecret
    : getEffectiveKeySecret();
}

export async function createPaymentOrder({ applicationObjectId, userId }) {
  const application = await Application.findById(applicationObjectId)
    .populate('drive')
    .populate('internship');

  if (!application) {
    throw new AppError('Application not found.', 404, 'APPLICATION_NOT_FOUND');
  }
  if (application.user.toString() !== userId.toString()) {
    throw new AppError('You do not have permission to pay for this application.', 403, 'FORBIDDEN');
  }
  if (application.status === 'Withdrawn') {
    throw new AppError('Cannot pay for a withdrawn application.', 400, 'APPLICATION_WITHDRAWN');
  }
  if (application.paymentStatus === 'paid' || application.paymentStatus === 'waived') {
    throw new AppError('Assessment access is already unlocked for this application.', 409, 'ALREADY_PAID');
  }

  // Reuse recent unpaid created order to keep payment initiation idempotent
  const existingOrder = await Payment.findOne({
    application: application._id,
    status: 'created',
    gateway: { $in: ['razorpay', 'razorpay_test_sim'] },
  }).sort({ createdAt: -1 });

  if (existingOrder) {
    return {
      payment: existingOrder,
      checkoutConfig: {
        keyId: isRazorpayConfigured() ? env.razorpayKeyId : 'rzp_test_simulator',
        orderId: existingOrder.razorpayOrderId,
        amountPaise: existingOrder.amountPaise,
        amountINR: existingOrder.amountINR,
        currency: existingOrder.currency,
        simulationMode: !isRazorpayConfigured(),
      },
    };
  }

  const amountINR = application.drive?.assessmentFeeINR ?? ASSESSMENT_FEE_INR;
  const amountPaise = Math.round(amountINR * 100) || ASSESSMENT_FEE_PAISE;
  const currency = 'INR';

  const rzp = getRazorpayClient();
  let orderId;
  let gateway = 'razorpay';

  if (rzp) {
    const order = await rzp.orders.create({
      amount: amountPaise,
      currency,
      receipt: application.applicationId,
      notes: {
        applicationId: application.applicationId,
        internshipRole: application.internship?.title || '',
      },
    });
    orderId = order.id;
  } else {
    // Safe non-production test simulator when Razorpay credentials are not configured
    gateway = 'razorpay_test_sim';
    orderId = `order_sim_${crypto.randomBytes(8).toString('hex')}`;
  }

  const payment = await Payment.create({
    user: application.user,
    candidate: application.candidate,
    application: application._id,
    applicationId: application.applicationId,
    amountINR,
    amountPaise,
    currency,
    gateway,
    razorpayOrderId: orderId,
    status: 'created',
    idempotencyKey: `${application.applicationId}:${orderId}`,
  });

  if (application.paymentStatus === 'unpaid' || application.paymentStatus === 'failed') {
    application.paymentStatus = 'pending';
    application.status = 'Payment Pending';
    await application.save();
  }

  return {
    payment,
    checkoutConfig: {
      keyId: isRazorpayConfigured() ? env.razorpayKeyId : 'rzp_test_simulator',
      orderId: payment.razorpayOrderId,
      amountPaise: payment.amountPaise,
      amountINR: payment.amountINR,
      currency: payment.currency,
      simulationMode: !isRazorpayConfigured(),
    },
  };
}

export async function completeVerifiedPayment({
  payment,
  razorpayPaymentId,
  razorpaySignature = null,
  verifiedVia,
  webhookEvent = null,
}) {
  return withOptionalTransaction(async (session) => {
    const opts = session ? { session } : {};
    const freshPayment = await Payment.findById(payment._id, null, opts);
    if (!freshPayment) {
      throw new AppError('Payment record not found.', 404, 'PAYMENT_NOT_FOUND');
    }

    if (webhookEvent?.eventId && freshPayment.processedWebhookEventIds.includes(webhookEvent.eventId)) {
      const app = await Application.findById(freshPayment.application, null, opts);
      return { payment: freshPayment, application: app, duplicate: true };
    }

    const alreadyPaid = freshPayment.status === 'paid';

    if (!alreadyPaid) {
      freshPayment.status = 'paid';
      freshPayment.razorpayPaymentId = razorpayPaymentId;
      if (razorpaySignature) freshPayment.razorpaySignature = razorpaySignature;
      freshPayment.verifiedAt = new Date();
      freshPayment.verifiedVia = verifiedVia;
      freshPayment.failureReason = undefined;
    }

    if (webhookEvent) {
      freshPayment.processedWebhookEventIds.push(webhookEvent.eventId);
      freshPayment.webhookEvents.push(webhookEvent);
    }

    await freshPayment.save(opts);

    const application = await Application.findById(freshPayment.application, null, opts);
    if (application && application.paymentStatus !== 'paid' && application.paymentStatus !== 'waived') {
      application.paymentStatus = 'paid';
      if (application.assessmentStatus === 'locked') {
        application.assessmentStatus = 'unlocked';
      }
      if (['Draft', 'Submitted', 'Payment Pending'].includes(application.status)) {
        application.status = 'Assessment Pending';
      }
      await application.save(opts);
    }

    return { payment: freshPayment, application, duplicate: alreadyPaid };
  });
}

export async function verifyCheckoutPayment({
  userId,
  razorpayOrderId,
  razorpayPaymentId,
  razorpaySignature,
}) {
  const payment = await Payment.findOne({ razorpayOrderId });
  if (!payment) {
    throw new AppError('Payment order not found.', 404, 'PAYMENT_NOT_FOUND');
  }
  if (payment.user.toString() !== userId.toString()) {
    throw new AppError('Unauthorized payment verification attempt.', 403, 'FORBIDDEN');
  }

  if (payment.status === 'paid') {
    const application = await Application.findById(payment.application);
    return { payment, application, idempotent: true };
  }

  const secret = getEffectiveKeySecret();
  const isValid = verifyRazorpayCheckoutSignature(
    razorpayOrderId,
    razorpayPaymentId,
    razorpaySignature,
    secret
  );

  if (!isValid) {
    payment.status = 'failed';
    payment.failureReason = 'Invalid Razorpay payment signature.';
    await payment.save();

    await Application.findByIdAndUpdate(payment.application, {
      paymentStatus: 'failed',
      status: 'Payment Pending',
    });

    throw new AppError(
      'Payment signature verification failed. Assessment remains locked.',
      400,
      'INVALID_PAYMENT_SIGNATURE'
    );
  }

  const result = await completeVerifiedPayment({
    payment,
    razorpayPaymentId,
    razorpaySignature,
    verifiedVia: 'checkout_signature',
  });

  if (!result.duplicate) {
    const user = await User.findById(payment.user);
    if (user) {
      const tpl = emailTemplates.paymentConfirmation({
        name: user.name,
        applicationId: payment.applicationId,
        amountINR: payment.amountINR,
        paymentRef: razorpayPaymentId,
      });
      await sendEmail({ to: user.email, ...tpl });
      await createNotification({
        userId: user._id,
        title: 'Payment Confirmed & Assessment Unlocked',
        message: `Your ₹${payment.amountINR} assessment fee for ${payment.applicationId} is verified. You can start your aptitude test now.`,
        type: 'success',
        link: `/applications/${payment.applicationId}`,
      });
    }
    await recordAuditLog({
      actor: payment.user,
      actorRole: 'candidate',
      action: 'PAYMENT_VERIFIED',
      targetResource: 'Payment',
      targetId: payment._id,
      metadata: { applicationId: payment.applicationId, razorpayOrderId, razorpayPaymentId },
    });
  }

  return { ...result, idempotent: result.duplicate };
}

export async function recordPaymentFailure({ userId, razorpayOrderId, reason }) {
  const payment = await Payment.findOne({ razorpayOrderId });
  if (!payment) {
    throw new AppError('Payment order not found.', 404, 'PAYMENT_NOT_FOUND');
  }
  if (payment.user.toString() !== userId.toString()) {
    throw new AppError('Unauthorized payment access.', 403, 'FORBIDDEN');
  }
  if (payment.status === 'paid') {
    return payment;
  }

  payment.status = 'failed';
  payment.failureReason = reason || 'Payment cancelled or failed at checkout.';
  await payment.save();

  await Application.findByIdAndUpdate(payment.application, {
    paymentStatus: 'failed',
    status: 'Payment Pending',
  });

  const user = await User.findById(payment.user);
  if (user) {
    const tpl = emailTemplates.paymentFailure({
      name: user.name,
      applicationId: payment.applicationId,
      reason: payment.failureReason,
    });
    await sendEmail({ to: user.email, ...tpl });
  }

  return payment;
}

export async function processRazorpayWebhook({ rawBody, signature, eventIdHeader }) {
  const secret = getEffectiveWebhookSecret();
  const isValid = verifyRazorpayWebhookSignature(rawBody, signature, secret);
  if (!isValid) {
    throw new AppError('Invalid Razorpay webhook signature.', 401, 'INVALID_WEBHOOK_SIGNATURE');
  }

  const payload = JSON.parse(Buffer.isBuffer(rawBody) ? rawBody.toString('utf8') : String(rawBody));
  const eventType = payload.event;
  const paymentEntity = payload?.payload?.payment?.entity;
  const orderEntity = payload?.payload?.order?.entity;
  const orderId = paymentEntity?.order_id || orderEntity?.id;
  const paymentId = paymentEntity?.id;

  const eventId =
    eventIdHeader ||
    payload.id ||
    `${eventType}:${orderId || 'none'}:${paymentId || 'none'}`;

  if (!orderId) {
    return { processed: false, ignored: true, reason: 'No order_id in webhook payload' };
  }

  const payment = await Payment.findOne({ razorpayOrderId: orderId });
  if (!payment) {
    return { processed: false, ignored: true, reason: 'Order not found in database' };
  }

  if (payment.processedWebhookEventIds.includes(eventId)) {
    return { processed: true, duplicate: true, paymentId: payment._id };
  }

  if (eventType === 'payment.captured' || eventType === 'order.paid') {
    const result = await completeVerifiedPayment({
      payment,
      razorpayPaymentId: paymentId || payment.razorpayPaymentId || `wh_${orderId}`,
      verifiedVia: 'webhook',
      webhookEvent: {
        eventId,
        event: eventType,
        receivedAt: new Date(),
        payloadSummary: { orderId, paymentId, status: paymentEntity?.status },
      },
    });
    return { processed: true, duplicate: result.duplicate, paymentId: payment._id };
  }

  if (eventType === 'payment.failed') {
    if (payment.status !== 'paid') {
      payment.status = 'failed';
      payment.failureReason = paymentEntity?.error_description || 'Gateway reported payment.failed';
      await Application.findByIdAndUpdate(payment.application, {
        paymentStatus: 'failed',
        status: 'Payment Pending',
      });
    }
    payment.processedWebhookEventIds.push(eventId);
    payment.webhookEvents.push({
      eventId,
      event: eventType,
      receivedAt: new Date(),
      payloadSummary: { orderId, paymentId, error: paymentEntity?.error_code },
    });
    await payment.save();
    return { processed: true, duplicate: false, paymentId: payment._id };
  }

  return { processed: true, ignored: true, eventType };
}

export function generateTestSimulationSignature(orderId, paymentId) {
  if (isRazorpayConfigured()) {
    throw new AppError('Simulation signature helper is disabled when live/test Razorpay credentials are active.', 403, 'FORBIDDEN');
  }
  return crypto
    .createHmac('sha256', getEffectiveKeySecret())
    .update(`${orderId}|${paymentId}`)
    .digest('hex');
}
