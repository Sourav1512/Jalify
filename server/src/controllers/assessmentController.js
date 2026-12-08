import Assessment from '../models/Assessment.js';
import { AppError, asyncHandler, sendSuccess } from '../utils/errors.js';
import {
  getCandidateAssessmentQuestions,
  saveCandidateAnswer,
  startOrResumeAssessment,
  submitCandidateAssessment,
} from '../services/assessmentService.js';

export const startAssessment = asyncHandler(async (req, res) => {
  const sessionData = await startOrResumeAssessment({
    applicationObjectId: req.body.applicationObjectId,
    userId: req.user._id,
  });

  return sendSuccess(res, {
    statusCode: 201,
    message: 'Aptitude assessment session ready.',
    data: { assessment: sessionData },
  });
});

export const getQuestions = asyncHandler(async (req, res) => {
  const sessionData = await getCandidateAssessmentQuestions({
    assessmentId: req.params.id,
    userId: req.user._id,
  });

  return sendSuccess(res, {
    data: { assessment: sessionData },
  });
});

export const saveAnswer = asyncHandler(async (req, res) => {
  const result = await saveCandidateAnswer({
    assessmentId: req.params.id,
    userId: req.user._id,
    ...req.body,
  });

  return sendSuccess(res, {
    message: result.autoSubmitted
      ? 'Assessment time expired and was automatically submitted.'
      : 'Answer saved.',
    data: result,
  });
});

export const submitAssessment = asyncHandler(async (req, res) => {
  const finalized = await submitCandidateAssessment({
    assessmentId: req.params.id,
    userId: req.user._id,
  });

  return sendSuccess(res, {
    message: 'Assessment submitted successfully.',
    data: {
      assessmentId: finalized._id.toString(),
      status: finalized.status,
    },
  });
});

export const getResult = asyncHandler(async (req, res) => {
  const assessment = await Assessment.findById(req.params.id)
    .populate('application', 'applicationId status internship')
    .populate({
      path: 'application',
      populate: { path: 'internship', select: 'title department' },
    })
    .populate('candidate', 'personalInfo.fullName');

  if (!assessment) {
    throw new AppError('Assessment result not found.', 404, 'ASSESSMENT_NOT_FOUND');
  }
  if (req.user.role !== 'admin' && assessment.user.toString() !== req.user._id.toString()) {
    throw new AppError('You do not have permission to view this result.', 403, 'FORBIDDEN');
  }
  if (assessment.status === 'in_progress') {
    throw new AppError('Assessment has not been submitted yet.', 400, 'ASSESSMENT_IN_PROGRESS');
  }

  return sendSuccess(res, {
    data: {
      result: {
        id: assessment._id.toString(),
        applicationId: assessment.applicationId,
        candidateName: assessment.candidate?.personalInfo?.fullName || req.user.name,
        internshipRole: assessment.application?.internship?.title || '',
        applicationStatus: assessment.application?.status || '',
        status: assessment.status,
        score: assessment.score,
        totalMarks: assessment.totalMarks,
        totalQuestions: assessment.totalQuestions,
        percentage: assessment.percentage,
        correctCount: assessment.correctCount,
        incorrectCount: assessment.incorrectCount,
        unansweredCount: assessment.unansweredCount,
        timeTakenSeconds: assessment.timeTakenSeconds,
        startedAt: assessment.startedAt,
        submittedAt: assessment.submittedAt,
        sectionBreakdown: Object.fromEntries(assessment.sectionBreakdown || []),
      },
    },
  });
});
