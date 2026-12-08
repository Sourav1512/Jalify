import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  MapPin,
  FileText,
  ChevronDown,
  Mail,
  Phone,
  Shield,
  BookOpen,
  Layers,
  Award,
} from 'lucide-react';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { Input, Textarea } from '../components/ui/Input';
import { Alert } from '../components/ui/Alert';
import { usePublicConfig } from '../context/PublicConfigContext';
import api, { getApiErrorMessage } from '../services/api';

const HOW_IT_WORKS_STEPS = [
  { step: '01', title: 'Explore internship opportunities', desc: 'Review role responsibilities, required skills, and transparent internship terms.' },
  { step: '02', title: 'Register your account', desc: 'Create your candidate account and verify your email address.' },
  { step: '03', title: 'Complete your application', desc: 'Submit personal, educational, and project details along with your PDF resume.' },
  { step: '04', title: 'Assessment fee or waiver', desc: 'Pay the ₹29 aptitude assessment fee via Razorpay or request an accessible fee waiver.' },
  { step: '05', title: 'Complete the aptitude assessment', desc: 'Attempt 40 randomized MCQs in 60 minutes across four structured aptitude sections.' },
  { step: '06', title: 'Application review and shortlisting', desc: 'The Jalify team evaluates your profile, projects, and aptitude performance.' },
  { step: '07', title: 'Interview, if applicable', desc: 'Shortlisted applicants are invited for a focused remote discussion.' },
  { step: '08', title: 'Final selection and onboarding', desc: 'Selected interns receive remote onboarding guidelines and project goals.' },
];

const FAQS = [
  {
    q: 'What is the internship duration and work mode?',
    a: 'All Jalify internships run for 3 months in a fully remote work mode with structured milestones and mentor reviews.',
  },
  {
    q: 'Is this a paid or unpaid internship?',
    a: 'This is an unpaid internship focused on practical skill development and real-world project experience. We disclose this transparently before you apply.',
  },
  {
    q: 'Who is eligible to apply?',
    a: 'Students and recent graduates from BCA, BTech, BBA, and BSc streams (as configured for the active drive) are eligible to apply.',
  },
  {
    q: 'What is the ₹29 aptitude assessment fee for?',
    a: 'The ₹29 fee covers aptitude assessment administration and platform verification. It is not a job guarantee, placement fee, or employment charge. Candidates who need financial accommodation can request a fee waiver directly inside the application form.',
  },
  {
    q: 'How is payment confirmed?',
    a: 'Payments are processed via Razorpay and verified cryptographically on our server along with webhook confirmation before unlocking your assessment.',
  },
  {
    q: 'What is the format of the online aptitude assessment?',
    a: 'The test consists of 40 multiple-choice questions (10 each from Quantitative Aptitude, Logical Reasoning, Verbal Ability, and Analytical Reasoning) to be completed in 60 minutes. Each correct answer carries 1 mark with zero negative marking.',
  },
  {
    q: 'When do I see my results and shortlisting status?',
    a: 'Your score breakdown is displayed immediately upon submission and remains accessible in your Candidate Dashboard. Shortlisting decisions are updated after our team reviews your overall application.',
  },
  {
    q: 'Does completing the internship guarantee a full-time job?',
    a: 'No. Completing the assessment or internship does not guarantee employment. A successful internship may lead to consideration for a full-time opportunity based on individual performance and company requirements.',
  },
];

export function LandingPage() {
  const { branding, terms, activeDrive, internships } = usePublicConfig();
  const [openFaq, setOpenFaq] = useState(0);
  const [contactForm, setContactForm] = useState({ name: '', email: '', subject: '', message: '' });
  const [contactState, setContactState] = useState({ loading: false, success: '', error: '' });

  const assessmentConfig = activeDrive?.assessmentConfig || {
    totalQuestions: 40,
    durationMinutes: 60,
    marksPerQuestion: 1,
    negativeMarking: 0,
    sectionDistribution: {
      'Quantitative Aptitude': 10,
      'Logical Reasoning': 10,
      'Verbal Ability': 10,
      'Analytical Reasoning': 10,
    },
  };

  const qualifications = activeDrive?.eligibleQualifications || ['BCA', 'BTech', 'BBA', 'BSc'];
  const feeINR = activeDrive?.assessmentFeeINR ?? 29;

  const handleContactSubmit = async (e) => {
    e.preventDefault();
    setContactState({ loading: true, success: '', error: '' });
    try {
      const res = await api.post('/public/contact', contactForm);
      setContactState({
        loading: false,
        success: res.data?.message || 'Message sent successfully.',
        error: '',
      });
      setContactForm({ name: '', email: '', subject: '', message: '' });
    } catch (err) {
      setContactState({
        loading: false,
        success: '',
        error: getApiErrorMessage(err),
      });
    }
  };

  return (
    <div id="home">
      {/* Hero Section */}
      <section className="border-b border-[#E7EAF0] bg-white">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-16 lg:py-22 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-7 space-y-6">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#C9DBFA] bg-[#EAF1FC] px-3 py-1 text-xs font-medium text-[#315EAA]">
              <span>{branding.companyName}</span>
              <span aria-hidden="true">&middot;</span>
              <span>{branding.tagline}</span>
              {activeDrive?.status === 'active' && (
                <>
                  <span aria-hidden="true">&middot;</span>
                  <span>Applications Open</span>
                </>
              )}
            </div>

            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-[#171A21] leading-[1.15]">
              Start Your Career with Real-World Experience.
            </h1>

            <p className="text-base sm:text-lg text-[#687385] max-w-2xl leading-relaxed">
              Build practical skills, work on meaningful projects, and take your first step towards a
              successful technology career with {branding.companyName}.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <a href="#programs">
                <Button variant="secondary" size="lg">
                  Explore Internships
                </Button>
              </a>
              <Link to="/apply">
                <Button size="lg">
                  Apply Now
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
            </div>

            <div className="pt-4 grid grid-cols-2 sm:grid-cols-4 gap-4 border-t border-[#E7EAF0]">
              <div>
                <div className="text-xs font-medium text-[#687385]">Duration</div>
                <div className="mt-0.5 text-sm font-semibold text-[#171A21]">{terms.duration}</div>
              </div>
              <div>
                <div className="text-xs font-medium text-[#687385]">Work Mode</div>
                <div className="mt-0.5 text-sm font-semibold text-[#171A21]">{terms.workMode}</div>
              </div>
              <div>
                <div className="text-xs font-medium text-[#687385]">Compensation</div>
                <div className="mt-0.5 text-sm font-semibold text-[#171A21]">Unpaid</div>
              </div>
              <div>
                <div className="text-xs font-medium text-[#687385]">Assessment Fee</div>
                <div className="mt-0.5 text-sm font-semibold text-[#171A21]">₹{feeINR} (Waiver option)</div>
              </div>
            </div>
          </div>

          {/* Crisp structured program summary visual (no stock imagery, no heavy gradients) */}
          <div className="lg:col-span-5">
            <div className="jalify-surface p-6 space-y-5">
              <div className="flex items-center justify-between border-b border-[#E7EAF0] pb-4">
                <div>
                  <div className="text-xs font-semibold uppercase tracking-wider text-[#687385]">
                    Active Cohort Overview
                  </div>
                  <div className="mt-1 text-base font-semibold text-[#171A21]">
                    {activeDrive?.name || 'Jalify Internship Recruitment Drive'}
                  </div>
                </div>
                <Badge tone="success">Open</Badge>
              </div>

              <div className="space-y-3">
                <div className="flex items-start gap-3 bg-white p-3.5 rounded-lg border border-[#E7EAF0]">
                  <Layers className="h-4 w-4 text-[#315EAA] mt-0.5 shrink-0" />
                  <div>
                    <div className="text-sm font-medium text-[#171A21]">Three Specialized Tracks</div>
                    <div className="text-xs text-[#687385]">
                      Web Development, App Development, and Digital Marketing
                    </div>
                  </div>
                </div>

                <div className="flex items-start gap-3 bg-white p-3.5 rounded-lg border border-[#E7EAF0]">
                  <BookOpen className="h-4 w-4 text-[#315EAA] mt-0.5 shrink-0" />
                  <div>
                    <div className="text-sm font-medium text-[#171A21]">
                      Standardized {assessmentConfig.totalQuestions}-Question Aptitude Test
                    </div>
                    <div className="text-xs text-[#687385]">
                      {assessmentConfig.durationMinutes} minutes &middot; Randomized questions &amp; options &middot; No negative marking
                    </div>
                  </div>
                </div>

                <div className="flex items-start gap-3 bg-white p-3.5 rounded-lg border border-[#E7EAF0]">
                  <Shield className="h-4 w-4 text-[#16845B] mt-0.5 shrink-0" />
                  <div>
                    <div className="text-sm font-medium text-[#171A21]">Transparent Program Terms</div>
                    <div className="text-xs text-[#687385]">
                      3 months, remote, unpaid internship. Full-time conversion is performance-based and not guaranteed.
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* About Jalify */}
      <section id="about" className="py-16 border-b border-[#E7EAF0] bg-[#F7F8FA]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-12 gap-10">
          <div className="lg:col-span-5 space-y-3">
            <div className="text-xs font-semibold uppercase tracking-wider text-[#315EAA]">
              About {branding.companyName}
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#171A21]">
              Practical industry exposure built around real project delivery.
            </h2>
          </div>
          <div className="lg:col-span-7 space-y-4 text-sm sm:text-base text-[#687385] leading-relaxed">
            <p>
              {branding.companyName} is a technology-focused company delivering digital services while
              creating structured learning opportunities for students entering software engineering
              and digital growth disciplines.
            </p>
            <p>
              Our 3-month remote internship program pairs structured problem-solving with practical
              deliverables, code and workflow reviews, and clear feedback. Every applicant goes
              through a fair, transparent selection pipeline combining their portfolio, educational
              background, and an online aptitude assessment.
            </p>
            <div className="pt-2 grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="bg-white border border-[#E7EAF0] rounded-lg p-4">
                <div className="text-sm font-semibold text-[#171A21]">Learn</div>
                <p className="mt-1 text-xs text-[#687385]">
                  Apply core engineering and marketing concepts in structured weekly sprints.
                </p>
              </div>
              <div className="bg-white border border-[#E7EAF0] rounded-lg p-4">
                <div className="text-sm font-semibold text-[#171A21]">Build</div>
                <p className="mt-1 text-xs text-[#687385]">
                  Ship features, campaigns, and documented deliverables with mentor feedback.
                </p>
              </div>
              <div className="bg-white border border-[#E7EAF0] rounded-lg p-4">
                <div className="text-sm font-semibold text-[#171A21]">Grow</div>
                <p className="mt-1 text-xs text-[#687385]">
                  Strengthen your portfolio and readiness for future technical roles.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Internship Programs */}
      <section id="programs" className="py-16 border-b border-[#E7EAF0] bg-white">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-10">
          <div className="max-w-2xl space-y-2">
            <div className="text-xs font-semibold uppercase tracking-wider text-[#315EAA]">
              Internship Programs
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#171A21]">
              Open 3-Month Remote Internship Roles
            </h2>
            <p className="text-sm sm:text-base text-[#687385]">
              Review each track’s responsibilities, skills, and terms before submitting your
              application. All tracks below are unpaid 3-month remote internships.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {internships.map((role) => (
              <div
                key={role._id || role.slug}
                className="jalify-card p-6 flex flex-col justify-between gap-6"
              >
                <div className="space-y-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-xs font-medium text-[#315EAA]">{role.department}</div>
                      <h3 className="mt-1 text-lg font-semibold text-[#171A21]">{role.title}</h3>
                    </div>
                    <Badge tone="neutral">{role.workMode}</Badge>
                  </div>

                  <p className="text-sm text-[#687385] leading-relaxed">{role.description}</p>

                  <div className="grid grid-cols-2 gap-2 py-3 border-y border-[#E7EAF0] text-xs">
                    <div className="flex items-center gap-1.5 text-[#171A21]">
                      <Clock className="h-3.5 w-3.5 text-[#687385]" />
                      <span>{role.duration}</span>
                    </div>
                    <div className="flex items-center gap-1.5 text-[#171A21]">
                      <MapPin className="h-3.5 w-3.5 text-[#687385]" />
                      <span>{role.workMode}</span>
                    </div>
                    <div className="col-span-2 flex items-center gap-1.5 font-medium text-[#B45309]">
                      <FileText className="h-3.5 w-3.5" />
                      <span>Stipend: {role.stipendDisclosure}</span>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <div className="text-xs font-semibold uppercase tracking-wider text-[#171A21]">
                      Responsibilities
                    </div>
                    <ul className="space-y-1.5 text-xs text-[#687385]">
                      {(role.responsibilities || []).map((item, idx) => (
                        <li key={idx} className="flex items-start gap-2">
                          <CheckCircle2 className="h-3.5 w-3.5 text-[#16845B] mt-0.5 shrink-0" />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="space-y-2">
                    <div className="text-xs font-semibold uppercase tracking-wider text-[#171A21]">
                      Required Skills &amp; Eligibility
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {(role.requiredSkills || []).map((skill) => (
                        <span
                          key={skill}
                          className="px-2 py-0.5 text-xs rounded-md bg-[#F7F8FA] border border-[#E7EAF0] text-[#171A21]"
                        >
                          {skill}
                        </span>
                      ))}
                    </div>
                    <p className="text-xs text-[#687385]">
                      Eligible: {(role.eligibility || qualifications).join(', ')}
                    </p>
                  </div>
                </div>

                <Link to={`/apply?role=${role._id || ''}`} className="block">
                  <Button className="w-full">
                    Apply for {role.title}
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                </Link>
              </div>
            ))}
          </div>

          <Alert variant="info" title="Transparency Notice — Internship Terms & Assessment Fee">
            <p className="text-xs sm:text-sm leading-relaxed">
              {terms.fullTimeDisclaimer} {terms.feeDisclosure}
            </p>
          </Alert>
        </div>
      </section>

      {/* How It Works */}
      <section id="how-it-works" className="py-16 border-b border-[#E7EAF0] bg-[#F7F8FA]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-10">
          <div className="max-w-2xl space-y-2">
            <div className="text-xs font-semibold uppercase tracking-wider text-[#315EAA]">
              How It Works
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#171A21]">
              A Structured 8-Step Selection Process
            </h2>
            <p className="text-sm sm:text-base text-[#687385]">
              Every candidate follows the same verifiable workflow from application to final decision.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {HOW_IT_WORKS_STEPS.map((item) => (
              <div key={item.step} className="bg-white border border-[#E7EAF0] rounded-lg p-5 space-y-2">
                <div className="text-xs font-bold text-[#315EAA]">STEP {item.step}</div>
                <h3 className="text-sm font-semibold text-[#171A21]">{item.title}</h3>
                <p className="text-xs text-[#687385] leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Eligibility & Assessment Format */}
      <section className="py-16 border-b border-[#E7EAF0] bg-white">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-2 gap-8">
          <div className="jalify-card p-6 space-y-4">
            <div className="flex items-center gap-2 text-[#315EAA]">
              <Award className="h-5 w-5" />
              <h3 className="text-lg font-semibold text-[#171A21]">Eligibility &amp; Program Details</h3>
            </div>
            <dl className="divide-y divide-[#E7EAF0] text-sm">
              <div className="py-3 flex justify-between gap-4">
                <dt className="text-[#687385]">Eligible Qualifications</dt>
                <dd className="font-medium text-[#171A21] text-right">{qualifications.join(', ')}</dd>
              </div>
              <div className="py-3 flex justify-between gap-4">
                <dt className="text-[#687385]">Internship Duration</dt>
                <dd className="font-medium text-[#171A21]">{terms.duration}</dd>
              </div>
              <div className="py-3 flex justify-between gap-4">
                <dt className="text-[#687385]">Work Mode</dt>
                <dd className="font-medium text-[#171A21]">{terms.workMode}</dd>
              </div>
              <div className="py-3 flex justify-between gap-4">
                <dt className="text-[#687385]">Stipend</dt>
                <dd className="font-medium text-[#171A21]">{terms.stipendDisclosure}</dd>
              </div>
              <div className="py-3 flex justify-between gap-4">
                <dt className="text-[#687385]">Assessment Fee</dt>
                <dd className="font-medium text-[#171A21]">
                  ₹{feeINR} {activeDrive?.freeWaiverEnabled ? '(Free waiver request available)' : ''}
                </dd>
              </div>
            </dl>
          </div>

          <div className="jalify-card p-6 space-y-4">
            <div className="flex items-center gap-2 text-[#315EAA]">
              <BookOpen className="h-5 w-5" />
              <h3 className="text-lg font-semibold text-[#171A21]">Online Aptitude Assessment Structure</h3>
            </div>
            <p className="text-sm text-[#687385]">
              {assessmentConfig.totalQuestions} MCQs &middot; {assessmentConfig.durationMinutes} minutes &middot;{' '}
              {assessmentConfig.totalQuestions * (assessmentConfig.marksPerQuestion || 1)} total marks &middot; No negative marking
            </p>
            <div className="overflow-hidden border border-[#E7EAF0] rounded-lg">
              <table className="w-full text-sm">
                <thead className="bg-[#F7F8FA] text-left text-xs uppercase text-[#687385]">
                  <tr>
                    <th className="px-4 py-2.5 font-semibold">Section</th>
                    <th className="px-4 py-2.5 font-semibold text-right">Questions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E7EAF0]">
                  {Object.entries(assessmentConfig.sectionDistribution || {}).map(([section, count]) => (
                    <tr key={section}>
                      <td className="px-4 py-2.5 text-[#171A21]">{section}</td>
                      <td className="px-4 py-2.5 text-right font-medium text-[#171A21]">{count}</td>
                    </tr>
                  ))}
                  <tr className="bg-[#F7F8FA] font-semibold">
                    <td className="px-4 py-2.5 text-[#171A21]">Total</td>
                    <td className="px-4 py-2.5 text-right text-[#171A21]">{assessmentConfig.totalQuestions}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </section>

      {/* FAQs */}
      <section id="faqs" className="py-16 border-b border-[#E7EAF0] bg-[#F7F8FA]">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 space-y-8">
          <div className="text-center space-y-2">
            <div className="text-xs font-semibold uppercase tracking-wider text-[#315EAA]">FAQs</div>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#171A21]">
              Frequently Asked Questions
            </h2>
          </div>

          <div className="space-y-3">
            {FAQS.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div key={item.q} className="bg-white border border-[#E7EAF0] rounded-lg overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setOpenFaq(isOpen ? -1 : idx)}
                    className="w-full px-5 py-4 flex items-center justify-between gap-4 text-left font-medium text-sm sm:text-base text-[#171A21] hover:bg-[#F7F8FA]"
                  >
                    <span>{item.q}</span>
                    <ChevronDown
                      className={`h-4 w-4 text-[#687385] shrink-0 transition-transform ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <div className="px-5 pb-4 text-sm text-[#687385] leading-relaxed border-t border-[#E7EAF0] pt-3">
                      {item.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Contact Section */}
      <section id="contact" className="py-16 bg-white">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-12 gap-10">
          <div className="lg:col-span-5 space-y-5">
            <div className="space-y-2">
              <div className="text-xs font-semibold uppercase tracking-wider text-[#315EAA]">
                Contact &amp; Support
              </div>
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#171A21]">
                Have questions before applying?
              </h2>
              <p className="text-sm text-[#687385]">
                Reach out to our recruitment support team for assistance with applications, payment
                confirmations, fee waivers, or technical issues.
              </p>
            </div>

            <div className="space-y-3 text-sm">
              <div className="flex items-center gap-3">
                <Mail className="h-4 w-4 text-[#315EAA]" />
                <a href={`mailto:${branding.supportEmail}`} className="text-[#171A21] hover:underline">
                  {branding.supportEmail}
                </a>
              </div>
              <div className="flex items-center gap-3">
                <Phone className="h-4 w-4 text-[#315EAA]" />
                <span className="text-[#171A21]">{branding.supportPhone}</span>
              </div>
              <p className="text-xs text-[#687385]">{branding.supportHours}</p>
            </div>
          </div>

          <div className="lg:col-span-7">
            <form onSubmit={handleContactSubmit} className="jalify-card p-6 space-y-4">
              {contactState.success && <Alert variant="success">{contactState.success}</Alert>}
              {contactState.error && <Alert variant="error">{contactState.error}</Alert>}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input
                  label="Full Name"
                  required
                  value={contactForm.name}
                  onChange={(e) => setContactForm((f) => ({ ...f, name: e.target.value }))}
                  placeholder="Your name"
                />
                <Input
                  label="Email Address"
                  type="email"
                  required
                  value={contactForm.email}
                  onChange={(e) => setContactForm((f) => ({ ...f, email: e.target.value }))}
                  placeholder="you@example.com"
                />
              </div>

              <Input
                label="Subject"
                required
                value={contactForm.subject}
                onChange={(e) => setContactForm((f) => ({ ...f, subject: e.target.value }))}
                placeholder="Application, assessment fee, or technical support"
              />

              <Textarea
                label="Message"
                required
                rows={4}
                value={contactForm.message}
                onChange={(e) => setContactForm((f) => ({ ...f, message: e.target.value }))}
                placeholder="Write your question clearly..."
              />

              <Button type="submit" loading={contactState.loading}>
                Send Message
              </Button>
            </form>
          </div>
        </div>
      </section>
    </div>
  );
}

export default LandingPage;
