import mongoose from 'mongoose';

const internshipSchema = new mongoose.Schema(
  {
    slug: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    department: {
      type: String,
      required: true,
      trim: true,
      maxlength: 80,
    },
    description: {
      type: String,
      required: true,
      trim: true,
      maxlength: 2000,
    },
    responsibilities: [{ type: String, trim: true }],
    requiredSkills: [{ type: String, trim: true }],
    eligibility: [{ type: String, trim: true }],
    duration: {
      type: String,
      default: '3 months',
      trim: true,
    },
    workMode: {
      type: String,
      default: 'Remote',
      trim: true,
    },
    stipendDisclosure: {
      type: String,
      default: 'Unpaid internship',
      trim: true,
    },
    isStipendPaid: {
      type: Boolean,
      default: false,
    },
    requiresGithub: {
      type: Boolean,
      default: false,
    },
    isActive: {
      type: Boolean,
      default: true,
      index: true,
    },
    displayOrder: {
      type: Number,
      default: 0,
    },
  },
  {
    timestamps: true,
  }
);

export const Internship = mongoose.model('Internship', internshipSchema);
export default Internship;
