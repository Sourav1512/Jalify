import mongoose from 'mongoose';
import { ASSESSMENT_SECTIONS } from '../../../shared/constants.js';

const questionSchema = new mongoose.Schema(
  {
    questionText: {
      type: String,
      required: true,
      trim: true,
      maxlength: 2000,
    },
    options: {
      type: [String],
      required: true,
      validate: {
        validator: (arr) => Array.isArray(arr) && arr.length === 4 && arr.every((o) => o && o.trim().length > 0),
        message: 'Each question must have exactly 4 non-empty options.',
      },
    },
    // Stored securely on server; never selected in candidate API queries
    correctOptionIndex: {
      type: Number,
      required: true,
      min: 0,
      max: 3,
      select: false,
    },
    category: {
      type: String,
      enum: ASSESSMENT_SECTIONS,
      required: true,
      index: true,
    },
    difficulty: {
      type: String,
      enum: ['easy', 'medium', 'hard'],
      default: 'medium',
      index: true,
    },
    marks: {
      type: Number,
      default: 1,
      min: 1,
    },
    isActive: {
      type: Boolean,
      default: true,
      index: true,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
  },
  {
    timestamps: true,
  }
);

export const Question = mongoose.model('Question', questionSchema);
export default Question;
