import { z } from 'zod';

const optionalUrl = z
  .string()
  .trim()
  .max(300)
  .refine((val) => !val || /^https?:\/\//i.test(val), 'URL must start with http:// or https://')
  .optional()
  .or(z.literal(''));

export const applicationSubmissionSchema = z.object({
  internshipId: z.string().trim().min(1, 'Preferred internship role is required'),
  driveId: z.string().trim().optional(),
  personalInfo: z.object({
    fullName: z.string().trim().min(2, 'Full name is required').max(120),
    email: z.string().trim().email('Valid email is required').toLowerCase(),
    mobileNumber: z.string().trim().min(8, 'Valid mobile number is required').max(20),
    whatsappNumber: z.string().trim().max(20).optional().or(z.literal('')),
    dateOfBirth: z.string().trim().min(4, 'Date of birth is required'),
    gender: z.string().trim().max(40).optional().or(z.literal('')),
    city: z.string().trim().min(2, 'City is required').max(80),
    state: z.string().trim().min(2, 'State is required').max(80),
    country: z.string().trim().min(2, 'Country is required').max(80),
  }),
  educationalInfo: z.object({
    highestQualification: z.string().trim().min(2, 'Highest qualification is required').max(80),
    specialization: z.string().trim().min(2, 'Specialization / stream is required').max(120),
    collegeName: z.string().trim().min(2, 'College / University is required').max(180),
    currentYearOrSemester: z.string().trim().min(1, 'Current year or semester is required').max(60),
    graduationYear: z.coerce.number().int().min(2015).max(2035),
    cgpaOrPercentage: z.string().trim().min(1, 'CGPA or percentage is required').max(30),
    class10Percentage: z.coerce.number().min(0).max(100),
    class12Percentage: z.coerce.number().min(0).max(100),
    hasActiveBacklogs: z.boolean(),
    backlogCount: z.coerce.number().int().min(0).max(50).default(0),
  }),
  professionalInfo: z.object({
    preferredRole: z.string().trim().min(2).max(120),
    skills: z.array(z.string().trim().min(1).max(60)).min(1, 'Please add at least one skill'),
    previousInternshipExperience: z.string().trim().max(1500).optional().or(z.literal('')),
    previousWorkExperience: z.string().trim().max(1500).optional().or(z.literal('')),
    projectsCompleted: z.string().trim().min(5, 'Please describe projects completed or coursework').max(2500),
    githubUrl: optionalUrl,
    linkedinUrl: optionalUrl,
    portfolioUrl: optionalUrl,
    reasonForJoining: z.string().trim().min(10, 'Please share your reason for joining Jalify').max(2000),
    availabilityDate: z.string().trim().min(4, 'Expected joining / availability date is required'),
  }),
  consent: z.object({
    accurateInfo: z.literal(true, { errorMap: () => ({ message: 'Must confirm accuracy of information' }) }),
    unpaidAcknowledged: z.literal(true, { errorMap: () => ({ message: 'Must acknowledge unpaid internship terms' }) }),
    durationAcknowledged: z.literal(true, { errorMap: () => ({ message: 'Must acknowledge 3-month duration' }) }),
    noJobGuaranteeAcknowledged: z.literal(true, { errorMap: () => ({ message: 'Must acknowledge non-guaranteed full-time conversion' }) }),
    termsAccepted: z.literal(true, { errorMap: () => ({ message: 'Must accept Terms and Privacy Policy' }) }),
    feePolicyAccepted: z.literal(true, { errorMap: () => ({ message: 'Must acknowledge assessment fee & refund policy' }) }),
  }),
  feeWaiverRequest: z
    .object({
      requested: z.boolean().default(false),
      reason: z.string().trim().max(1000).optional().or(z.literal('')),
    })
    .optional(),
});

export const candidateProfileUpdateSchema = z.object({
  personalInfo: applicationSubmissionSchema.shape.personalInfo.partial().optional(),
  educationalInfo: applicationSubmissionSchema.shape.educationalInfo.partial().optional(),
  professionalInfo: applicationSubmissionSchema.shape.professionalInfo.partial().optional(),
});
