import { useParams, Link } from 'react-router-dom';
import { Alert } from '../components/ui/Alert';
import { Card } from '../components/ui/Card';
import { usePublicConfig } from '../context/PublicConfigContext';

const LEGAL_SECTIONS = {
  privacy: {
    title: 'Privacy Policy',
    updated: 'Policy Version 2026.1',
    sections: [
      {
        heading: '1. Information We Collect',
        body: 'Jalify collects personal, educational, and professional details submitted during registration and internship application, including your name, email address, phone number, academic records, uploaded resume (PDF), optional supporting documents, and assessment responses.',
      },
      {
        heading: '2. How We Use Candidate Data',
        body: 'Your information is used strictly to administer the internship application workflow, verify assessment fee payments or waivers, deliver the online aptitude test, evaluate candidate suitability, and send recruitment status communications.',
      },
      {
        heading: '3. Document Protection & Access Controls',
        body: 'Uploaded resumes and certificates are stored privately and are never published on public URLs. Only the authenticated candidate and authorized Jalify recruitment administrators can access these documents through authenticated endpoints.',
      },
      {
        heading: '4. Payment Data Handling',
        body: 'Online payments are handled via Razorpay. Jalify never collects, processes, or stores card numbers, CVV codes, UPI PINs, or net-banking credentials.',
      },
      {
        heading: '5. Data Retention & Deletion Requests',
        body: 'Candidates may withdraw active applications from their dashboard or request account data deletion by contacting our support email.',
      },
    ],
  },
  terms: {
    title: 'Terms and Conditions',
    updated: 'Policy Version 2026.1',
    sections: [
      {
        heading: '1. Internship Program Nature',
        body: 'All listed Jalify internships are 3-month, remote, unpaid learning and project-building opportunities. Applicants acknowledge these terms before submitting their application.',
      },
      {
        heading: '2. No Guarantee of Employment',
        body: 'Submitting an application, paying the aptitude assessment fee, completing the online assessment, or completing the internship does not guarantee a full-time job offer. Successful interns may be considered for future opportunities based on individual performance and company requirements.',
      },
      {
        heading: '3. Accurate Information & Assessment Integrity',
        body: 'Candidates must submit truthful academic and project information. During the online aptitude assessment, attempts to bypass timers, tamper with requests, or share assessment questions may result in disqualification.',
      },
      {
        heading: '4. Administrative Review',
        body: 'Shortlisting and selection decisions are based on a holistic review of application profiles, resumes, aptitude scores, and interviews where applicable.',
      },
    ],
  },
  refund: {
    title: 'Refund and Cancellation Policy',
    updated: 'Policy Version 2026.1',
    sections: [
      {
        heading: '1. Purpose of the ₹29 Assessment Fee',
        body: 'The ₹29 charge is an aptitude assessment administration fee covering test infrastructure and payment processing. It is not a placement fee, job deposit, or employment charge.',
      },
      {
        heading: '2. Cancellation & Non-Refundable Completed Tests',
        body: 'Once an assessment is unlocked and started, the assessment fee is generally non-refundable. Applications may be withdrawn at any time from the Candidate Dashboard.',
      },
      {
        heading: '3. Duplicate Charges & Technical Failures',
        body: 'If your account is debited due to a duplicate transaction or a verified technical issue where assessment access was not unlocked, contact support with your Application ID and Razorpay Payment/Order ID within 7 days for reconciliation and refund review.',
      },
      {
        heading: '4. Accessible Fee-Waiver Alternative',
        body: 'Candidates experiencing financial hardship can request an assessment fee waiver during application submission so payment ability does not act as a barrier.',
      },
    ],
  },
};

export function LegalPage() {
  const { type = 'terms' } = useParams();
  const { branding } = usePublicConfig();
  const doc = LEGAL_SECTIONS[type] || LEGAL_SECTIONS.terms;

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-12 space-y-6">
      <div className="space-y-2">
        <div className="text-xs font-semibold uppercase tracking-wider text-[#315EAA]">
          {branding.companyName} Policies &middot; {doc.updated}
        </div>
        <h1 className="text-3xl font-bold text-[#171A21]">{doc.title}</h1>
      </div>

      <Alert variant="warning" title="Pre-Launch Legal Review Notice">
        Company-specific legal entity details, registered office jurisdiction, grievance officer
        details, and statutory disclosures in this document are placeholders and require formal
        legal review prior to public production launch.
      </Alert>

      <Card className="space-y-6">
        {doc.sections.map((sec) => (
          <div key={sec.heading} className="space-y-1.5">
            <h2 className="text-base font-semibold text-[#171A21]">{sec.heading}</h2>
            <p className="text-sm text-[#687385] leading-relaxed">{sec.body}</p>
          </div>
        ))}

        <div className="pt-4 border-t border-[#E7EAF0] text-sm text-[#687385]">
          Support contact:{' '}
          <a href={`mailto:${branding.supportEmail}`} className="text-[#315EAA] hover:underline">
            {branding.supportEmail}
          </a>{' '}
          &middot;{' '}
          <Link to="/" className="text-[#315EAA] hover:underline">
            Return to Home
          </Link>
        </div>
      </Card>
    </div>
  );
}

export default LegalPage;
