import Application from '../models/Application.js';
import Assessment from '../models/Assessment.js';
import AuditLog from '../models/AuditLog.js';
import Candidate from '../models/Candidate.js';
import Internship from '../models/Internship.js';
import Payment from '../models/Payment.js';
import Question from '../models/Question.js';
import Recruitment from '../models/Recruitment.js';
import RecruitmentDrive from '../models/RecruitmentDrive.js';
import User from '../models/User.js';
import { AppError, asyncHandler, sendSuccess } from '../utils/errors.js';
import { ASSESSMENT_SECTIONS } from '../../../shared/constants.js';
import { generateRecruitmentExcelWorkbook } from '../services/excelService.js';
import { recordAuditLog } from '../services/auditService.js';
import { createNotification } from '../services/notificationService.js';
import { sendEmail, emailTemplates } from '../services/emailService.js';

export const getDashboardAnalytics = asyncHandler(async (_req, res) => {
  const [
    totalCandidates,
    totalApplications,
    paymentsCompleted,
    paymentsPending,
    assessmentsCompleted,
    assessmentsPending,
    shortlistedCount,
    selectedCount,
    rejectedCount,
    pendingWaivers,
    roleBreakdown,
    recentApplications,
  ] = await Promise.all([
    User.countDocuments({ role: 'candidate' }),
    Application.countDocuments({ status: { $ne: 'Withdrawn' } }),
    Application.countDocuments({ paymentStatus: { $in: ['paid', 'waived'] } }),
    Application.countDocuments({ paymentStatus: { $in: ['unpaid', 'pending', 'failed'] }, status: { $ne: 'Withdrawn' } }),
    Application.countDocuments({ assessmentStatus: 'completed' }),
    Application.countDocuments({ assessmentStatus: { $in: ['unlocked', 'in_progress'] } }),
    Application.countDocuments({ status: 'Shortlisted' }),
    Application.countDocuments({ status: 'Selected' }),
    Application.countDocuments({ status: 'Rejected' }),
    Application.countDocuments({ 'feeWaiverRequest.status': 'pending' }),
    Application.aggregate([
      { $match: { status: { $ne: 'Withdrawn' } } },
      { $group: { _id: '$internship', count: { $sum: 1 } } },
      {
        $lookup: {
          from: 'internships',
          localField: '_id',
          foreignField: '_id',
          as: 'role',
        },
      },
      { $unwind: { path: '$role', preserveNullAndEmptyArrays: true } },
      { $project: { _id: 0, roleTitle: '$role.title', count: 1 } },
    ]),
    Application.find()
      .populate('user', 'name email')
      .populate('internship', 'title')
      .sort({ createdAt: -1 })
      .limit(8),
  ]);

  return sendSuccess(res, {
    data: {
      metrics: {
        totalCandidates,
        totalApplications,
        paymentsCompleted,
        paymentsPending,
        assessmentsCompleted,
        assessmentsPending,
        shortlistedCount,
        selectedCount,
        rejectedCount,
        pendingWaivers,
      },
      roleBreakdown,
      recentApplications,
    },
  });
});

export const getCandidates = asyncHandler(async (req, res) => {
  const { search = '', qualification = '', page = 1, limit = 20 } = req.query;
  const pageNum = Math.max(1, Number(page) || 1);
  const limitNum = Math.min(100, Math.max(1, Number(limit) || 20));

  const query = {};
  if (qualification) {
    query['educationalInfo.highestQualification'] = new RegExp(`^${qualification}$`, 'i');
  }
  if (search) {
    const regex = new RegExp(search.trim(), 'i');
    query.$or = [
      { 'personalInfo.fullName': regex },
      { 'personalInfo.email': regex },
      { 'educationalInfo.collegeName': regex },
      { 'professionalInfo.preferredRole': regex },
    ];
  }

  const [candidates, total] = await Promise.all([
    Candidate.find(query)
      .populate('user', 'name email isEmailVerified accountStatus createdAt')
      .sort({ createdAt: -1 })
      .skip((pageNum - 1) * limitNum)
      .limit(limitNum),
    Candidate.countDocuments(query),
  ]);

  return sendSuccess(res, {
    data: { candidates },
    meta: { page: pageNum, limit: limitNum, total, totalPages: Math.ceil(total / limitNum) },
  });
});

export const getCandidateDetail = asyncHandler(async (req, res) => {
  const candidate = await Candidate.findById(req.params.id).populate(
    'user',
    'name email isEmailVerified accountStatus createdAt lastLoginAt'
  );
  if (!candidate) {
    throw new AppError('Candidate not found.', 404, 'CANDIDATE_NOT_FOUND');
  }

  const [applications, payments, assessments] = await Promise.all([
    Application.find({ candidate: candidate._id })
      .populate('internship', 'title department')
      .populate('drive', 'name code')
      .sort({ createdAt: -1 }),
    Payment.find({ candidate: candidate._id }).sort({ createdAt: -1 }),
    Assessment.find({ candidate: candidate._id })
      .select('-questions.selectedOriginalIndex -questions.optionOrder')
      .sort({ createdAt: -1 }),
  ]);

  return sendSuccess(res, {
    data: { candidate, applications, payments, assessments },
  });
});

export const getApplications = asyncHandler(async (req, res) => {
  const {
    search = '',
    status = '',
    paymentStatus = '',
    assessmentStatus = '',
    internshipId = '',
    qualification = '',
    waiverStatus = '',
    minScore = '',
    sortBy = 'createdAt',
    sortOrder = 'desc',
    page = 1,
    limit = 20,
  } = req.query;

  const pageNum = Math.max(1, Number(page) || 1);
  const limitNum = Math.min(100, Math.max(1, Number(limit) || 20));

  const query = {};
  if (status) query.status = status;
  if (paymentStatus) query.paymentStatus = paymentStatus;
  if (assessmentStatus) query.assessmentStatus = assessmentStatus;
  if (internshipId) query.internship = internshipId;
  if (waiverStatus) query['feeWaiverRequest.status'] = waiverStatus;
  if (qualification) {
    query['snapshot.educationalInfo.highestQualification'] = new RegExp(`^${qualification}$`, 'i');
  }
  if (search) {
    const regex = new RegExp(search.trim(), 'i');
    query.$or = [
      { applicationId: regex },
      { 'snapshot.personalInfo.fullName': regex },
      { 'snapshot.personalInfo.email': regex },
      { 'snapshot.educationalInfo.collegeName': regex },
    ];
  }

  let appIdsFilter = null;
  if (minScore !== '' && !Number.isNaN(Number(minScore))) {
    const matchingAssessments = await Assessment.find({
      status: { $in: ['submitted', 'auto_submitted'] },
      score: { $gte: Number(minScore) },
    }).select('application');
    appIdsFilter = matchingAssessments.map((a) => a.application);
    query._id = { $in: appIdsFilter };
  }

  const sortDirection = sortOrder === 'asc' ? 1 : -1;
  const sortField = ['createdAt', 'submittedAt', 'applicationId', 'status'].includes(sortBy)
    ? sortBy
    : 'createdAt';

  const [applications, total] = await Promise.all([
    Application.find(query)
      .populate('user', 'name email')
      .populate('internship', 'title department')
      .populate('drive', 'name code')
      .sort({ [sortField]: sortDirection })
      .skip((pageNum - 1) * limitNum)
      .limit(limitNum),
    Application.countDocuments(query),
  ]);

  const appIds = applications.map((a) => a._id);
  const [assessments, recruitments] = await Promise.all([
    Assessment.find({ application: { $in: appIds } }).select(
      'application score totalMarks percentage status submittedAt'
    ),
    Recruitment.find({ application: { $in: appIds } }),
  ]);

  const asmtMap = new Map(assessments.map((a) => [a.application.toString(), a]));
  const recMap = new Map(recruitments.map((r) => [r.application.toString(), r]));

  const enriched = applications.map((app) => {
    const obj = app.toObject();
    obj.assessmentSummary = asmtMap.get(app._id.toString()) || null;
    obj.recruitment = recMap.get(app._id.toString()) || null;
    return obj;
  });

  return sendSuccess(res, {
    data: { applications: enriched },
    meta: { page: pageNum, limit: limitNum, total, totalPages: Math.ceil(total / limitNum) },
  });
});

export const getApplicationDetailAdmin = asyncHandler(async (req, res) => {
  const application = await Application.findById(req.params.id)
    .populate('user', 'name email isEmailVerified')
    .populate('candidate')
    .populate('internship')
    .populate('drive');

  if (!application) {
    throw new AppError('Application not found.', 404, 'APPLICATION_NOT_FOUND');
  }

  const [payments, assessment, recruitment] = await Promise.all([
    Payment.find({ application: application._id }).sort({ createdAt: -1 }),
    Assessment.findOne({ application: application._id }).sort({ attemptNumber: -1 }),
    Recruitment.findOne({ application: application._id }),
  ]);

  let assessmentDetail = assessment?.toObject?.() || assessment;
  if (assessmentDetail) {
    const questionIds = assessmentDetail.questions.map((entry) => entry.questionId);
    const questions = await Question.find({ _id: { $in: questionIds } });
    const questionMap = new Map(questions.map((question) => [question._id.toString(), question]));

    assessmentDetail = {
      ...assessmentDetail,
      answers: assessmentDetail.questions
        .slice()
        .sort((a, b) => a.order - b.order)
        .map((entry) => {
          const question = questionMap.get(entry.questionId.toString());
          const selectedDisplayIndex =
            entry.selectedOriginalIndex === null || entry.selectedOriginalIndex === undefined
              ? null
              : entry.optionOrder.indexOf(entry.selectedOriginalIndex);
          const correctDisplayIndex =
            question && Array.isArray(entry.optionOrder)
              ? entry.optionOrder.indexOf(question.correctOptionIndex)
              : null;

          return {
            order: entry.order,
            questionId: entry.questionId.toString(),
            category: entry.category,
            questionText: question?.questionText || '',
            options: (entry.optionOrder || []).map((originalIndex, displayIndex) => ({
              index: displayIndex,
              text: question?.options?.[originalIndex] || '',
            })),
            selectedIndex: selectedDisplayIndex === -1 ? null : selectedDisplayIndex,
            correctIndex: correctDisplayIndex === -1 ? null : correctDisplayIndex,
            isCorrect:
              selectedDisplayIndex !== null &&
              selectedDisplayIndex !== -1 &&
              correctDisplayIndex !== null &&
              selectedDisplayIndex === correctDisplayIndex,
            markedForReview: entry.markedForReview,
            visited: entry.visited,
            answeredAt: entry.answeredAt,
          };
        }),
    };
  }

  return sendSuccess(res, {
    data: { application, payments, assessment: assessmentDetail, recruitment },
  });
});

export const updateApplicationStatus = asyncHandler(async (req, res) => {
  const { status, reason, shortlistingStatus, finalDecision, interviewDetails, adminNote } = req.body;

  const application = await Application.findById(req.params.id)
    .populate('user', 'name email')
    .populate('internship', 'title');

  if (!application) {
    throw new AppError('Application not found.', 404, 'APPLICATION_NOT_FOUND');
  }

  const prevStatus = application.status;
  application.status = status;
  await application.save();

  let recruitment = await Recruitment.findOne({ application: application._id });
  if (!recruitment) {
    recruitment = new Recruitment({ application: application._id });
  }

  if (shortlistingStatus) recruitment.shortlistingStatus = shortlistingStatus;
  if (status === 'Shortlisted' && !shortlistingStatus) recruitment.shortlistingStatus = 'shortlisted';
  if (status === 'Selected') recruitment.finalDecision = finalDecision || 'selected';
  if (status === 'Rejected') {
    recruitment.finalDecision = finalDecision || 'rejected';
    if (!shortlistingStatus && recruitment.shortlistingStatus === 'pending') {
      recruitment.shortlistingStatus = 'rejected';
    }
  }
  if (finalDecision) recruitment.finalDecision = finalDecision;

  if (interviewDetails) {
    recruitment.interviewDetails = {
      ...(recruitment.interviewDetails?.toObject?.() || recruitment.interviewDetails || {}),
      ...interviewDetails,
      scheduledAt: interviewDetails.scheduledAt ? new Date(interviewDetails.scheduledAt) : recruitment.interviewDetails?.scheduledAt || null,
    };
  }

  if (adminNote) {
    recruitment.adminNotes.push({
      note: adminNote,
      addedBy: req.user._id,
      addedByName: req.user.name,
    });
  }

  if (prevStatus !== status || reason) {
    recruitment.statusHistory.push({
      fromStatus: prevStatus,
      toStatus: status,
      changedBy: req.user._id,
      changedByName: req.user.name,
      reason: reason || `Updated to ${status}`,
    });
  }

  await recruitment.save();

  await recordAuditLog({
    actor: req.user._id,
    actorRole: 'admin',
    action: 'APPLICATION_STATUS_UPDATED',
    targetResource: 'Application',
    targetId: application._id,
    metadata: { applicationId: application.applicationId, from: prevStatus, to: status, reason },
    ipAddress: req.ip,
  });

  if (application.user) {
    await createNotification({
      userId: application.user._id,
      title: `Application Status: ${status}`,
      message: `Your application ${application.applicationId} for ${application.internship?.title || 'Internship'} is now "${status}".`,
      type: status === 'Selected' || status === 'Shortlisted' ? 'success' : 'info',
      link: `/applications/${application.applicationId}`,
    });

    const tpl = emailTemplates.statusUpdate({
      name: application.user.name,
      applicationId: application.applicationId,
      status,
      roleTitle: application.internship?.title || 'Internship',
      interviewDetails: recruitment.interviewDetails,
    });
    await sendEmail({ to: application.user.email, ...tpl });
  }

  return sendSuccess(res, {
    message: 'Application status updated successfully.',
    data: { application, recruitment },
  });
});

export const reviewFeeWaiver = asyncHandler(async (req, res) => {
  const { decision, reviewNote } = req.body;
  const application = await Application.findById(req.params.id).populate('user', 'name email');
  if (!application) {
    throw new AppError('Application not found.', 404, 'APPLICATION_NOT_FOUND');
  }
  if (!application.feeWaiverRequest?.requested) {
    throw new AppError('This application does not have a fee waiver request.', 400, 'NO_WAIVER_REQUEST');
  }

  application.feeWaiverRequest.status = decision;
  application.feeWaiverRequest.reviewedBy = req.user._id;
  application.feeWaiverRequest.reviewedAt = new Date();
  application.feeWaiverRequest.reviewNote = reviewNote || '';

  if (decision === 'approved') {
    application.paymentStatus = 'waived';
    if (application.assessmentStatus === 'locked') {
      application.assessmentStatus = 'unlocked';
    }
    if (['Draft', 'Submitted', 'Payment Pending'].includes(application.status)) {
      application.status = 'Assessment Pending';
    }
    await Payment.create({
      user: application.user._id,
      candidate: application.candidate,
      application: application._id,
      applicationId: application.applicationId,
      amountINR: 0,
      amountPaise: 0,
      currency: 'INR',
      gateway: 'waiver',
      status: 'waived',
      verifiedAt: new Date(),
      verifiedVia: 'admin_waiver',
    });
  }

  await application.save();

  await recordAuditLog({
    actor: req.user._id,
    actorRole: 'admin',
    action: `WAIVER_${decision.toUpperCase()}`,
    targetResource: 'Application',
    targetId: application._id,
    metadata: { applicationId: application.applicationId, reviewNote },
    ipAddress: req.ip,
  });

  if (application.user) {
    const note =
      decision === 'approved'
        ? 'Your fee waiver request was approved. Your aptitude assessment is now unlocked.'
        : `Your fee waiver request was not approved (${reviewNote || 'Standard fee applies'}).`;

    await createNotification({
      userId: application.user._id,
      title: decision === 'approved' ? 'Fee Waiver Approved' : 'Fee Waiver Update',
      message: note,
      type: decision === 'approved' ? 'success' : 'warning',
      link: `/applications/${application.applicationId}`,
    });

    if (decision === 'approved') {
      const tpl = emailTemplates.assessmentUnlocked({
        name: application.user.name,
        applicationId: application.applicationId,
        note,
      });
      await sendEmail({ to: application.user.email, ...tpl });
    }
  }

  return sendSuccess(res, {
    message: `Fee waiver ${decision}.`,
    data: { application },
  });
});

export const getPaymentsAdmin = asyncHandler(async (req, res) => {
  const { status = '', search = '', page = 1, limit = 25 } = req.query;
  const pageNum = Math.max(1, Number(page) || 1);
  const limitNum = Math.min(100, Math.max(1, Number(limit) || 25));

  const query = {};
  if (status) query.status = status;
  if (search) {
    const regex = new RegExp(search.trim(), 'i');
    query.$or = [
      { applicationId: regex },
      { razorpayOrderId: regex },
      { razorpayPaymentId: regex },
    ];
  }

  const [payments, total] = await Promise.all([
    Payment.find(query)
      .populate('user', 'name email')
      .populate('application', 'applicationId status internship')
      .sort({ createdAt: -1 })
      .skip((pageNum - 1) * limitNum)
      .limit(limitNum),
    Payment.countDocuments(query),
  ]);

  return sendSuccess(res, {
    data: { payments },
    meta: { page: pageNum, limit: limitNum, total, totalPages: Math.ceil(total / limitNum) },
  });
});

export const getQuestionsAdmin = asyncHandler(async (req, res) => {
  const { category = '', difficulty = '', activeOnly = '' } = req.query;
  const query = {};
  if (category) query.category = category;
  if (difficulty) query.difficulty = difficulty;
  if (activeOnly === 'true') query.isActive = true;

  const questions = await Question.find(query)
    .select('+correctOptionIndex')
    .sort({ category: 1, createdAt: -1 });

  const countsBySection = {};
  for (const sec of ASSESSMENT_SECTIONS) {
    countsBySection[sec] = await Question.countDocuments({ category: sec, isActive: true });
  }

  return sendSuccess(res, {
    data: { questions, activeCountsBySection: countsBySection },
  });
});

export const createQuestion = asyncHandler(async (req, res) => {
  const question = await Question.create({
    ...req.body,
    createdBy: req.user._id,
  });
  const withAnswer = await Question.findById(question._id).select('+correctOptionIndex');

  await recordAuditLog({
    actor: req.user._id,
    actorRole: 'admin',
    action: 'QUESTION_CREATED',
    targetResource: 'Question',
    targetId: question._id,
    ipAddress: req.ip,
  });

  return sendSuccess(res, {
    statusCode: 201,
    message: 'Question added to bank.',
    data: { question: withAnswer },
  });
});

export const updateQuestion = asyncHandler(async (req, res) => {
  const question = await Question.findByIdAndUpdate(req.params.id, req.body, {
    returnDocument: 'after',
    runValidators: true,
  }).select('+correctOptionIndex');

  if (!question) {
    throw new AppError('Question not found.', 404, 'QUESTION_NOT_FOUND');
  }

  return sendSuccess(res, {
    message: 'Question updated.',
    data: { question },
  });
});

export const deleteQuestion = asyncHandler(async (req, res) => {
  const question = await Question.findByIdAndUpdate(
    req.params.id,
    { isActive: false },
    { returnDocument: 'after' }
  );
  if (!question) {
    throw new AppError('Question not found.', 404, 'QUESTION_NOT_FOUND');
  }
  return sendSuccess(res, { message: 'Question deactivated.', data: { question } });
});

export const getAssessmentResultsAdmin = asyncHandler(async (req, res) => {
  const { page = 1, limit = 25, minPercentage = '' } = req.query;
  const pageNum = Math.max(1, Number(page) || 1);
  const limitNum = Math.min(100, Math.max(1, Number(limit) || 25));

  const query = { status: { $in: ['submitted', 'auto_submitted'] } };
  if (minPercentage !== '' && !Number.isNaN(Number(minPercentage))) {
    query.percentage = { $gte: Number(minPercentage) };
  }

  const [results, total] = await Promise.all([
    Assessment.find(query)
      .select('-questions')
      .populate('user', 'name email')
      .populate({
        path: 'application',
        select: 'applicationId status internship',
        populate: { path: 'internship', select: 'title' },
      })
      .sort({ submittedAt: -1 })
      .skip((pageNum - 1) * limitNum)
      .limit(limitNum),
    Assessment.countDocuments(query),
  ]);

  return sendSuccess(res, {
    data: { results },
    meta: { page: pageNum, limit: limitNum, total, totalPages: Math.ceil(total / limitNum) },
  });
});

export const getDrivesAdmin = asyncHandler(async (_req, res) => {
  const drives = await RecruitmentDrive.find().populate('availableRoles').sort({ createdAt: -1 });
  return sendSuccess(res, { data: { drives } });
});

export const updateDriveAdmin = asyncHandler(async (req, res) => {
  const drive = await RecruitmentDrive.findById(req.params.id);
  if (!drive) {
    throw new AppError('Recruitment drive not found.', 404, 'DRIVE_NOT_FOUND');
  }

  // Validate active question bank sufficiency before updating assessment configuration
  const nextDist =
    req.body.assessmentConfig?.sectionDistribution ||
    drive.assessmentConfig?.sectionDistribution;

  if (nextDist) {
    for (const sec of ASSESSMENT_SECTIONS) {
      const needed = Number(nextDist[sec] ?? 0);
      if (needed > 0) {
        const available = await Question.countDocuments({ category: sec, isActive: true });
        if (available < needed) {
          throw new AppError(
            `Cannot save assessment configuration: "${sec}" requires ${needed} active questions, but only ${available} active questions exist.`,
            400,
            'INSUFFICIENT_QUESTION_BANK'
          );
        }
      }
    }
  }

  if (req.body.name) drive.name = req.body.name;
  if (req.body.startDate) drive.startDate = new Date(req.body.startDate);
  if (req.body.endDate) drive.endDate = new Date(req.body.endDate);
  if (req.body.eligibleQualifications) drive.eligibleQualifications = req.body.eligibleQualifications;
  if (req.body.assessmentFeeINR !== undefined) drive.assessmentFeeINR = req.body.assessmentFeeINR;
  if (req.body.freeWaiverEnabled !== undefined) drive.freeWaiverEnabled = req.body.freeWaiverEnabled;
  if (req.body.status) drive.status = req.body.status;
  if (req.body.assessmentConfig) {
    drive.assessmentConfig = {
      ...(drive.assessmentConfig?.toObject?.() || drive.assessmentConfig),
      ...req.body.assessmentConfig,
    };
  }

  await drive.save();
  await recordAuditLog({
    actor: req.user._id,
    actorRole: 'admin',
    action: 'DRIVE_UPDATED',
    targetResource: 'RecruitmentDrive',
    targetId: drive._id,
    ipAddress: req.ip,
  });

  return sendSuccess(res, { message: 'Recruitment drive configuration updated.', data: { drive } });
});

export const getInternshipsAdmin = asyncHandler(async (_req, res) => {
  const internships = await Internship.find().sort({ displayOrder: 1, createdAt: 1 });
  return sendSuccess(res, { data: { internships } });
});

export const upsertInternshipAdmin = asyncHandler(async (req, res) => {
  const { id } = req.params;
  if (id) {
    const internship = await Internship.findByIdAndUpdate(id, req.body, {
      returnDocument: 'after',
      runValidators: true,
    });
    if (!internship) {
      throw new AppError('Internship not found.', 404, 'INTERNSHIP_NOT_FOUND');
    }
    return sendSuccess(res, { message: 'Internship updated.', data: { internship } });
  }

  const slug =
    req.body.slug ||
    req.body.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '');
  const internship = await Internship.create({ ...req.body, slug });
  return sendSuccess(res, { statusCode: 201, message: 'Internship created.', data: { internship } });
});

export const exportExcelReport = asyncHandler(async (req, res) => {
  const workbook = await generateRecruitmentExcelWorkbook(req.query);

  await recordAuditLog({
    actor: req.user._id,
    actorRole: 'admin',
    action: 'EXCEL_REPORT_EXPORTED',
    targetResource: 'Report',
    metadata: req.query,
    ipAddress: req.ip,
  });

  const dateTag = new Date().toISOString().split('T')[0];
  res.setHeader(
    'Content-Type',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  );
  res.setHeader(
    'Content-Disposition',
    `attachment; filename="jalify-recruitment-report-${dateTag}.xlsx"`
  );

  await workbook.xlsx.write(res);
  res.end();
});

export const getAuditLogsAdmin = asyncHandler(async (req, res) => {
  const logs = await AuditLog.find()
    .populate('actor', 'name email role')
    .sort({ createdAt: -1 })
    .limit(50);

  return sendSuccess(res, { data: { logs } });
});
