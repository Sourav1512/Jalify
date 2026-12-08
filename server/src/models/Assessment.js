import mongoose from 'mongoose';
import { ASSESSMENT_SECTIONS } from '../../../shared/constants.js';

const assessmentQuestionEntrySchema = new mongoose.Schema(
  {
    questionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Question',
      required: true,
    },
    order: { type: Number, required: true },
    category: { type: String, enum: ASSESSMENT_SECTIONS, required: true },
    // Mapping from shuffled display index (0..3) -> original option index (0..3)
    optionOrder: {
      type: [Number],
      required: true,
      validate: [(arr) => arr.length === 4, 'optionOrder must contain 4 indices'],
    },
    // Stored as original option index (0..3) to be immune to shuffling
    selectedOriginalIndex: {
      type: Number,
      min: 0,
      max: 3,
      default: null,
    },
    markedForReview: { type: Boolean, default: false },
    visited: { type: Boolean, default: false },
    answeredAt: { type: Date, default: null },
  },
  { _id: false }
);

const assessmentSchema = new mongoose.Schema(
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
    drive: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'RecruitmentDrive',
      required: true,
    },
    attemptNumber: {
      type: Number,
      default: 1,
      min: 1,
    },
    status: {
      type: String,
      enum: ['in_progress', 'submitted', 'auto_submitted'],
      default: 'in_progress',
      index: true,
    },
    startedAt: {
      type: Date,
      required: true,
      default: Date.now,
    },
    expiresAt: {
      type: Date,
      required: true,
      index: true,
    },
    submittedAt: {
      type: Date,
      default: null,
    },
    durationMinutes: {
      type: Number,
      required: true,
      default: 60,
    },
    totalQuestions: {
      type: Number,
      required: true,
      default: 40,
    },
    totalMarks: {
      type: Number,
      required: true,
      default: 40,
    },
    questions: [assessmentQuestionEntrySchema],
    score: { type: Number, default: 0 },
    correctCount: { type: Number, default: 0 },
    incorrectCount: { type: Number, default: 0 },
    unansweredCount: { type: Number, default: 0 },
    percentage: { type: Number, default: 0 },
    timeTakenSeconds: { type: Number, default: 0 },
    sectionBreakdown: {
      type: Map,
      of: new mongoose.Schema(
        {
          total: Number,
          correct: Number,
          incorrect: Number,
          unanswered: Number,
          score: Number,
        },
        { _id: false }
      ),
      default: {},
    },
    deterrentEvents: {
      tabSwitchCount: { type: Number, default: 0 },
      fullscreenExitCount: { type: Number, default: 0 },
    },
  },
  {
    timestamps: true,
  }
);

assessmentSchema.index({ application: 1, attemptNumber: 1 }, { unique: true });

export const Assessment = mongoose.model('Assessment', assessmentSchema);
export default Assessment;
