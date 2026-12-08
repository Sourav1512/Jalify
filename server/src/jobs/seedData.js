import Internship from '../models/Internship.js';
import RecruitmentDrive from '../models/RecruitmentDrive.js';
import Question from '../models/Question.js';
import {
  ASSESSMENT_FEE_INR,
  DEFAULT_ASSESSMENT_CONFIG,
  DEFAULT_ELIGIBLE_QUALIFICATIONS,
  DEFAULT_INTERNSHIP_TERMS,
} from '../../../shared/constants.js';

export const DEFAULT_INTERNSHIPS = [
  {
    slug: 'web-development-intern',
    title: 'Web Development Intern',
    department: 'Engineering',
    description:
      'Build responsive, accessible web interfaces and backend APIs alongside Jalify engineers using modern JavaScript, React, Node.js, and MongoDB.',
    responsibilities: [
      'Implement responsive UI components and client-side state workflows in React.',
      'Develop and test RESTful API endpoints using Node.js, Express, and MongoDB.',
      'Write clean, maintainable code and participate in structured code reviews.',
      'Debug cross-browser layout issues and improve application performance.',
    ],
    requiredSkills: ['HTML5', 'CSS3', 'JavaScript (ES6+)', 'React', 'Node.js', 'Git'],
    eligibility: [...DEFAULT_ELIGIBLE_QUALIFICATIONS],
    duration: DEFAULT_INTERNSHIP_TERMS.duration,
    workMode: DEFAULT_INTERNSHIP_TERMS.workMode,
    stipendDisclosure: DEFAULT_INTERNSHIP_TERMS.stipendDisclosure,
    isStipendPaid: false,
    requiresGithub: true,
    isActive: true,
    displayOrder: 1,
  },
  {
    slug: 'app-development-intern',
    title: 'App Development Intern',
    department: 'Mobile Engineering',
    description:
      'Design and build cross-platform mobile experiences, integrate REST APIs, and learn mobile performance optimization and release workflows.',
    responsibilities: [
      'Build reusable mobile screens and navigation flows with React Native or Flutter.',
      'Connect mobile views to backend services with proper loading and error states.',
      'Test builds across Android/iOS viewports and resolve state management issues.',
      'Document component behavior and collaborate with design and backend peers.',
    ],
    requiredSkills: ['React Native or Flutter', 'JavaScript / Dart', 'REST APIs', 'Git', 'Mobile UI'],
    eligibility: [...DEFAULT_ELIGIBLE_QUALIFICATIONS],
    duration: DEFAULT_INTERNSHIP_TERMS.duration,
    workMode: DEFAULT_INTERNSHIP_TERMS.workMode,
    stipendDisclosure: DEFAULT_INTERNSHIP_TERMS.stipendDisclosure,
    isStipendPaid: false,
    requiresGithub: true,
    isActive: true,
    displayOrder: 2,
  },
  {
    slug: 'digital-marketing-intern',
    title: 'Digital Marketing Intern',
    department: 'Growth & Content',
    description:
      'Support digital campaigns, search optimization, content strategy, and campaign analytics to build measurable growth skills on real projects.',
    responsibilities: [
      'Draft structured copy for landing pages, newsletters, and social channels.',
      'Conduct keyword research and basic on-page SEO audits.',
      'Track campaign performance metrics and prepare concise weekly summaries.',
      'Collaborate with product and design contributors on audience messaging.',
    ],
    requiredSkills: ['Content Writing', 'SEO Fundamentals', 'Social Media Strategy', 'Analytics Basics'],
    eligibility: [...DEFAULT_ELIGIBLE_QUALIFICATIONS],
    duration: DEFAULT_INTERNSHIP_TERMS.duration,
    workMode: DEFAULT_INTERNSHIP_TERMS.workMode,
    stipendDisclosure: DEFAULT_INTERNSHIP_TERMS.stipendDisclosure,
    isStipendPaid: false,
    requiresGithub: false,
    isActive: true,
    displayOrder: 3,
  },
];

// 60 carefully verified MCQs (15 per section)
export const SEED_QUESTIONS = [
  // Quantitative Aptitude (15)
  {
    category: 'Quantitative Aptitude',
    difficulty: 'easy',
    questionText: 'A train 150 m long passes a pole in 15 seconds. What is the speed of the train in km/h?',
    options: ['36 km/h', '40 km/h', '45 km/h', '32 km/h'],
    correctOptionIndex: 0,
  },
  {
    category: 'Quantitative Aptitude',
    difficulty: 'easy',
    questionText: 'If 20% of a number is 48, what is 35% of that same number?',
    options: ['72', '84', '96', '64'],
    correctOptionIndex: 1,
  },
  {
    category: 'Quantitative Aptitude',
    difficulty: 'medium',
    questionText: 'A shopkeeper buys an item for ₹800 and sells it at a 15% profit. What is the selling price?',
    options: ['₹880', '₹900', '₹920', '₹940'],
    correctOptionIndex: 2,
  },
  {
    category: 'Quantitative Aptitude',
    difficulty: 'medium',
    questionText: 'Pipe A can fill a tank in 12 hours and Pipe B can fill it in 18 hours. Working together, in how many hours will they fill the tank?',
    options: ['6.5 hours', '7.2 hours', '7.5 hours', '8.0 hours'],
    correctOptionIndex: 1,
  },
  {
    category: 'Quantitative Aptitude',
    difficulty: 'easy',
    questionText: 'The average of five consecutive integers starting from 11 is:',
    options: ['12', '13', '14', '15'],
    correctOptionIndex: 1,
  },
  {
    category: 'Quantitative Aptitude',
    difficulty: 'medium',
    questionText: 'What is the simple interest on ₹5,000 at 8% per annum for 3 years?',
    options: ['₹1,000', '₹1,100', '₹1,200', '₹1,400'],
    correctOptionIndex: 2,
  },
  {
    category: 'Quantitative Aptitude',
    difficulty: 'medium',
    questionText: 'If the ratio of A to B is 3:4 and B to C is 2:5, what is the ratio A:B:C?',
    options: ['3:4:10', '6:8:15', '3:8:20', '6:4:10'],
    correctOptionIndex: 0,
  },
  {
    category: 'Quantitative Aptitude',
    difficulty: 'hard',
    questionText: 'A sum doubles itself in 8 years at simple interest. What is the annual rate of interest?',
    options: ['10%', '12%', '12.5%', '15%'],
    correctOptionIndex: 2,
  },
  {
    category: 'Quantitative Aptitude',
    difficulty: 'easy',
    questionText: 'If x + y = 18 and x - y = 4, what is the value of x × y?',
    options: ['66', '72', '77', '80'],
    correctOptionIndex: 2,
  },
  {
    category: 'Quantitative Aptitude',
    difficulty: 'medium',
    questionText: 'A car covers 240 km in 4 hours. By how much must its speed increase to cover the same distance in 3 hours?',
    options: ['15 km/h', '20 km/h', '25 km/h', '30 km/h'],
    correctOptionIndex: 1,
  },
  {
    category: 'Quantitative Aptitude',
    difficulty: 'medium',
    questionText: 'What is the compound interest on ₹10,000 at 10% per annum for 2 years, compounded annually?',
    options: ['₹2,000', '₹2,100', '₹2,200', '₹2,050'],
    correctOptionIndex: 1,
  },
  {
    category: 'Quantitative Aptitude',
    difficulty: 'easy',
    questionText: 'What is the least common multiple (LCM) of 12, 18, and 24?',
    options: ['36', '48', '72', '96'],
    correctOptionIndex: 2,
  },
  {
    category: 'Quantitative Aptitude',
    difficulty: 'hard',
    questionText: 'A rectangular garden has length 25 m and perimeter 80 m. What is its area?',
    options: ['325 sq m', '350 sq m', '375 sq m', '400 sq m'],
    correctOptionIndex: 2,
  },
  {
    category: 'Quantitative Aptitude',
    difficulty: 'medium',
    questionText: 'A mixture of 40 litres contains milk and water in the ratio 3:1. How many litres of water are in the mixture?',
    options: ['8 litres', '10 litres', '12 litres', '15 litres'],
    correctOptionIndex: 1,
  },
  {
    category: 'Quantitative Aptitude',
    difficulty: 'easy',
    questionText: 'Two dice are rolled once. What is the probability of getting a sum equal to 12?',
    options: ['1/12', '1/18', '1/36', '1/6'],
    correctOptionIndex: 2,
  },

  // Logical Reasoning (15)
  {
    category: 'Logical Reasoning',
    difficulty: 'easy',
    questionText: 'Find the next number in the series: 2, 6, 12, 20, 30, ?',
    options: ['38', '40', '42', '44'],
    correctOptionIndex: 2,
  },
  {
    category: 'Logical Reasoning',
    difficulty: 'easy',
    questionText: 'If CODE is written as DPEF, how is TEAM written in that code?',
    options: ['UFBN', 'UFBH', 'TEBN', 'VFBN'],
    correctOptionIndex: 0,
  },
  {
    category: 'Logical Reasoning',
    difficulty: 'medium',
    questionText: 'Pointing to a photograph, Riya says, "He is the son of the only daughter of my grandfather." How is the man in the photograph related to Riya (assuming her mother has no sister)?',
    options: ['Uncle', 'Brother', 'Cousin', 'Father'],
    correctOptionIndex: 1,
  },
  {
    category: 'Logical Reasoning',
    difficulty: 'medium',
    questionText: 'Arun walks 5 km North, turns right and walks 3 km, then turns right and walks 5 km. How far is he from his starting point?',
    options: ['2 km', '3 km', '5 km', '8 km'],
    correctOptionIndex: 1,
  },
  {
    category: 'Logical Reasoning',
    difficulty: 'easy',
    questionText: 'Find the odd one out: Triangle, Square, Cube, Rectangle.',
    options: ['Triangle', 'Square', 'Cube', 'Rectangle'],
    correctOptionIndex: 2,
  },
  {
    category: 'Logical Reasoning',
    difficulty: 'medium',
    questionText: 'Statements: All laptops are devices. Some devices are portable. Which conclusion logically follows?',
    options: [
      'All portable things are laptops.',
      'Some laptops are definitely portable.',
      'All laptops are portable.',
      'None of the conclusions definitely follows.',
    ],
    correctOptionIndex: 3,
  },
  {
    category: 'Logical Reasoning',
    difficulty: 'easy',
    questionText: 'Complete the letter series: A, C, F, J, O, ?',
    options: ['T', 'U', 'V', 'S'],
    correctOptionIndex: 1,
  },
  {
    category: 'Logical Reasoning',
    difficulty: 'medium',
    questionText: 'If Monday falls on the 1st of a month, what day will the 23rd of the same month be?',
    options: ['Monday', 'Tuesday', 'Wednesday', 'Thursday'],
    correctOptionIndex: 1,
  },
  {
    category: 'Logical Reasoning',
    difficulty: 'hard',
    questionText: 'Five friends A, B, C, D, and E sit in a row facing North. C is at the exact center. A is to the immediate left of C, and B is at the right end. Who sits between C and B?',
    options: ['D or E', 'A', 'Only D', 'Cannot be determined without another clue — wait: either D or E'],
    correctOptionIndex: 0,
  },
  {
    category: 'Logical Reasoning',
    difficulty: 'medium',
    questionText: 'Book is to Library as Painting is to:',
    options: ['Brush', 'Gallery', 'Canvas', 'Artist'],
    correctOptionIndex: 1,
  },
  {
    category: 'Logical Reasoning',
    difficulty: 'easy',
    questionText: 'Find the missing number: 3, 9, 27, 81, ?',
    options: ['162', '216', '243', '324'],
    correctOptionIndex: 2,
  },
  {
    category: 'Logical Reasoning',
    difficulty: 'medium',
    questionText: 'In a class of 40 students, Priya ranks 12th from the top. What is her rank from the bottom?',
    options: ['28th', '29th', '30th', '27th'],
    correctOptionIndex: 1,
  },
  {
    category: 'Logical Reasoning',
    difficulty: 'hard',
    questionText: 'If "+" means "×", "-" means "÷", "×" means "-", and "÷" means "+", what is 12 ÷ 6 + 3 - 2?',
    options: ['18', '21', '15', '24'],
    correctOptionIndex: 1,
  },
  {
    category: 'Logical Reasoning',
    difficulty: 'easy',
    questionText: 'Which number does NOT belong in the sequence: 4, 9, 16, 24, 36, 49?',
    options: ['9', '16', '24', '36'],
    correctOptionIndex: 2,
  },
  {
    category: 'Logical Reasoning',
    difficulty: 'medium',
    questionText: 'A clock shows 3:00 PM. What is the angle between the hour hand and the minute hand?',
    options: ['60 degrees', '75 degrees', '90 degrees', '120 degrees'],
    correctOptionIndex: 2,
  },

  // Verbal Ability (15)
  {
    category: 'Verbal Ability',
    difficulty: 'easy',
    questionText: 'Choose the word closest in meaning to "CONCISE":',
    options: ['Verbose', 'Brief', 'Confusing', 'Elaborate'],
    correctOptionIndex: 1,
  },
  {
    category: 'Verbal Ability',
    difficulty: 'easy',
    questionText: 'Choose the antonym of "TRANSPARENT":',
    options: ['Clear', 'Lucid', 'Opaque', 'Visible'],
    correctOptionIndex: 2,
  },
  {
    category: 'Verbal Ability',
    difficulty: 'medium',
    questionText: 'Select the grammatically correct sentence:',
    options: [
      'Each of the applicants have submitted their resume.',
      'Each of the applicants has submitted their resume.',
      'Each of the applicant has submitted their resume.',
      'Each of the applicants were submitting their resume.',
    ],
    correctOptionIndex: 1,
  },
  {
    category: 'Verbal Ability',
    difficulty: 'easy',
    questionText: 'Fill in the blank: The engineering team arrived _____ a practical solution after reviewing the logs.',
    options: ['at', 'on', 'in', 'over'],
    correctOptionIndex: 0,
  },
  {
    category: 'Verbal Ability',
    difficulty: 'medium',
    questionText: 'Choose the correctly spelled word:',
    options: ['Accomodation', 'Acommodation', 'Accommodation', 'Acomodation'],
    correctOptionIndex: 2,
  },
  {
    category: 'Verbal Ability',
    difficulty: 'medium',
    questionText: 'What does the idiom "to hit the nail on the head" mean?',
    options: [
      'To make a careless error',
      'To describe a situation accurately',
      'To postpone an urgent task',
      'To argue unnecessarily',
    ],
    correctOptionIndex: 1,
  },
  {
    category: 'Verbal Ability',
    difficulty: 'easy',
    questionText: 'Choose the word closest in meaning to "PRAGMATIC":',
    options: ['Impractical', 'Practical', 'Theatrical', 'Rigid'],
    correctOptionIndex: 1,
  },
  {
    category: 'Verbal Ability',
    difficulty: 'medium',
    questionText: 'Identify the error in the sentence: "Neither the manager nor the interns was informed about the schedule change."',
    options: [
      '"Neither" should be "Either"',
      '"nor" should be "or"',
      '"was" should be "were"',
      'No error',
    ],
    correctOptionIndex: 2,
  },
  {
    category: 'Verbal Ability',
    difficulty: 'hard',
    questionText: 'Choose the antonym of "MITIGATE":',
    options: ['Alleviate', 'Aggravate', 'Reduce', 'Moderate'],
    correctOptionIndex: 1,
  },
  {
    category: 'Verbal Ability',
    difficulty: 'easy',
    questionText: 'Fill in the blank: Clear documentation helps new contributors _____ into the project smoothly.',
    options: ['onboard', 'onboards', 'onboarding', 'onboarded'],
    correctOptionIndex: 0,
  },
  {
    category: 'Verbal Ability',
    difficulty: 'medium',
    questionText: 'One who can speak two languages fluently is called:',
    options: ['Monolingual', 'Bilingual', 'Polyglot', 'Linguist'],
    correctOptionIndex: 1,
  },
  {
    category: 'Verbal Ability',
    difficulty: 'medium',
    questionText: 'Select the best passive voice transformation: "The mentor reviewed the pull request."',
    options: [
      'The pull request is reviewed by the mentor.',
      'The pull request was reviewed by the mentor.',
      'The pull request had reviewed by the mentor.',
      'The mentor was reviewed by the pull request.',
    ],
    correctOptionIndex: 1,
  },
  {
    category: 'Verbal Ability',
    difficulty: 'easy',
    questionText: 'Choose the synonym of "RELIABLE":',
    options: ['Erratic', 'Dependable', 'Fragile', 'Uncertain'],
    correctOptionIndex: 1,
  },
  {
    category: 'Verbal Ability',
    difficulty: 'hard',
    questionText: 'Fill in the blank: Although the initial prototype faced latency issues, the revised architecture proved remarkably _____.',
    options: ['resilient', 'redundant', 'reluctant', 'reclusive'],
    correctOptionIndex: 0,
  },
  {
    category: 'Verbal Ability',
    difficulty: 'medium',
    questionText: 'Choose the sentence with proper punctuation:',
    options: [
      'The internship covers three tracks; web development, app development, and digital marketing.',
      'The internship covers three tracks: web development, app development, and digital marketing.',
      'The internship covers three tracks, web development: app development, and digital marketing.',
      'The internship covers: three tracks web development, app development, and digital marketing.',
    ],
    correctOptionIndex: 1,
  },

  // Analytical Reasoning (15)
  {
    category: 'Analytical Reasoning',
    difficulty: 'medium',
    questionText: 'A software team resolved 120 tickets in Q1 and 150 tickets in Q2. What is the percentage increase from Q1 to Q2?',
    options: ['20%', '25%', '30%', '15%'],
    correctOptionIndex: 1,
  },
  {
    category: 'Analytical Reasoning',
    difficulty: 'easy',
    questionText: 'If all tasks in Sprint A depend on Task X, and Task X is delayed by 2 days, which statement must be true?',
    options: [
      'Sprint A finishes earlier than planned.',
      'All dependent tasks in Sprint A cannot start until Task X completes.',
      'Task X is optional for Sprint A.',
      'Only half of Sprint A is affected.',
    ],
    correctOptionIndex: 1,
  },
  {
    category: 'Analytical Reasoning',
    difficulty: 'medium',
    questionText: 'Out of 200 applicants, 140 completed the aptitude test and 35 were shortlisted. What percentage of test completers were shortlisted?',
    options: ['17.5%', '20%', '25%', '35%'],
    correctOptionIndex: 2,
  },
  {
    category: 'Analytical Reasoning',
    difficulty: 'medium',
    questionText: 'Server latency averages 120 ms with caching enabled and 480 ms without caching. By what factor does caching reduce latency?',
    options: ['2x', '3x', '4x', '5x'],
    correctOptionIndex: 2,
  },
  {
    category: 'Analytical Reasoning',
    difficulty: 'hard',
    questionText: 'Four modules P, Q, R, and S are deployed sequentially. P runs before Q. R runs after Q. S runs before P. Which module runs third?',
    options: ['P', 'Q', 'R', 'S'],
    correctOptionIndex: 1,
  },
  {
    category: 'Analytical Reasoning',
    difficulty: 'easy',
    questionText: 'A website receives 4,000 visits and 160 form submissions in a week. What is the conversion rate?',
    options: ['2%', '4%', '6%', '8%'],
    correctOptionIndex: 1,
  },
  {
    category: 'Analytical Reasoning',
    difficulty: 'medium',
    questionText: 'Three servers handle traffic in a 2:3:5 ratio. If total daily requests are 50,000, how many requests does the second server handle?',
    options: ['10,000', '15,000', '20,000', '25,000'],
    correctOptionIndex: 1,
  },
  {
    category: 'Analytical Reasoning',
    difficulty: 'hard',
    questionText: 'A test suite takes 12 minutes to run sequentially. If 4 independent test files take 3 minutes each and run in parallel across 4 workers, what is the new runtime?',
    options: ['3 minutes', '4 minutes', '6 minutes', '12 minutes'],
    correctOptionIndex: 0,
  },
  {
    category: 'Analytical Reasoning',
    difficulty: 'medium',
    questionText: 'In a survey of 100 students, 65 know JavaScript, 50 know Python, and 25 know both. How many know neither?',
    options: ['5', '10', '15', '20'],
    correctOptionIndex: 1,
  },
  {
    category: 'Analytical Reasoning',
    difficulty: 'easy',
    questionText: 'If an email campaign sends 2,500 emails and 50 bounce, what is the delivery rate?',
    options: ['95%', '97%', '98%', '99%'],
    correctOptionIndex: 2,
  },
  {
    category: 'Analytical Reasoning',
    difficulty: 'medium',
    questionText: 'A database query scans 1,000,000 rows without an index in 800 ms, and 500 rows with an index in 4 ms. How much faster is the indexed query?',
    options: ['100x faster', '150x faster', '200x faster', '250x faster'],
    correctOptionIndex: 2,
  },
  {
    category: 'Analytical Reasoning',
    difficulty: 'hard',
    questionText: 'Condition: A candidate qualifies for review if Score >= 24 AND Resume is uploaded. Candidate M scored 28 but did not upload a resume. Candidate N scored 25 and uploaded a resume. Who qualifies?',
    options: ['Only M', 'Only N', 'Both M and N', 'Neither M nor N'],
    correctOptionIndex: 1,
  },
  {
    category: 'Analytical Reasoning',
    difficulty: 'medium',
    questionText: 'Monthly active users grew from 8,000 in January to 10,000 in February, then dropped 10% in March. How many active users were there in March?',
    options: ['8,800', '9,000', '9,200', '9,500'],
    correctOptionIndex: 1,
  },
  {
    category: 'Analytical Reasoning',
    difficulty: 'easy',
    questionText: 'If 6 developers complete a sprint backlog in 10 days, how many days would 10 developers take at the same constant rate?',
    options: ['5 days', '6 days', '7 days', '8 days'],
    correctOptionIndex: 1,
  },
  {
    category: 'Analytical Reasoning',
    difficulty: 'medium',
    questionText: 'An API rate limiter allows 60 requests per 15 minutes. On average, how many requests per minute is that?',
    options: ['2 requests/min', '4 requests/min', '6 requests/min', '8 requests/min'],
    correctOptionIndex: 1,
  },
];

export async function ensureInitialSeedData() {
  let internships = await Internship.find().sort({ displayOrder: 1 });
  if (internships.length === 0) {
    internships = await Internship.insertMany(DEFAULT_INTERNSHIPS);
  }

  const existingDrive = await RecruitmentDrive.findOne({ status: 'active' });
  if (!existingDrive) {
    const startDate = new Date();
    const endDate = new Date(Date.now() + 90 * 24 * 60 * 60 * 1000);
    await RecruitmentDrive.create({
      name: 'Jalify Internship Cohort — Open Recruitment Drive',
      code: 'JLF-DRIVE-2026',
      startDate,
      endDate,
      availableRoles: internships.map((i) => i._id),
      eligibleQualifications: [...DEFAULT_ELIGIBLE_QUALIFICATIONS],
      assessmentFeeINR: ASSESSMENT_FEE_INR,
      freeWaiverEnabled: true,
      assessmentConfig: DEFAULT_ASSESSMENT_CONFIG,
      status: 'active',
    });
  }

  const questionCount = await Question.countDocuments();
  if (questionCount === 0) {
    await Question.insertMany(SEED_QUESTIONS);
  }
}
