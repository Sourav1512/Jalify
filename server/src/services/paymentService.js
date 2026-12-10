import crypto from 'node:crypto';
import { env, isPaymentSimulatorEnabled, isRazorpayConfigured } from '../config/env.js';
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
import { getRazorpayClient } from './razorpayClient.js';
import { ASSESSMENT_FEE_INR, ASSESSMENT_FEE_PAISE } from '../../../shared/constants.js';

function formatPaymentOrder(payment, gateway) {
  return {
    payment,
    checkoutConfig: {
      keyId: gateway === 'razorpay' ? env.razorpayKeyId : null,
      orderId: payment.razorpayOrderId,
      amountPaise: payment.amountPaise,
      amountINR: payment.amountINR,
      currency: payment.currency,
      simulationMode: gateway === 'razorpay_test_sim',
    },
  };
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

  const razorpayClient = getRazorpayClient();
  const gateway = razorpayClient ? 'razorpay' : isPaymentSimulatorEnabled() ? 'razorpay_test_sim' : null;
  if (!gateway) {
    throw new AppError('Razorpay is not configured. Payment initiation is unavailable.', 503, 'PAYMENT_GATEWAY_UNAVAILABLE');
  }

  // Reuse recent unpaid created order to keep payment initiation idempotent
  const existingOrder = await Payment.findOne({
    application: application._id,
    status: 'created',
    gateway,
  }).sort({ createdAt: -1 });

  if (existingOrder) {
    return formatPaymentOrder(existingOrder, gateway);
  }

  const amountINR = application.drive?.assessmentFeeINR ?? ASSESSMENT_FEE_INR;
  if (!Number.isFinite(amountINR) || amountINR <= 0) {
    throw new AppError('The configured assessment fee is invalid.', 500, 'INVALID_ASSESSMENT_FEE');
  }
  const amountPaise = Math.round(amountINR * 100) || ASSESSMENT_FEE_PAISE;
  const currency = 'INR';

  let orderId;

  if (razorpayClient) {
    const order = await razorpayClient.orders.create({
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
    orderId = `order_sim_${crypto.randomBytes(8).toString('hex')}`;
  }

  let payment;
  try {
    payment = await Payment.create({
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
  } catch (error) {
    if (error.code !== 11000) throw error;
    payment = await Payment.findOne({
      application: application._id,
      status: 'created',
      gateway,
    }).sort({ createdAt: -1 });
    if (!payment) throw error;
    return formatPaymentOrder(payment, gateway);
  }

  if (application.paymentStatus === 'unpaid' || application.paymentStatus === 'failed') {
    application.paymentStatus = 'pending';
    application.status = 'Payment Pending';
    await application.save();
  }

  return formatPaymentOrder(payment, gateway);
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
    let freshPayment = await Payment.findById(payment._id, null, opts);
    if (!freshPayment) {
      throw new AppError('Payment record not found.', 404, 'PAYMENT_NOT_FOUND');
    }

    const duplicateEvent =
      webhookEvent?.eventId &&
      freshPayment.processedWebhookEventIds.includes(webhookEvent.eventId);
    const alreadyPaid = freshPayment.status === 'paid';
    let paymentTransitioned = false;
    if (alreadyPaid && freshPayment.razorpayPaymentId !== razorpayPaymentId) {
      throw new AppError('Razorpay payment ID does not match the recorded capture.', 409, 'PAYMENT_ID_MISMATCH');
    }

    if (!alreadyPaid) {
      const reusedPaymentIdQuery = Payment.exists({
      _id: { $ne: freshPayment._id },
      razorpayPaymentId,
      });
      if (session) reusedPaymentIdQuery.session(session);

      const reusedPaymentId = await reusedPaymentIdQuery;
      if (reusedPaymentId) {
        throw new AppError('Razorpay payment is already linked to another order.', 409, 'DUPLICATE_PAYMENT');
      }

      const update = {
        $set: {
          status: 'paid',
          razorpayPaymentId,
          verifiedAt: new Date(),
          verifiedVia,
        },
        $unset: { failureReason: 1 },
      };
      if (razorpaySignature) update.$set.razorpaySignature = razorpaySignature;
      if (webhookEvent && !duplicateEvent) {
        update.$addToSet = { processedWebhookEventIds: webhookEvent.eventId };
        update.$push = { webhookEvents: webhookEvent };
      }

      freshPayment = await Payment.findOneAndUpdate(
        { _id: freshPayment._id, status: { $ne: 'paid' } },
        update,
        { ...opts, returnDocument: 'after', runValidators: true }
      );
      paymentTransitioned = Boolean(freshPayment);
      if (!freshPayment) {
        freshPayment = await Payment.findById(payment._id, null, opts);
      }
    }
    if (!freshPayment) {
      throw new AppError('Payment record not found.', 404, 'PAYMENT_NOT_FOUND');
    }
    if (
      freshPayment.status === 'paid' &&
      freshPayment.razorpayPaymentId !== razorpayPaymentId
    ) {
      throw new AppError(
        'A different Razorpay payment is already recorded for this order.',
        409,
        'PAYMENT_ID_MISMATCH'
      );
    }

    const eventAlreadyProcessed =
      webhookEvent && freshPayment.processedWebhookEventIds.includes(webhookEvent.eventId);
    if (webhookEvent && !eventAlreadyProcessed && freshPayment.status === 'paid') {
      freshPayment = await Payment.findOneAndUpdate(
        { _id: freshPayment._id, processedWebhookEventIds: { $ne: webhookEvent.eventId } },
        {
          $addToSet: { processedWebhookEventIds: webhookEvent.eventId },
          $push: { webhookEvents: webhookEvent },
        },
        { ...opts, returnDocument: 'after' }
      ) || freshPayment;
    }

    const application = await Application.findById(freshPayment.application, null, opts);
    if (!application) {
      throw new AppError('Application linked to payment was not found.', 404, 'APPLICATION_NOT_FOUND');
    }
    if (application.paymentStatus !== 'paid' && application.paymentStatus !== 'waived') {
      const update = {
        paymentStatus: 'paid',
        assessmentStatus: application.assessmentStatus === 'locked' ? 'unlocked' : application.assessmentStatus,
      };
      if (['Draft', 'Submitted', 'Payment Pending'].includes(application.status)) {
        update.status = 'Assessment Pending';
      }
      await Application.findOneAndUpdate(
        { _id: application._id, paymentStatus: { $nin: ['paid', 'waived'] } },
        { $set: update },
        { ...opts, returnDocument: 'after', runValidators: true }
      );
    }

    const updatedApplication = await Application.findById(freshPayment.application, null, opts);
    return {
      payment: freshPayment,
      application: updatedApplication,
      duplicate: Boolean(alreadyPaid || !paymentTransitioned || duplicateEvent),
    };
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
  if (payment.gateway !== 'razorpay') {
    throw new AppError('Simulated payments cannot be verified as real payments.', 409, 'SIMULATED_PAYMENT');
  }

  const isValid = verifyRazorpayCheckoutSignature(
    razorpayOrderId,
    razorpayPaymentId,
    razorpaySignature,
    env.razorpayKeySecret
  );

  if (!isValid) {
    throw new AppError(
      'Payment signature verification failed. Assessment remains locked.',
      400,
      'INVALID_PAYMENT_SIGNATURE'
    );
  }
  const reusedPaymentId = await Payment.exists({
    _id: { $ne: payment._id },
    razorpayPaymentId,
  });
  if (reusedPaymentId) {
    throw new AppError('Razorpay payment is already linked to another order.', 409, 'DUPLICATE_PAYMENT');
  }

  const razorpayClient = getRazorpayClient();
  if (!razorpayClient) {
    throw new AppError('Razorpay is not configured.', 503, 'PAYMENT_GATEWAY_UNAVAILABLE');
  }
  const gatewayPayment = await razorpayClient.payments.fetch(razorpayPaymentId);
  if (
    gatewayPayment.id !== razorpayPaymentId ||
    gatewayPayment.order_id !== payment.razorpayOrderId ||
    Number(gatewayPayment.amount) !== payment.amountPaise ||
    gatewayPayment.currency !== payment.currency
  ) {
    throw new AppError('Razorpay payment details do not match this order.', 400, 'PAYMENT_DETAILS_MISMATCH');
  }

  if (payment.status === 'paid') {
    if (
      payment.razorpayPaymentId !== razorpayPaymentId ||
      gatewayPayment.status !== 'captured'
    ) {
      throw new AppError('Recorded payment does not match the captured Razorpay payment.', 409, 'PAYMENT_ID_MISMATCH');
    }
    const result = await completeVerifiedPayment({
      payment,
      razorpayPaymentId,
      verifiedVia: payment.verifiedVia || 'checkout_signature',
    });
    return { ...result, idempotent: true };
  }

  if (gatewayPayment.status === 'captured') {
    const result = await completeVerifiedPayment({
      payment,
      razorpayPaymentId,
      razorpaySignature,
      verifiedVia: 'checkout_signature',
    });
    if (!result.duplicate) {
      await notifyVerifiedPayment(payment, razorpayPaymentId);
    }
    return { ...result, idempotent: result.duplicate, pending: false };
  }

  if (gatewayPayment.status === 'failed') {
    await recordPaymentFailure({
      userId,
      razorpayOrderId,
      reason: gatewayPayment.error_description || 'Razorpay reports that payment failed.',
    });
    throw new AppError('Razorpay reports that payment failed. Assessment remains locked.', 400, 'PAYMENT_FAILED');
  }

  if (!['created', 'authorized'].includes(gatewayPayment.status)) {
    throw new AppError('Razorpay payment is not in a verifiable state.', 409, 'PAYMENT_NOT_SETTLED');
  }

  payment.status = 'attempted';
  payment.failureReason = undefined;
  await payment.save();
  const application = await Application.findById(payment.application);
  return { payment, application, idempotent: false, pending: true };
}

async function notifyVerifiedPayment(payment, razorpayPaymentId) {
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
    metadata: {
      applicationId: payment.applicationId,
      razorpayOrderId: payment.razorpayOrderId,
      razorpayPaymentId,
    },
  });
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

  const updatedPayment = await Payment.findOneAndUpdate(
    { _id: payment._id, status: { $ne: 'paid' } },
    {
      $set: {
        status: 'failed',
        failureReason: reason || 'Payment cancelled or failed at checkout.',
      },
    },
    { returnDocument: 'after', runValidators: true }
  );
  if (!updatedPayment) {
    return Payment.findById(payment._id);
  }
  payment.status = updatedPayment.status;
  payment.failureReason = updatedPayment.failureReason;

  await Application.findOneAndUpdate(
    { _id: payment.application, paymentStatus: { $nin: ['paid', 'waived'] } },
    { $set: { paymentStatus: 'failed', status: 'Payment Pending' } }
  );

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

export async function recordSimulatedPayment({ userId, razorpayOrderId, outcome }) {
  if (!isPaymentSimulatorEnabled()) {
    throw new AppError('Payment simulation is disabled.', 403, 'SIMULATION_DISABLED');
  }
  if (!['success', 'failure'].includes(outcome)) {
    throw new AppError('Invalid simulated payment outcome.', 400, 'INVALID_SIMULATION_OUTCOME');
  }

  const payment = await Payment.findOne({ razorpayOrderId, gateway: 'razorpay_test_sim' });
  if (!payment || payment.user.toString() !== userId.toString()) {
    throw new AppError('Payment order not found.', 404, 'PAYMENT_NOT_FOUND');
  }
  if (payment.status !== 'created') {
    throw new AppError('This simulated order has already been completed.', 409, 'PAYMENT_ALREADY_PROCESSED');
  }

  payment.status = outcome === 'success' ? 'simulated' : 'failed';
  payment.failureReason =
    outcome === 'failure' ? 'Simulated payment failure or cancellation.' : undefined;
  await payment.save();

  if (outcome === 'failure') {
    await Application.findOneAndUpdate(
      { _id: payment.application, paymentStatus: { $nin: ['paid', 'waived'] } },
      { $set: { paymentStatus: 'failed', status: 'Payment Pending' } }
    );
  }

  return payment;
}

export async function processRazorpayWebhook({ rawBody, signature, eventIdHeader }) {
  const isValid = verifyRazorpayWebhookSignature(
    rawBody,
    signature,
    env.razorpayWebhookSecret
  );
  if (!isValid) {
    throw new AppError('Invalid Razorpay webhook signature.', 401, 'INVALID_WEBHOOK_SIGNATURE');
  }

  let payload;
  try {
    payload = JSON.parse(Buffer.isBuffer(rawBody) ? rawBody.toString('utf8') : String(rawBody));
  } catch {
    throw new AppError('Invalid Razorpay webhook payload.', 400, 'INVALID_WEBHOOK_PAYLOAD');
  }
  if (!payload || typeof payload !== 'object' || Array.isArray(payload) || typeof payload.event !== 'string') {
    throw new AppError('Invalid Razorpay webhook payload.', 400, 'INVALID_WEBHOOK_PAYLOAD');
  }
  const eventType = payload.event;
  const paymentEntity = payload?.payload?.payment?.entity;
  const orderEntity = payload?.payload?.order?.entity;
  const orderId = paymentEntity?.order_id || orderEntity?.id;
  const paymentId = paymentEntity?.id;

  const eventId =
    payload.id ||
    eventIdHeader ||
    crypto
      .createHash('sha256')
      .update(Buffer.isBuffer(rawBody) ? rawBody : String(rawBody))
      .digest('hex');

  if (!orderId) {
    return { processed: false, ignored: true, reason: 'No order_id in webhook payload' };
  }

  const payment = await Payment.findOne({ razorpayOrderId: orderId });
  if (!payment) {
    return { processed: false, ignored: true, reason: 'Order not found in database' };
  }

  if (eventType === 'payment.captured') {
    assertWebhookPaymentMatchesOrder(paymentEntity, payment, 'captured');
    if (!paymentId) {
      throw new AppError('Razorpay capture webhook is missing its payment ID.', 400, 'INVALID_WEBHOOK_PAYLOAD');
    }
    const result = await completeVerifiedPayment({
      payment,
      razorpayPaymentId: paymentId,
      verifiedVia: 'webhook',
      webhookEvent: {
        eventId,
        event: eventType,
        receivedAt: new Date(),
        payloadSummary: { orderId, paymentId, status: paymentEntity?.status },
      },
    });
    if (!result.duplicate) {
      await notifyVerifiedPayment(payment, paymentId);
    }
    return { processed: true, duplicate: result.duplicate, paymentId: payment._id };
  }

  if (eventType === 'order.paid') {
    if (!orderEntity || orderEntity.id !== payment.razorpayOrderId ||
      Number(orderEntity.amount) !== payment.amountPaise ||
      orderEntity.currency !== payment.currency ||
      orderEntity.status !== 'paid') {
      throw new AppError('Razorpay paid order details do not match this order.', 400, 'PAYMENT_DETAILS_MISMATCH');
    }
    if (
      payment.status === 'paid' &&
      payment.processedWebhookEventIds.includes(eventId) &&
      payment.razorpayPaymentId
    ) {
      const result = await completeVerifiedPayment({
        payment,
        razorpayPaymentId: payment.razorpayPaymentId,
        verifiedVia: 'webhook',
        webhookEvent: {
          eventId,
          event: eventType,
          receivedAt: new Date(),
          payloadSummary: { orderId, paymentId: payment.razorpayPaymentId, status: 'captured' },
        },
      });
      return { processed: true, duplicate: result.duplicate, paymentId: payment._id };
    }
    const razorpayClient = getRazorpayClient();
    if (!razorpayClient) {
      throw new AppError('Razorpay is not configured for order reconciliation.', 503, 'PAYMENT_GATEWAY_UNAVAILABLE');
    }
    const payments = await razorpayClient.orders.fetchPayments(orderId);
    const capturedPayment = payments.items?.find(
      (item) =>
        item.order_id === orderId &&
        item.status === 'captured' &&
        Number(item.amount) === payment.amountPaise &&
        item.currency === payment.currency
    );
    if (!capturedPayment) {
      throw new AppError('No matching captured payment was found for this paid order.', 503, 'PAYMENT_RECONCILIATION_PENDING');
    }
    const result = await completeVerifiedPayment({
      payment,
      razorpayPaymentId: capturedPayment.id,
      verifiedVia: 'webhook',
      webhookEvent: {
        eventId,
        event: eventType,
        receivedAt: new Date(),
        payloadSummary: { orderId, paymentId: capturedPayment.id, status: capturedPayment.status },
      },
    });
    if (!result.duplicate) {
      await notifyVerifiedPayment(payment, capturedPayment.id);
    }
    return { processed: true, duplicate: result.duplicate, paymentId: payment._id };
  }

  if (['payment.created', 'payment.authorized', 'payment.failed'].includes(eventType)) {
    const expectedStatus = {
      'payment.created': 'created',
      'payment.authorized': 'authorized',
      'payment.failed': 'failed',
    }[eventType];
    assertWebhookPaymentMatchesOrder(paymentEntity, payment, expectedStatus);

    const webhookEvent = {
      eventId,
      event: eventType,
      receivedAt: new Date(),
      payloadSummary: { orderId, paymentId, status: paymentEntity.status },
    };
    const alreadyProcessed = payment.processedWebhookEventIds.includes(eventId);
    if (alreadyProcessed) {
      return { processed: true, duplicate: true, paymentId: payment._id };
    }

    const update = {
      $addToSet: { processedWebhookEventIds: eventId },
      $push: { webhookEvents: webhookEvent },
    };
    if (eventType === 'payment.failed') {
      update.$set = {
        status: 'failed',
        failureReason: paymentEntity.error_description || 'Razorpay reported payment.failed.',
      };
    } else if (eventType === 'payment.authorized') {
      update.$set = { status: 'attempted' };
      update.$unset = { failureReason: 1 };
    }

    const updatedPayment = await Payment.findOneAndUpdate(
      { _id: payment._id, processedWebhookEventIds: { $ne: eventId }, status: { $ne: 'paid' } },
      update,
      { returnDocument: 'after', runValidators: true }
    );
    if (!updatedPayment) {
      const current = await Payment.findById(payment._id);
      if (current?.processedWebhookEventIds.includes(eventId)) {
        return { processed: true, duplicate: true, paymentId: payment._id };
      }
      if (current?.status === 'paid') {
        await Payment.findOneAndUpdate(
          { _id: payment._id, processedWebhookEventIds: { $ne: eventId } },
          {
            $addToSet: { processedWebhookEventIds: eventId },
            $push: { webhookEvents: webhookEvent },
          }
        );
        return { processed: true, duplicate: false, paymentId: payment._id };
      }
    }
    if (eventType === 'payment.failed') {
      await Application.findOneAndUpdate(
        { _id: payment.application, paymentStatus: { $nin: ['paid', 'waived'] } },
        { $set: { paymentStatus: 'failed', status: 'Payment Pending' } }
      );
    }
    return { processed: true, duplicate: false, paymentId: payment._id };
  }

  return { processed: true, ignored: true, eventType };
}

function assertWebhookPaymentMatchesOrder(entity, payment, expectedStatus) {
  if (
    !entity ||
    entity.order_id !== payment.razorpayOrderId ||
    Number(entity.amount) !== payment.amountPaise ||
    entity.currency !== payment.currency ||
    entity.status !== expectedStatus
  ) {
    throw new AppError('Razorpay payment details do not match this order.', 400, 'PAYMENT_DETAILS_MISMATCH');
  }
}
