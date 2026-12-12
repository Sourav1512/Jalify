import Candidate, { computeProfileCompletion } from '../models/Candidate.js';
import Application from '../models/Application.js';
import Assessment from '../models/Assessment.js';
import Payment from '../models/Payment.js';
import Recruitment from '../models/Recruitment.js';
import Notification from '../models/Notification.js';
import { AppError, asyncHandler, sendSuccess } from '../utils/errors.js';
import { readStoredFile } from '../services/storageService.js';

function sanitizeDocumentFilename(originalName) {
  const filename = String(originalName || 'document')
    .replace(/[^\w .-]/g, '_')
    .replace(/^\.+/, '')
    .trim()
    .slice(0, 180)
    .replace(/[. ]+$/g, '');

  return filename || 'document';
}

export const getDashboard = asyncHandler(async (req, res) => {
  let candidate = await Candidate.findOne({ user: req.user._id });
  if (!candidate) {
    candidate = await Candidate.create({
      user: req.user._id,
      personalInfo: { fullName: req.user.name, email: req.user.email },
      profileCompletion: 18,
    });
  }

  const [applications, payments, assessments, notifications] = await Promise.all([
    Application.find({ user: req.user._id })
      .populate('internship', 'title department duration workMode stipendDisclosure')
      .populate('drive', 'name code assessmentFeeINR freeWaiverEnabled assessmentConfig')
      .sort({ createdAt: -1 }),
    Payment.find({ user: req.user._id }).sort({ createdAt: -1 }),
    Assessment.find({ user: req.user._id })
      .select('-questions.selectedOriginalIndex -questions.optionOrder')
      .sort({ createdAt: -1 }),
    Notification.find({ user: req.user._id }).sort({ createdAt: -1 }).limit(20),
  ]);

  const appIds = applications.map((a) => a._id);
  const recruitments = await Recruitment.find({ application: { $in: appIds } }).select(
    'application shortlistingStatus interviewDetails finalDecision'
  );
  const recByApp = new Map(recruitments.map((r) => [r.application.toString(), r]));

  const enrichedApplications = applications.map((app) => {
    const obj = app.toObject();
    const rec = recByApp.get(app._id.toString());
    obj.interviewDetails = rec?.interviewDetails?.status === 'scheduled' || rec?.interviewDetails?.status === 'completed'
      ? {
          scheduledAt: rec.interviewDetails.scheduledAt,
          mode: rec.interviewDetails.mode,
          meetingLink: rec.interviewDetails.meetingLink,
          status: rec.interviewDetails.status,
        }
      : null;
    return obj;
  });

  return sendSuccess(res, {
    data: {
      user: req.user.toSafeJSON(),
      candidate,
      applications: enrichedApplications,
      payments,
      assessments,
      notifications,
    },
  });
});

export const getProfile = asyncHandler(async (req, res) => {
  let candidate = await Candidate.findOne({ user: req.user._id });
  if (!candidate) {
    candidate = await Candidate.create({
      user: req.user._id,
      personalInfo: { fullName: req.user.name, email: req.user.email },
      profileCompletion: 18,
    });
  }
  return sendSuccess(res, { data: { candidate } });
});

export const updateProfile = asyncHandler(async (req, res) => {
  let candidate = await Candidate.findOne({ user: req.user._id });
  if (!candidate) {
    candidate = await Candidate.create({ user: req.user._id });
  }

  if (req.body.personalInfo) {
    candidate.personalInfo = {
      ...(candidate.personalInfo?.toObject?.() || candidate.personalInfo || {}),
      ...req.body.personalInfo,
      email: req.user.email,
    };
  }
  if (req.body.educationalInfo) {
    candidate.educationalInfo = {
      ...(candidate.educationalInfo?.toObject?.() || candidate.educationalInfo || {}),
      ...req.body.educationalInfo,
    };
  }
  if (req.body.professionalInfo) {
    candidate.professionalInfo = {
      ...(candidate.professionalInfo?.toObject?.() || candidate.professionalInfo || {}),
      ...req.body.professionalInfo,
    };
  }

  candidate.profileCompletion = computeProfileCompletion(candidate);
  await candidate.save();

  return sendSuccess(res, {
    message: 'Profile updated successfully.',
    data: { candidate },
  });
});

export const markNotificationRead = asyncHandler(async (req, res) => {
  const { id } = req.params;
  if (id === 'all') {
    await Notification.updateMany({ user: req.user._id, read: false }, { read: true });
    return sendSuccess(res, { message: 'All notifications marked as read.' });
  }
  const notification = await Notification.findOneAndUpdate(
    { _id: id, user: req.user._id },
    { read: true },
    { returnDocument: 'after' }
  );
  if (!notification) {
    throw new AppError('Notification not found.', 404, 'NOTIFICATION_NOT_FOUND');
  }
  return sendSuccess(res, { data: { notification } });
});

export const downloadProtectedDocument = asyncHandler(async (req, res) => {
  const { candidateId, documentId } = req.params;
  const candidate = await Candidate.findById(candidateId);
  if (!candidate) {
    throw new AppError('Candidate record not found.', 404, 'CANDIDATE_NOT_FOUND');
  }

  if (req.user.role !== 'admin' && candidate.user.toString() !== req.user._id.toString()) {
    throw new AppError('You do not have permission to access this document.', 403, 'FORBIDDEN');
  }

  const allDocs = [
    ...(candidate.documents?.resume ? [candidate.documents.resume] : []),
    ...(candidate.documents?.certificates || []),
    ...(candidate.documents?.additionalDocs || []),
  ];

  const docMeta = allDocs.find((d) => d.documentId === documentId);
  if (!docMeta) {
    throw new AppError('Document not found.', 404, 'DOCUMENT_NOT_FOUND');
  }

  const fileBuffer = await readStoredFile(docMeta);
  res.setHeader('Content-Type', docMeta.mimeType);
  res.setHeader('Content-Disposition', `inline; filename="${sanitizeDocumentFilename(docMeta.originalName)}"`);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cache-Control', 'private, no-store');
  return res.send(fileBuffer);
});
