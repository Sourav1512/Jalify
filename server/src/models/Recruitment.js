import mongoose from 'mongoose';

const recruitmentSchema = new mongoose.Schema(
  {
    application: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Application',
      required: true,
      unique: true,
      index: true,
    },
    shortlistingStatus: {
      type: String,
      enum: ['pending', 'shortlisted', 'rejected', 'on_hold'],
      default: 'pending',
      index: true,
    },
    interviewDetails: {
      scheduledAt: { type: Date, default: null },
      mode: { type: String, enum: ['Video Call', 'Phone', 'Technical Panel', null], default: null },
      meetingLink: { type: String, trim: true, maxlength: 500 },
      interviewer: { type: String, trim: true, maxlength: 120 },
      status: {
        type: String,
        enum: ['not_scheduled', 'scheduled', 'completed', 'cancelled', 'no_show'],
        default: 'not_scheduled',
      },
      feedback: { type: String, trim: true, maxlength: 2000 },
    },
    adminNotes: [
      {
        note: { type: String, required: true, trim: true, maxlength: 2000 },
        addedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        addedByName: { type: String },
        addedAt: { type: Date, default: Date.now },
      },
    ],
    finalDecision: {
      type: String,
      enum: ['pending', 'selected', 'rejected'],
      default: 'pending',
      index: true,
    },
    statusHistory: [
      {
        fromStatus: { type: String },
        toStatus: { type: String, required: true },
        changedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        changedByName: { type: String },
        reason: { type: String, trim: true, maxlength: 500 },
        changedAt: { type: Date, default: Date.now },
      },
    ],
  },
  {
    timestamps: true,
  }
);

export const Recruitment = mongoose.model('Recruitment', recruitmentSchema);
export default Recruitment;
