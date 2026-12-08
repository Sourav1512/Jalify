import { z } from 'zod';

export const startAssessmentSchema = z.object({
  applicationObjectId: z.string().trim().min(1, 'Application ID is required'),
});

export const saveAnswerSchema = z.object({
  questionId: z.string().trim().min(1).optional(),
  selectedDisplayIndex: z.number().int().min(0).max(3).nullable().optional(),
  markedForReview: z.boolean().optional(),
  visited: z.boolean().optional(),
  deterrentEvent: z.enum(['tab_switch', 'fullscreen_exit']).optional(),
});
