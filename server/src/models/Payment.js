import mongoose from 'mongoose';

const webhookEventSchema = new mongoose.Schema(
  {
    eventId: { type: String, required: true },
    event: { type: String, required: true },
    receivedAt: { type: Date, default: Date.now },
    payloadSummary: { type: mongoose.Schema.Types.Mixed },
  },
  { _id: false }
);

const paymentSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    candidate: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Candidate',
      required: true,
      index: true,
    },
    application: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Application',
      required: true,
      index: true,
    },
    applicationId: {
      type: String,
      required: true,
      index: true,
    },
    amountINR: {
      type: Number,
      required: true,
      min: 0,
    },
    amountPaise: {
      type: Number,
      required: true,
      min: 0,
    },
    currency: {
      type: String,
      default: 'INR',
    },
    gateway: {
      type: String,
      enum: ['razorpay', 'razorpay_test_sim', 'waiver'],
      default: 'razorpay',
    },
    razorpayOrderId: {
      type: String,
      unique: true,
      sparse: true,
      index: true,
    },
    razorpayPaymentId: {
      type: String,
      unique: true,
      sparse: true,
      index: true,
    },
    razorpaySignature: {
      type: String,
      select: false,
    },
    status: {
      type: String,
      enum: ['created', 'attempted', 'paid', 'failed', 'refunded', 'waived', 'simulated'],
      default: 'created',
      index: true,
    },
    verifiedAt: {
      type: Date,
    },
    verifiedVia: {
      type: String,
      enum: ['checkout_signature', 'webhook', 'admin_waiver', 'manual_reconciliation', null],
      default: null,
    },
    failureReason: {
      type: String,
      trim: true,
      maxlength: 500,
    },
    idempotencyKey: {
      type: String,
      index: true,
    },
    processedWebhookEventIds: [{ type: String }],
    webhookEvents: [webhookEventSchema],
  },
  {
    timestamps: true,
  }
);

paymentSchema.index(
  { application: 1 },
  {
    unique: true,
    partialFilterExpression: { status: 'created' },
    name: 'unique_active_payment_order_per_application',
  }
);

export const Payment = mongoose.model('Payment', paymentSchema);
export default Payment;
