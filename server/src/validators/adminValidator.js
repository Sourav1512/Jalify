import { z } from 'zod';
import { APPLICATION_STATUSES, ASSESSMENT_SECTIONS } from '../../../shared/constants.js';

export const updateApplicationStatusSchema = z.object({
  status: z.enum(APPLICATION_STATUSES),
  reason: z.string().trim().max(500).optional().or(z.literal('')),
  shortlistingStatus: z.enum(['pending', 'shortlisted', 'rejected', 'on_hold']).optional(),
  finalDecision: z.enum(['pending', 'selected', 'rejected']).optional(),
  interviewDetails: z
    .object({
      scheduledAt: z.string().optional().nullable(),
      mode: z.enum(['Video Call', 'Phone', 'Technical Panel']).optional().nullable(),
      meetingLink: z.string().trim().max(500).optional().or(z.literal('')),
      interviewer: z.string().trim().max(120).optional().or(z.literal('')),
      status: z.enum(['not_scheduled', 'scheduled', 'completed', 'cancelled', 'no_show']).optional(),
      feedback: z.string().trim().max(2000).optional().or(z.literal('')),
    })
    .optional(),
  adminNote: z.string().trim().max(2000).optional().or(z.literal('')),
});

export const waiverDecisionSchema = z.object({
  decision: z.enum(['approved', 'rejected']),
  reviewNote: z.string().trim().max(500).optional().or(z.literal('')),
});

export const questionSchema = z.object({
  questionText: z.string().trim().min(5, 'Question text is required').max(2000),
  options: z
    .array(z.string().trim().min(1, 'Option cannot be empty').max(500))
    .length(4, 'Exactly 4 options are required'),
  correctOptionIndex: z.coerce.number().int().min(0).max(3),
  category: z.enum(ASSESSMENT_SECTIONS),
  difficulty: z.enum(['easy', 'medium', 'hard']).default('medium'),
  marks: z.coerce.number().int().min(1).max(10).default(1),
  isActive: z.boolean().default(true),
});

export const driveUpdateSchema = z.object({
  name: z.string().trim().min(3).max(150).optional(),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
  eligibleQualifications: z.array(z.string().trim().min(1)).min(1).optional(),
  assessmentFeeINR: z.coerce.number().min(0).max(5000).optional(),
  freeWaiverEnabled: z.boolean().optional(),
  status: z.enum(['upcoming', 'active', 'closed']).optional(),
  assessmentConfig: z
    .object({
      totalQuestions: z.coerce.number().int().min(4).max(100).optional(),
      durationMinutes: z.coerce.number().int().min(5).max(180).optional(),
      marksPerQuestion: z.coerce.number().int().min(1).max(10).optional(),
      negativeMarking: z.coerce.number().min(0).max(5).optional(),
      passingPercentage: z.coerce.number().min(0).max(100).optional(),
      sectionDistribution: z
        .object({
          'Quantitative Aptitude': z.coerce.number().int().min(0).max(50),
          'Logical Reasoning': z.coerce.number().int().min(0).max(50),
          'Verbal Ability': z.coerce.number().int().min(0).max(50),
          'Analytical Reasoning': z.coerce.number().int().min(0).max(50),
        })
        .optional(),
    })
    .optional(),
});

export const internshipUpsertSchema = z.object({
  slug: z.string().trim().min(2).max(80).optional(),
  title: z.string().trim().min(2).max(120),
  department: z.string().trim().min(2).max(80),
  description: z.string().trim().min(10).max(2000),
  responsibilities: z.array(z.string().trim().min(1)).min(1),
  requiredSkills: z.array(z.string().trim().min(1)).min(1),
  eligibility: z.array(z.string().trim().min(1)).min(1),
  duration: z.string().trim().min(2).max(60).default('3 months'),
  workMode: z.string().trim().min(2).max(60).default('Remote'),
  stipendDisclosure: z.string().trim().min(2).max(120).default('Unpaid internship'),
  isStipendPaid: z.boolean().default(false),
  requiresGithub: z.boolean().default(false),
  isActive: z.boolean().default(true),
});
