import mongoose from 'mongoose';
import {
  DEFAULT_ASSESSMENT_CONFIG,
  DEFAULT_ELIGIBLE_QUALIFICATIONS,
  ASSESSMENT_FEE_INR,
} from '../../../shared/constants.js';

const recruitmentDriveSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 150,
    },
    code: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
      index: true,
    },
    startDate: {
      type: Date,
      required: true,
    },
    endDate: {
      type: Date,
      required: true,
    },
    availableRoles: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Internship',
      },
    ],
    eligibleQualifications: {
      type: [String],
      default: () => [...DEFAULT_ELIGIBLE_QUALIFICATIONS],
    },
    assessmentFeeINR: {
      type: Number,
      default: ASSESSMENT_FEE_INR,
      min: 0,
    },
    freeWaiverEnabled: {
      type: Boolean,
      default: true,
    },
    assessmentConfig: {
      totalQuestions: { type: Number, default: DEFAULT_ASSESSMENT_CONFIG.totalQuestions },
      durationMinutes: { type: Number, default: DEFAULT_ASSESSMENT_CONFIG.durationMinutes },
      marksPerQuestion: { type: Number, default: DEFAULT_ASSESSMENT_CONFIG.marksPerQuestion },
      negativeMarking: { type: Number, default: DEFAULT_ASSESSMENT_CONFIG.negativeMarking },
      passingPercentage: { type: Number, default: DEFAULT_ASSESSMENT_CONFIG.passingPercentage },
      sectionDistribution: {
        'Quantitative Aptitude': { type: Number, default: 10 },
        'Logical Reasoning': { type: Number, default: 10 },
        'Verbal Ability': { type: Number, default: 10 },
        'Analytical Reasoning': { type: Number, default: 10 },
      },
    },
    status: {
      type: String,
      enum: ['upcoming', 'active', 'closed'],
      default: 'active',
      index: true,
    },
  },
  {
    timestamps: true,
  }
);

export const RecruitmentDrive = mongoose.model('RecruitmentDrive', recruitmentDriveSchema);
export default RecruitmentDrive;
