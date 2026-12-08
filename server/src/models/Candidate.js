import mongoose from 'mongoose';

const documentMetadataSchema = new mongoose.Schema(
  {
    documentId: { type: String, required: true },
    originalName: { type: String, required: true },
    storedName: { type: String, required: true },
    mimeType: { type: String, required: true },
    sizeBytes: { type: Number, required: true },
    driver: { type: String, enum: ['local', 's3', 'cloudinary'], default: 'local' },
    storageKey: { type: String, required: true },
    uploadedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const candidateSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
      index: true,
    },
    personalInfo: {
      fullName: { type: String, trim: true, maxlength: 120 },
      email: { type: String, trim: true, lowercase: true },
      mobileNumber: { type: String, trim: true, maxlength: 20 },
      whatsappNumber: { type: String, trim: true, maxlength: 20 },
      dateOfBirth: { type: String, trim: true },
      gender: { type: String, trim: true, maxlength: 40 },
      city: { type: String, trim: true, maxlength: 80 },
      state: { type: String, trim: true, maxlength: 80 },
      country: { type: String, trim: true, maxlength: 80, default: 'India' },
    },
    educationalInfo: {
      highestQualification: { type: String, trim: true, maxlength: 80 },
      specialization: { type: String, trim: true, maxlength: 120 },
      collegeName: { type: String, trim: true, maxlength: 180 },
      currentYearOrSemester: { type: String, trim: true, maxlength: 60 },
      graduationYear: { type: Number, min: 2015, max: 2035 },
      cgpaOrPercentage: { type: String, trim: true, maxlength: 30 },
      class10Percentage: { type: Number, min: 0, max: 100 },
      class12Percentage: { type: Number, min: 0, max: 100 },
      hasActiveBacklogs: { type: Boolean, default: false },
      backlogCount: { type: Number, min: 0, max: 50, default: 0 },
    },
    professionalInfo: {
      preferredRole: { type: String, trim: true, maxlength: 120 },
      skills: [{ type: String, trim: true, maxlength: 60 }],
      previousInternshipExperience: { type: String, trim: true, maxlength: 1500 },
      previousWorkExperience: { type: String, trim: true, maxlength: 1500 },
      projectsCompleted: { type: String, trim: true, maxlength: 2500 },
      githubUrl: { type: String, trim: true, maxlength: 300 },
      linkedinUrl: { type: String, trim: true, maxlength: 300 },
      portfolioUrl: { type: String, trim: true, maxlength: 300 },
      reasonForJoining: { type: String, trim: true, maxlength: 2000 },
      availabilityDate: { type: String, trim: true, maxlength: 40 },
    },
    documents: {
      resume: { type: documentMetadataSchema, default: null },
      certificates: [{ type: documentMetadataSchema }],
      additionalDocs: [{ type: documentMetadataSchema }],
    },
    profileCompletion: {
      type: Number,
      min: 0,
      max: 100,
      default: 0,
    },
  },
  {
    timestamps: true,
  }
);

candidateSchema.index({ 'personalInfo.fullName': 'text', 'educationalInfo.collegeName': 'text' });

export function computeProfileCompletion(candidate) {
  let score = 0;
  const p = candidate.personalInfo || {};
  const e = candidate.educationalInfo || {};
  const pr = candidate.professionalInfo || {};
  const d = candidate.documents || {};

  const checks = [
    Boolean(p.fullName),
    Boolean(p.mobileNumber),
    Boolean(p.dateOfBirth),
    Boolean(p.city && p.state && p.country),
    Boolean(e.highestQualification),
    Boolean(e.collegeName),
    Boolean(e.graduationYear),
    Boolean(e.cgpaOrPercentage),
    Boolean(pr.skills && pr.skills.length > 0),
    Boolean(pr.projectsCompleted || pr.reasonForJoining),
    Boolean(d.resume && d.resume.documentId),
  ];

  const passed = checks.filter(Boolean).length;
  score = Math.round((passed / checks.length) * 100);
  return score;
}

export const Candidate = mongoose.model('Candidate', candidateSchema);
export default Candidate;
