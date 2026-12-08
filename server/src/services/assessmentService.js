import Application from '../models/Application.js';
import Assessment from '../models/Assessment.js';
import Question from '../models/Question.js';
import User from '../models/User.js';
import { AppError } from '../utils/errors.js';
import { shuffleArray } from '../utils/crypto.js';
import { ASSESSMENT_SECTIONS, DEFAULT_ASSESSMENT_CONFIG } from '../../../shared/constants.js';
import { createNotification } from './notificationService.js';
import { sendEmail, emailTemplates } from './emailService.js';

export function formatAssessmentForCandidate(assessment, questionDocsById) {
  const now = Date.now();
  const remainingSeconds =
    assessment.status === 'in_progress'
      ? Math.max(0, Math.floor((new Date(assessment.expiresAt).getTime() - now) / 1000))
      : 0;

  const questions = assessment.questions
    .slice()
    .sort((a, b) => a.order - b.order)
    .map((entry) => {
      const qDoc = questionDocsById.get(entry.questionId.toString());
      const shuffledOptions = entry.optionOrder.map((origIdx, displayIdx) => ({
        index: displayIdx,
        text: qDoc?.options?.[origIdx] || '',
      }));

      const selectedDisplayIndex =
        entry.selectedOriginalIndex === null || entry.selectedOriginalIndex === undefined
          ? null
          : entry.optionOrder.indexOf(entry.selectedOriginalIndex);

      return {
        order: entry.order,
        questionId: entry.questionId.toString(),
        category: entry.category,
        questionText: qDoc?.questionText || '',
        options: shuffledOptions,
        selectedIndex: selectedDisplayIndex === -1 ? null : selectedDisplayIndex,
        markedForReview: entry.markedForReview,
        visited: entry.visited,
      };
    });

  return {
    id: assessment._id.toString(),
    applicationId: assessment.applicationId,
    status: assessment.status,
    startedAt: assessment.startedAt,
    expiresAt: assessment.expiresAt,
    submittedAt: assessment.submittedAt,
    durationMinutes: assessment.durationMinutes,
    totalQuestions: assessment.totalQuestions,
    totalMarks: assessment.totalMarks,
    remainingSeconds,
    serverNow: new Date(now).toISOString(),
    questions,
  };
}

export async function finalizeAssessmentSubmission(assessment, { autoSubmitted = false } = {}) {
  if (assessment.status === 'submitted' || assessment.status === 'auto_submitted') {
    return assessment;
  }

  const questionIds = assessment.questions.map((q) => q.questionId);
  const questionDocs = await Question.find({ _id: { $in: questionIds } }).select(
    '+correctOptionIndex marks category'
  );
  const qMap = new Map(questionDocs.map((q) => [q._id.toString(), q]));

  let score = 0;
  let correctCount = 0;
  let incorrectCount = 0;
  let unansweredCount = 0;
  let totalMarks = 0;

  const sectionTotals = {};
  for (const sec of ASSESSMENT_SECTIONS) {
    sectionTotals[sec] = { total: 0, correct: 0, incorrect: 0, unanswered: 0, score: 0 };
  }

  for (const entry of assessment.questions) {
    const qDoc = qMap.get(entry.questionId.toString());
    const marks = qDoc?.marks || 1;
    totalMarks += marks;
    const sec = entry.category;
    if (!sectionTotals[sec]) {
      sectionTotals[sec] = { total: 0, correct: 0, incorrect: 0, unanswered: 0, score: 0 };
    }
    sectionTotals[sec].total += 1;

    if (entry.selectedOriginalIndex === null || entry.selectedOriginalIndex === undefined) {
      unansweredCount += 1;
      sectionTotals[sec].unanswered += 1;
    } else if (qDoc && entry.selectedOriginalIndex === qDoc.correctOptionIndex) {
      correctCount += 1;
      score += marks;
      sectionTotals[sec].correct += 1;
      sectionTotals[sec].score += marks;
    } else {
      incorrectCount += 1;
      sectionTotals[sec].incorrect += 1;
    }
  }

  const now = new Date();
  const effectiveSubmitTime =
    autoSubmitted && now > assessment.expiresAt ? assessment.expiresAt : now;
  const timeTakenSeconds = Math.max(
    0,
    Math.min(
      assessment.durationMinutes * 60,
      Math.floor((effectiveSubmitTime.getTime() - new Date(assessment.startedAt).getTime()) / 1000)
    )
  );

  const percentage = totalMarks > 0 ? Number(((score / totalMarks) * 100).toFixed(2)) : 0;

  assessment.status = autoSubmitted ? 'auto_submitted' : 'submitted';
  assessment.submittedAt = effectiveSubmitTime;
  assessment.totalMarks = totalMarks;
  assessment.score = score;
  assessment.correctCount = correctCount;
  assessment.incorrectCount = incorrectCount;
  assessment.unansweredCount = unansweredCount;
  assessment.percentage = percentage;
  assessment.timeTakenSeconds = timeTakenSeconds;
  assessment.sectionBreakdown = sectionTotals;

  await assessment.save();

  await Application.findByIdAndUpdate(assessment.application, {
    assessmentStatus: 'completed',
    status: 'Assessment Completed',
  });

  const user = await User.findById(assessment.user);
  if (user) {
    await createNotification({
      userId: user._id,
      title: 'Assessment Completed',
      message: `Your aptitude assessment for ${assessment.applicationId} is submitted. Score: ${score}/${totalMarks} (${percentage}%).`,
      type: 'success',
      link: `/assessment/${assessment._id}/result`,
    });
    const tpl = emailTemplates.assessmentCompletedAndResult({
      name: user.name,
      applicationId: assessment.applicationId,
      score,
      totalMarks,
      percentage,
    });
    await sendEmail({ to: user.email, ...tpl });
  }

  return assessment;
}

export async function startOrResumeAssessment({ applicationObjectId, userId }) {
  const application = await Application.findById(applicationObjectId).populate('drive');
  if (!application) {
    throw new AppError('Application not found.', 404, 'APPLICATION_NOT_FOUND');
  }
  if (application.user.toString() !== userId.toString()) {
    throw new AppError('You do not have access to this application.', 403, 'FORBIDDEN');
  }

  // Must have verified payment OR approved fee waiver
  const isPaymentSatisfied =
    application.paymentStatus === 'paid' || application.paymentStatus === 'waived';
  if (!isPaymentSatisfied || application.assessmentStatus === 'locked') {
    throw new AppError(
      'Assessment is locked. Please complete the ₹29 assessment fee payment or obtain an approved fee waiver first.',
      403,
      'ASSESSMENT_LOCKED'
    );
  }

  // Check existing attempt
  const existing = await Assessment.findOne({ application: application._id }).sort({
    attemptNumber: -1,
  });

  if (existing) {
    if (existing.status === 'submitted' || existing.status === 'auto_submitted') {
      throw new AppError(
        'You have already completed this aptitude assessment.',
        409,
        'ASSESSMENT_ALREADY_COMPLETED'
      );
    }

    if (Date.now() >= new Date(existing.expiresAt).getTime()) {
      await finalizeAssessmentSubmission(existing, { autoSubmitted: true });
      throw new AppError(
        'Your assessment timer has expired and your answers were automatically submitted.',
        409,
        'ASSESSMENT_EXPIRED'
      );
    }

    const qIds = existing.questions.map((q) => q.questionId);
    const qDocs = await Question.find({ _id: { $in: qIds } });
    const qMap = new Map(qDocs.map((q) => [q._id.toString(), q]));
    return formatAssessmentForCandidate(existing, qMap);
  }

  const config = application.drive?.assessmentConfig || DEFAULT_ASSESSMENT_CONFIG;
  const distribution =
    config.sectionDistribution || DEFAULT_ASSESSMENT_CONFIG.sectionDistribution;
  const durationMinutes = config.durationMinutes || 60;

  const selectedEntries = [];
  const qMap = new Map();
  let orderCounter = 1;

  for (const section of ASSESSMENT_SECTIONS) {
    const needed = Number(distribution[section] ?? 10);
    if (needed <= 0) continue;

    const pool = await Question.find({ category: section, isActive: true });
    if (pool.length < needed) {
      throw new AppError(
        `Insufficient active questions in "${section}" (required ${needed}, found ${pool.length}). Please contact support.`,
        503,
        'INSUFFICIENT_QUESTION_BANK'
      );
    }

    const chosen = shuffleArray(pool).slice(0, needed);
    for (const qDoc of chosen) {
      qMap.set(qDoc._id.toString(), qDoc);
      selectedEntries.push({
        questionId: qDoc._id,
        order: orderCounter++,
        category: qDoc.category,
        optionOrder: shuffleArray([0, 1, 2, 3]),
        selectedOriginalIndex: null,
        markedForReview: false,
        visited: false,
      });
    }
  }

  // Randomize overall question sequence across sections or keep shuffled order
  const shuffledEntries = shuffleArray(selectedEntries).map((entry, idx) => ({
    ...entry,
    order: idx + 1,
  }));

  const startedAt = new Date();
  const expiresAt = new Date(startedAt.getTime() + durationMinutes * 60 * 1000);

  const assessment = await Assessment.create({
    user: application.user,
    candidate: application.candidate,
    application: application._id,
    applicationId: application.applicationId,
    drive: application.drive._id,
    attemptNumber: 1,
    status: 'in_progress',
    startedAt,
    expiresAt,
    durationMinutes,
    totalQuestions: shuffledEntries.length,
    totalMarks: shuffledEntries.length * (config.marksPerQuestion || 1),
    questions: shuffledEntries,
  });

  application.assessmentStatus = 'in_progress';
  await application.save();

  return formatAssessmentForCandidate(assessment, qMap);
}

export async function getCandidateAssessmentQuestions({ assessmentId, userId }) {
  const assessment = await Assessment.findById(assessmentId);
  if (!assessment) {
    throw new AppError('Assessment session not found.', 404, 'ASSESSMENT_NOT_FOUND');
  }
  if (assessment.user.toString() !== userId.toString()) {
    throw new AppError('You do not have permission to access this assessment.', 403, 'FORBIDDEN');
  }

  if (assessment.status === 'in_progress' && Date.now() >= new Date(assessment.expiresAt).getTime()) {
    await finalizeAssessmentSubmission(assessment, { autoSubmitted: true });
    throw new AppError(
      'Assessment time expired. Your session has been automatically submitted.',
      409,
      'ASSESSMENT_EXPIRED'
    );
  }

  if (assessment.status !== 'in_progress') {
    throw new AppError('Assessment has already been submitted.', 409, 'ASSESSMENT_ALREADY_SUBMITTED');
  }

  const qIds = assessment.questions.map((q) => q.questionId);
  const qDocs = await Question.find({ _id: { $in: qIds } });
  const qMap = new Map(qDocs.map((q) => [q._id.toString(), q]));

  return formatAssessmentForCandidate(assessment, qMap);
}

export async function saveCandidateAnswer({
  assessmentId,
  userId,
  questionId,
  selectedDisplayIndex,
  markedForReview,
  visited,
  deterrentEvent,
}) {
  const assessment = await Assessment.findById(assessmentId);
  if (!assessment) {
    throw new AppError('Assessment session not found.', 404, 'ASSESSMENT_NOT_FOUND');
  }
  if (assessment.user.toString() !== userId.toString()) {
    throw new AppError('Unauthorized assessment modification.', 403, 'FORBIDDEN');
  }
  if (assessment.status !== 'in_progress') {
    throw new AppError('Assessment has already been submitted.', 409, 'ASSESSMENT_ALREADY_SUBMITTED');
  }

  // Server-authoritative expiry check
  if (Date.now() >= new Date(assessment.expiresAt).getTime()) {
    const finalized = await finalizeAssessmentSubmission(assessment, { autoSubmitted: true });
    return {
      autoSubmitted: true,
      status: finalized.status,
      assessmentId: finalized._id.toString(),
    };
  }

  if (deterrentEvent === 'tab_switch') {
    assessment.deterrentEvents.tabSwitchCount += 1;
  } else if (deterrentEvent === 'fullscreen_exit') {
    assessment.deterrentEvents.fullscreenExitCount += 1;
  }

  if (questionId) {
    const entry = assessment.questions.find((q) => q.questionId.toString() === questionId);
    if (!entry) {
      throw new AppError('Question is not part of this assessment session.', 400, 'INVALID_QUESTION');
    }
    if (visited !== undefined) {
      entry.visited = Boolean(visited);
    } else {
      entry.visited = true;
    }
    if (markedForReview !== undefined) {
      entry.markedForReview = Boolean(markedForReview);
    }
    if (selectedDisplayIndex !== undefined) {
      if (selectedDisplayIndex === null) {
        entry.selectedOriginalIndex = null;
        entry.answeredAt = null;
      } else {
        const origIdx = entry.optionOrder[selectedDisplayIndex];
        if (origIdx === undefined) {
          throw new AppError('Invalid answer option index.', 400, 'INVALID_OPTION');
        }
        entry.selectedOriginalIndex = origIdx;
        entry.answeredAt = new Date();
      }
    }
  }

  await assessment.save();

  const remainingSeconds = Math.max(
    0,
    Math.floor((new Date(assessment.expiresAt).getTime() - Date.now()) / 1000)
  );

  return {
    autoSubmitted: false,
    savedAt: new Date().toISOString(),
    remainingSeconds,
  };
}

export async function submitCandidateAssessment({ assessmentId, userId }) {
  const assessment = await Assessment.findById(assessmentId);
  if (!assessment) {
    throw new AppError('Assessment session not found.', 404, 'ASSESSMENT_NOT_FOUND');
  }
  if (assessment.user.toString() !== userId.toString()) {
    throw new AppError('Unauthorized assessment submission.', 403, 'FORBIDDEN');
  }

  const isExpired = Date.now() >= new Date(assessment.expiresAt).getTime();
  const finalized = await finalizeAssessmentSubmission(assessment, { autoSubmitted: isExpired });
  return finalized;
}
