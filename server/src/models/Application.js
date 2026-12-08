import mongoose from 'mongoose';
import {
  APPLICATION_STATUSES,
  ASSESSMENT_STATUSES,
  PAYMENT_STATUSES,
} from '../../../shared/constants.js';

const applicationSchema = new mongoose.Schema(
  {
    applicationId: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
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
    internship: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Internship',
      required: true,
      index: true,
    },
    drive: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'RecruitmentDrive',
      required: true,
      index: true,
    },
    status: {
      type: String,
      enum: APPLICATION_STATUSES,
      default: 'Payment Pending',
      index: true,
    },
    paymentStatus: {
      type: String,
      enum: PAYMENT_STATUSES,
      default: 'unpaid',
      index: true,
    },
    assessmentStatus: {
      type: String,
      enum: ASSESSMENT_STATUSES,
      default: 'locked',
      index: true,
    },
    feeWaiverRequest: {
      requested: { type: Boolean, default: false },
      reason: { type: String, trim: true, maxlength: 1000 },
      status: {
        type: String,
        enum: ['none', 'pending', 'approved', 'rejected'],
        default: 'none',
      },
      reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
      reviewedAt: { type: Date },
      reviewNote: { type: String, trim: true, maxlength: 500 },
    },
    consent: {
      accurateInfo: { type: Boolean, required: true },
      unpaidAcknowledged: { type: Boolean, required: true },
      durationAcknowledged: { type: Boolean, required: true },
      noJobGuaranteeAcknowledged: { type: Boolean, required: true },
      termsAccepted: { type: Boolean, required: true },
      feePolicyAccepted: { type: Boolean, required: true },
      consentedAt: { type: Date, required: true },
      policyVersion: { type: String, required: true },
    },
    snapshot: {
      personalInfo: { type: mongoose.Schema.Types.Mixed, required: true },
      educationalInfo: { type: mongoose.Schema.Types.Mixed, required: true },
      professionalInfo: { type: mongoose.Schema.Types.Mixed, required: true },
      documents: { type: mongoose.Schema.Types.Mixed, required: true },
    },
    submittedAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true,
  }
);

// Prevent duplicate non-withdrawn applications by same candidate for same drive and role
applicationSchema.index(
  { candidate: 1, drive: 1, internship: 1 },
  {
    unique: true,
    partialFilterExpression: {
      status: { $ne: 'Withdrawn' },
    },
  }
);

export const Application = mongoose.model('Application', applicationSchema);
export default Application;
