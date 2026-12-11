import Candidate, { computeProfileCompletion } from '../models/Candidate.js';
import Internship from '../models/Internship.js';
import RecruitmentDrive from '../models/RecruitmentDrive.js';
import Application from '../models/Application.js';
import Recruitment from '../models/Recruitment.js';
import { AppError, asyncHandler, sendSuccess } from '../utils/errors.js';
import { generateApplicationId } from '../utils/crypto.js';
import { saveUploadedFile } from '../services/storageService.js';
import { sendEmail, emailTemplates } from '../services/emailService.js';
import { createNotification } from '../services/notificationService.js';
import { recordAuditLog } from '../services/auditService.js';
import { JALIFY_BRANDING } from '../../../shared/branding.js';

function mergeNonEmptyFields(existing, submitted) {
  const current = existing?.toObject?.() || existing || {};
  const nonEmptySubmitted = Object.fromEntries(
    Object.entries(submitted || {}).filter(([, value]) => {
      if (value === undefined || value === null) return false;
      if (typeof value === 'string' && !value.trim()) return false;
      if (Array.isArray(value) && value.length === 0) return false;
      return true;
    })
  );
  return { ...current, ...nonEmptySubmitted };
}

export const uploadDocuments = asyncHandler(async (req, res) => {
  let candidate = await Candidate.findOne({ user: req.user._id });
  if (!candidate) {
    candidate = await Candidate.create({ user: req.user._id, personalInfo: { email: req.user.email } });
  }

  const files = req.files || {};
  const resumeFiles = files.resume || [];
  const certFiles = files.certificates || [];
  const additionalFiles = files.additionalDocs || [];

  if (resumeFiles.length === 0 && certFiles.length === 0 && additionalFiles.length === 0) {
    throw new AppError('Please select at least one document to upload.', 400, 'NO_FILES_UPLOADED');
  }

  if (resumeFiles.length > 0) {
    candidate.documents.resume = await saveUploadedFile(resumeFiles[0], req.user._id);
  }

  if (certFiles.length > 0) {
    const savedCerts = await Promise.all(certFiles.map((f) => saveUploadedFile(f, req.user._id)));
    candidate.documents.certificates = [...(candidate.documents.certificates || []), ...savedCerts].slice(-5);
  }

  if (additionalFiles.length > 0) {
    const savedExtra = await Promise.all(
      additionalFiles.map((f) => saveUploadedFile(f, req.user._id))
    );
    candidate.documents.additionalDocs = [
      ...(candidate.documents.additionalDocs || []),
      ...savedExtra,
    ].slice(-5);
  }

  candidate.profileCompletion = computeProfileCompletion(candidate);
  await candidate.save();

  return sendSuccess(res, {
    message: 'Documents uploaded and validated successfully.',
    data: {
      documents: candidate.documents,
      profileCompletion: candidate.profileCompletion,
    },
  });
});

export const submitApplication = asyncHandler(async (req, res) => {
  const {
    internshipId,
    driveId,
    personalInfo,
    educationalInfo,
    professionalInfo,
    consent,
    feeWaiverRequest,
  } = req.body;

  const internship = await Internship.findById(internshipId);
  if (!internship || !internship.isActive) {
    throw new AppError('Selected internship role is not currently open.', 400, 'INVALID_INTERNSHIP');
  }

  const drive = driveId
    ? await RecruitmentDrive.findById(driveId)
    : await RecruitmentDrive.findOne({ status: 'active' }).sort({ createdAt: -1 });

  if (!drive || drive.status !== 'active') {
    throw new AppError('No active recruitment drive is currently accepting applications.', 400, 'NO_ACTIVE_DRIVE');
  }

  // Validate qualification against admin-configurable eligibility list
  const normalizedQual = educationalInfo.highestQualification.trim().toLowerCase();
  const isEligibleQual = drive.eligibleQualifications.some(
    (q) => q.trim().toLowerCase() === normalizedQual
  );
  if (!isEligibleQual) {
    throw new AppError(
      `Qualification "${educationalInfo.highestQualification}" is not in the eligible list (${drive.eligibleQualifications.join(', ')}) for this drive.`,
      400,
      'INELIGIBLE_QUALIFICATION'
    );
  }

  // GitHub required for technical roles where configured
  if (internship.requiresGithub && !professionalInfo.githubUrl) {
    throw new AppError(
      `A valid GitHub profile URL is required for ${internship.title}.`,
      400,
      'GITHUB_REQUIRED'
    );
  }

  let candidate = await Candidate.findOne({ user: req.user._id });
  if (!candidate) {
    candidate = await Candidate.create({ user: req.user._id });
  }

  if (!candidate.documents?.resume?.documentId) {
    throw new AppError('Please upload your Resume (PDF) before submitting your application.', 400, 'RESUME_REQUIRED');
  }

  // Reuse an existing application instead of creating a duplicate or returning an unexplained 409.
  const existingApplication = await Application.findOne({
    candidate: candidate._id,
    drive: drive._id,
    internship: internship._id,
    status: { $ne: 'Withdrawn' },
  });

  // Update candidate master profile
  candidate.personalInfo = {
    ...mergeNonEmptyFields(candidate.personalInfo, personalInfo),
    email: req.user.email,
  };
  candidate.educationalInfo = mergeNonEmptyFields(candidate.educationalInfo, {
    ...educationalInfo,
    backlogCount: educationalInfo.hasActiveBacklogs ? educationalInfo.backlogCount : 0,
  });
  candidate.professionalInfo = mergeNonEmptyFields(candidate.professionalInfo, {
    ...professionalInfo,
    preferredRole: internship.title,
  });
  candidate.profileCompletion = computeProfileCompletion(candidate);
  await candidate.save();

  const waiverRequested = Boolean(feeWaiverRequest?.requested && drive.freeWaiverEnabled);
  if (waiverRequested && (!feeWaiverRequest.reason || feeWaiverRequest.reason.trim().length < 10)) {
    throw new AppError(
      'Please provide a brief reason (at least 10 characters) when requesting an assessment fee waiver.',
      400,
      'WAIVER_REASON_REQUIRED'
    );
  }

  if (existingApplication) {
    const editableStatuses = ['Draft', 'Submitted', 'Payment Pending', 'Assessment Pending'];
    if (editableStatuses.includes(existingApplication.status)) {
      existingApplication.status =
        existingApplication.status === 'Draft' ? 'Payment Pending' : existingApplication.status;
      existingApplication.feeWaiverRequest = waiverRequested
        ? {
            requested: true,
            reason: feeWaiverRequest.reason.trim(),
            status: 'pending',
          }
        : { requested: false, status: 'none' };
      existingApplication.consent = {
        ...consent,
        consentedAt: existingApplication.consent?.consentedAt || new Date(),
        policyVersion: JALIFY_BRANDING.policyVersion,
      };
      existingApplication.snapshot = {
        personalInfo: candidate.personalInfo,
        educationalInfo: candidate.educationalInfo,
        professionalInfo: candidate.professionalInfo,
        documents: candidate.documents,
      };
      await existingApplication.save();
    }

    const resumed = await Application.findById(existingApplication._id)
      .populate('internship', 'title department duration workMode stipendDisclosure')
      .populate('drive', 'name code assessmentFeeINR freeWaiverEnabled assessmentConfig');

    return sendSuccess(res, {
      statusCode: 200,
      message: `Existing application ${existingApplication.applicationId} retrieved; no duplicate was created.`,
      data: {
        application: resumed,
        resumed: true,
      },
    });
  }

  // Generate unique application ID
  let applicationId;
  for (let attempt = 0; attempt < 5; attempt++) {
    const candidateId = generateApplicationId();
    const exists = await Application.exists({ applicationId: candidateId });
    if (!exists) {
      applicationId = candidateId;
      break;
    }
  }
  if (!applicationId) {
    throw new AppError('Unable to generate unique application ID. Please retry.', 500, 'ID_GENERATION_FAILED');
  }

  let application;
  try {
    application = await Application.create({
      applicationId,
      user: req.user._id,
      candidate: candidate._id,
      internship: internship._id,
      drive: drive._id,
      status: 'Payment Pending',
      paymentStatus: 'unpaid',
      assessmentStatus: 'locked',
      feeWaiverRequest: waiverRequested
        ? {
            requested: true,
            reason: feeWaiverRequest.reason.trim(),
            status: 'pending',
          }
        : { requested: false, status: 'none' },
      consent: {
        ...consent,
        consentedAt: new Date(),
        policyVersion: JALIFY_BRANDING.policyVersion,
      },
      snapshot: {
        personalInfo: candidate.personalInfo,
        educationalInfo: candidate.educationalInfo,
        professionalInfo: candidate.professionalInfo,
        documents: candidate.documents,
      },
      submittedAt: new Date(),
    });
  } catch (error) {
    if (error?.code === 11000) {
      const concurrentApplication = await Application.findOne({
        candidate: candidate._id,
        drive: drive._id,
        internship: internship._id,
        status: { $ne: 'Withdrawn' },
      })
        .populate('internship', 'title department duration workMode stipendDisclosure')
        .populate('drive', 'name code assessmentFeeINR freeWaiverEnabled assessmentConfig');
      if (concurrentApplication) {
        return sendSuccess(res, {
          statusCode: 200,
          message: `Existing application ${concurrentApplication.applicationId} retrieved; no duplicate was created.`,
          data: { application: concurrentApplication, resumed: true },
        });
      }
    }
    throw error;
  }

  await Recruitment.create({
    application: application._id,
    statusHistory: [
      {
        fromStatus: null,
        toStatus: 'Payment Pending',
        changedBy: req.user._id,
        changedByName: req.user.name,
        reason: 'Application submitted by candidate',
      },
    ],
  });

  const tpl = emailTemplates.applicationConfirmation({
    name: req.user.name,
    applicationId: application.applicationId,
    roleTitle: internship.title,
  });
  await sendEmail({ to: req.user.email, ...tpl });

  await createNotification({
    userId: req.user._id,
    title: `Application Submitted (${application.applicationId})`,
    message: `Your application for ${internship.title} was received. Complete the ₹${drive.assessmentFeeINR} assessment fee or wait for waiver review to unlock the test.`,
    type: 'action',
    link: `/applications/${application.applicationId}`,
  });

  await recordAuditLog({
    actor: req.user._id,
    actorRole: 'candidate',
    action: 'APPLICATION_SUBMITTED',
    targetResource: 'Application',
    targetId: application._id,
    metadata: { applicationId: application.applicationId, internship: internship.title },
    ipAddress: req.ip,
  });

  const populated = await Application.findById(application._id)
    .populate('internship', 'title department duration workMode stipendDisclosure')
    .populate('drive', 'name code assessmentFeeINR freeWaiverEnabled assessmentConfig');

  return sendSuccess(res, {
    statusCode: 201,
    message: 'Application submitted successfully.',
    data: { application: populated },
  });
});

export const getMyApplications = asyncHandler(async (req, res) => {
  const applications = await Application.find({ user: req.user._id })
    .populate('internship', 'title department duration workMode stipendDisclosure')
    .populate('drive', 'name code assessmentFeeINR freeWaiverEnabled assessmentConfig')
    .sort({ createdAt: -1 });

  return sendSuccess(res, { data: { applications } });
});

export const getApplicationById = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const query = id.startsWith('JLF-') ? { applicationId: id } : { _id: id };

  const application = await Application.findOne(query)
    .populate('internship')
    .populate('drive');

  if (!application) {
    throw new AppError('Application not found.', 404, 'APPLICATION_NOT_FOUND');
  }
  if (req.user.role !== 'admin' && application.user.toString() !== req.user._id.toString()) {
    throw new AppError('You do not have permission to view this application.', 403, 'FORBIDDEN');
  }

  return sendSuccess(res, { data: { application } });
});

export const withdrawApplication = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const application = await Application.findById(id);
  if (!application) {
    throw new AppError('Application not found.', 404, 'APPLICATION_NOT_FOUND');
  }
  if (application.user.toString() !== req.user._id.toString()) {
    throw new AppError('Forbidden.', 403, 'FORBIDDEN');
  }
  if (['Selected', 'Rejected', 'Withdrawn'].includes(application.status)) {
    throw new AppError(`Cannot withdraw an application in "${application.status}" status.`, 400, 'INVALID_STATUS_TRANSITION');
  }

  const prev = application.status;
  application.status = 'Withdrawn';
  await application.save();

  await Recruitment.findOneAndUpdate(
    { application: application._id },
    {
      $push: {
        statusHistory: {
          fromStatus: prev,
          toStatus: 'Withdrawn',
          changedBy: req.user._id,
          changedByName: req.user.name,
          reason: 'Withdrawn by candidate',
        },
      },
    }
  );

  return sendSuccess(res, { message: 'Application withdrawn.', data: { application } });
});
