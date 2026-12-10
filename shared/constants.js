export const APPLICATION_STATUSES = [
  'Draft',
  'Pending',
  'Submitted',
  'Payment Pending',
  'Assessment Pending',
  'Assessment Completed',
  'Under Review',
  'Shortlisted',
  'Interview',
  'Interview Scheduled',
  'Selected',
  'Rejected',
  'Withdrawn',
];

export const PAYMENT_STATUSES = ['unpaid', 'pending', 'paid', 'waived', 'failed', 'refunded'];

export const ASSESSMENT_STATUSES = ['locked', 'unlocked', 'in_progress', 'completed', 'expired'];

export const DEFAULT_ELIGIBLE_QUALIFICATIONS = ['BCA', 'BTech', 'BBA', 'BSc'];

export const ASSESSMENT_SECTIONS = [
  'Quantitative Aptitude',
  'Logical Reasoning',
  'Verbal Ability',
  'Analytical Reasoning',
];

export const DEFAULT_ASSESSMENT_CONFIG = {
  totalQuestions: 40,
  durationMinutes: 60,
  marksPerQuestion: 1,
  negativeMarking: 0,
  passingPercentage: 60,
  sectionDistribution: {
    'Quantitative Aptitude': 10,
    'Logical Reasoning': 10,
    'Verbal Ability': 10,
    'Analytical Reasoning': 10,
  },
};

export const ASSESSMENT_FEE_INR = 29;
export const ASSESSMENT_FEE_PAISE = 2900;

export const DEFAULT_INTERNSHIP_TERMS = {
  duration: '3 months',
  workMode: 'Remote',
  stipendDisclosure: 'Unpaid internship',
  isStipendPaid: false,
  fullTimeDisclaimer:
    'A successful internship may lead to consideration for a full-time opportunity based on individual performance and company requirements. Completion of the internship or assessment does not guarantee employment.',
  feeDisclosure:
    'The ₹29 fee covers aptitude assessment administration and platform processing. It is not a job guarantee, placement charge, or employment fee. Candidates facing financial hardship may apply for a fee-waived assessment alternative.',
};
