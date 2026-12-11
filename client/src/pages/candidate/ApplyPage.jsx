import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';
import {
  CheckCircle2,
  Upload,
  FileText,
  ArrowLeft,
  ArrowRight,
  AlertCircle,
} from 'lucide-react';
import { Card } from '../../components/ui/Card';
import { Input, Select, Textarea } from '../../components/ui/Input';
import { Button } from '../../components/ui/Button';
import { Alert } from '../../components/ui/Alert';
import { PageLoader } from '../../components/ui/PageLoader';
import { useAuth } from '../../context/AuthContext';
import { usePublicConfig } from '../../context/PublicConfigContext';
import api, { getApiErrorMessage } from '../../services/api';

const STEPS = [
  'Personal Information',
  'Educational Details',
  'Professional Profile',
  'Document Upload',
  'Declaration & Consent',
];

function getNonEmptyFields(values) {
  return Object.fromEntries(
    Object.entries(values || {}).filter(([, value]) => {
      if (value === undefined || value === null) return false;
      if (typeof value === 'string' && !value.trim()) return false;
      if (Array.isArray(value) && value.length === 0) return false;
      return true;
    })
  );
}

function mergeSavedFields(current, saved) {
  return { ...current, ...getNonEmptyFields(saved) };
}

export function ApplyPage() {
  const { user } = useAuth();
  const { activeDrive, internships, terms, loading: configLoading } = usePublicConfig();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const [step, setStep] = useState(0);
  const [loadingProfile, setLoadingProfile] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [savingStep, setSavingStep] = useState(false);
  const [uploadingDocs, setUploadingDocs] = useState(false);
  const [error, setError] = useState('');
  const [uploadSuccess, setUploadSuccess] = useState('');
  const [existingApplication, setExistingApplication] = useState(null);

  const [internshipId, setInternshipId] = useState(searchParams.get('role') || '');
  const [personalInfo, setPersonalInfo] = useState({
    fullName: user?.name || '',
    email: user?.email || '',
    mobileNumber: '',
    whatsappNumber: '',
    dateOfBirth: '',
    gender: '',
    city: '',
    state: '',
    country: 'India',
  });

  const [educationalInfo, setEducationalInfo] = useState({
    highestQualification: 'BCA',
    specialization: '',
    collegeName: '',
    currentYearOrSemester: '',
    graduationYear: 2027,
    cgpaOrPercentage: '',
    class10Percentage: '',
    class12Percentage: '',
    hasActiveBacklogs: false,
    backlogCount: 0,
  });

  const [skillsInput, setSkillsInput] = useState('');
  const [professionalInfo, setProfessionalInfo] = useState({
    previousInternshipExperience: '',
    previousWorkExperience: '',
    projectsCompleted: '',
    githubUrl: '',
    linkedinUrl: '',
    portfolioUrl: '',
    reasonForJoining: '',
    availabilityDate: '',
  });

  const [documents, setDocuments] = useState({
    resume: null,
    certificates: [],
    additionalDocs: [],
  });

  const [consent, setConsent] = useState({
    accurateInfo: false,
    unpaidAcknowledged: false,
    durationAcknowledged: false,
    noJobGuaranteeAcknowledged: false,
    termsAccepted: false,
    feePolicyAccepted: false,
  });

  const [feeWaiverRequest, setFeeWaiverRequest] = useState({
    requested: false,
    reason: '',
  });

  useEffect(() => {
    if (!internshipId && internships.length > 0) {
      setInternshipId(internships[0]._id);
    }
  }, [internships, internshipId]);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const res = await api.get('/candidate/profile');
        const c = res.data?.data?.candidate;
        if (mounted && c) {
          if (c.personalInfo) {
            setPersonalInfo((prev) =>
              mergeSavedFields(prev, {
                ...c.personalInfo,
                fullName: c.personalInfo.fullName || user?.name || '',
                email: user?.email || c.personalInfo.email || '',
              })
            );
          }
          if (c.educationalInfo) {
            setEducationalInfo((prev) => mergeSavedFields(prev, c.educationalInfo));
          }
          if (c.professionalInfo) {
            setProfessionalInfo((prev) => mergeSavedFields(prev, c.professionalInfo));
            if (Array.isArray(c.professionalInfo.skills) && c.professionalInfo.skills.length) {
              setSkillsInput(c.professionalInfo.skills.join(', '));
            }
          }
          if (c.documents) {
            setDocuments(c.documents);
          }
        }
      } catch (err) {
        if (mounted) setError(getApiErrorMessage(err));
      } finally {
        if (mounted) setLoadingProfile(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, [user?.email, user?.name]);

  useEffect(() => {
    let mounted = true;
    if (!internshipId) return () => {
      mounted = false;
    };

    api
      .get('/applications/me')
      .then((res) => {
        const applications = res.data?.data?.applications || [];
        if (mounted) {
          const existing = applications.find(
            (application) =>
              application.internship?._id === internshipId ||
              application.internship?.toString() === internshipId
          );
          setExistingApplication(existing || null);
        }
      })
      .catch((err) => {
        if (mounted) setError(getApiErrorMessage(err));
      });

    return () => {
      mounted = false;
    };
  }, [internshipId]);

  if (configLoading || loadingProfile) {
    return <PageLoader label="Preparing application form..." />;
  }

  const selectedInternship = internships.find((i) => i._id === internshipId) || internships[0];
  const eligibleQualifications = activeDrive?.eligibleQualifications || ['BCA', 'BTech', 'BBA', 'BSc'];
  const feeINR = activeDrive?.assessmentFeeINR ?? 29;

  const validateCurrentStep = () => {
    setError('');
    if (step === 0) {
      if (!personalInfo.fullName.trim() || !personalInfo.mobileNumber.trim() || !personalInfo.dateOfBirth || !personalInfo.city.trim() || !personalInfo.state.trim() || !personalInfo.country.trim()) {
        setError('Please complete all required personal information fields.');
        return false;
      }
    }
    if (step === 1) {
      if (
        !educationalInfo.highestQualification ||
        !educationalInfo.specialization.trim() ||
        !educationalInfo.collegeName.trim() ||
        !educationalInfo.currentYearOrSemester.trim() ||
        !educationalInfo.cgpaOrPercentage.trim() ||
        educationalInfo.class10Percentage === '' ||
        educationalInfo.class12Percentage === ''
      ) {
        setError('Please complete all required educational details.');
        return false;
      }
    }
    if (step === 2) {
      const skillsArr = skillsInput
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      if (!internshipId || skillsArr.length === 0 || !professionalInfo.projectsCompleted.trim() || !professionalInfo.reasonForJoining.trim() || !professionalInfo.availabilityDate) {
        setError('Please select a role, enter at least one skill, projects, reason for joining, and availability date.');
        return false;
      }
      if (selectedInternship?.requiresGithub && !professionalInfo.githubUrl.trim()) {
        setError(`GitHub profile URL is required for ${selectedInternship.title}.`);
        return false;
      }
    }
    if (step === 3) {
      if (!documents?.resume?.documentId) {
        setError('Please upload your Resume (PDF) before proceeding.');
        return false;
      }
    }
    return true;
  };

  const handleFileUpload = async (e) => {
    const formEl = e.currentTarget.form;
    if (!formEl) return;
    const resumeInput = formEl.querySelector('input[name="resume"]');
    const certsInput = formEl.querySelector('input[name="certificates"]');
    const extraInput = formEl.querySelector('input[name="additionalDocs"]');

    const formData = new FormData();
    if (resumeInput?.files?.[0]) formData.append('resume', resumeInput.files[0]);
    if (certsInput?.files?.length) {
      Array.from(certsInput.files).forEach((f) => formData.append('certificates', f));
    }
    if (extraInput?.files?.length) {
      Array.from(extraInput.files).forEach((f) => formData.append('additionalDocs', f));
    }

    if ([...formData.entries()].length === 0) {
      setError('Select at least one file to upload.');
      return;
    }

    setError('');
    setUploadSuccess('');
    setUploadingDocs(true);
    try {
      const res = await api.post('/applications/upload-documents', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      const savedDocuments = res.data?.data?.documents;
      if (!savedDocuments) throw new Error('Document upload response did not confirm saved documents.');
      setDocuments(savedDocuments);
      setUploadSuccess('Documents verified and securely stored.');
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setUploadingDocs(false);
    }
  };

  const handleContinue = async () => {
    if (!validateCurrentStep()) return;

    if (step <= 2) {
      let profileUpdate;
      if (step === 0) {
        profileUpdate = { personalInfo: personalInfo };
      } else if (step === 1) {
        profileUpdate = {
          educationalInfo: {
            ...educationalInfo,
            graduationYear: Number(educationalInfo.graduationYear),
            class10Percentage: Number(educationalInfo.class10Percentage),
            class12Percentage: Number(educationalInfo.class12Percentage),
            backlogCount: educationalInfo.hasActiveBacklogs
              ? Number(educationalInfo.backlogCount || 0)
              : 0,
          },
        };
      } else {
        profileUpdate = {
          professionalInfo: {
            ...professionalInfo,
            preferredRole: selectedInternship?.title || '',
            skills: skillsInput
              .split(',')
              .map((skill) => skill.trim())
              .filter(Boolean),
          },
        };
      }

      const section = Object.keys(profileUpdate)[0];
      profileUpdate[section] = getNonEmptyFields(profileUpdate[section]);

      setSavingStep(true);
      setError('');
      try {
        const res = await api.put('/candidate/profile', profileUpdate);
        if (!res.data?.data?.candidate) {
          throw new Error('Profile save response did not confirm saved details.');
        }
        setStep((currentStep) => currentStep + 1);
      } catch (err) {
        setError(getApiErrorMessage(err));
      } finally {
        setSavingStep(false);
      }
      return;
    }

    setError('');
    setStep((currentStep) => currentStep + 1);
  };

  const handleSubmitApplication = async (e) => {
    e.preventDefault();
    setError('');

    const allAccepted = Object.values(consent).every(Boolean);
    if (!allAccepted) {
      setError('Please confirm all declaration and consent checkboxes before submitting.');
      return;
    }
    if (feeWaiverRequest.requested && feeWaiverRequest.reason.trim().length < 10) {
      setError('Please enter at least 10 characters explaining your fee waiver request.');
      return;
    }

    setSubmitting(true);
    try {
      const skills = skillsInput
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);

      const res = await api.post('/applications', {
        internshipId,
        driveId: activeDrive?.id,
        personalInfo,
        educationalInfo: {
          ...educationalInfo,
          graduationYear: Number(educationalInfo.graduationYear),
          class10Percentage: Number(educationalInfo.class10Percentage),
          class12Percentage: Number(educationalInfo.class12Percentage),
          backlogCount: educationalInfo.hasActiveBacklogs ? Number(educationalInfo.backlogCount || 0) : 0,
        },
        professionalInfo: {
          ...professionalInfo,
          preferredRole: selectedInternship?.title || '',
          skills,
        },
        consent,
        feeWaiverRequest,
      });

      const createdApp = res.data?.data?.application;
      if (!createdApp?.applicationId) {
        throw new Error('Application response did not confirm a saved application.');
      }
      navigate(`/applications/${createdApp.applicationId}/confirmation`, {
        state: { application: createdApp },
      });
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="space-y-2">
        <div className="text-xs font-semibold uppercase tracking-wider text-[#315EAA]">
          {activeDrive?.name || 'Jalify Internship Application'}
        </div>
        <p className="text-sm text-[#687385]">
          Personal, education, and professional details are saved when you continue from each step.
          Documents are saved only after a successful upload. Consent and fee-waiver details are
          submitted with your application.
        </p>
        <h1 className="text-2xl font-bold text-[#171A21]">Internship Application Form</h1>
        <p className="text-sm text-[#687385]">
          Duration: {terms.duration} &middot; Mode: {terms.workMode} &middot; {terms.stipendDisclosure} &middot; Assessment Fee: ₹{feeINR} (waiver available)
        </p>
      </div>

      {/* Stepper */}
      <div className="jalify-card p-4">
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
          {STEPS.map((label, idx) => {
            const active = idx === step;
            const done = idx < step;
            return (
              <button
                key={label}
                type="button"
                onClick={() => idx < step && setStep(idx)}
                disabled={idx > step}
                className={`flex items-center gap-2 px-3 py-2 rounded-lg text-left text-xs font-medium border transition-colors ${
                  active
                    ? 'bg-[#EAF1FC] border-[#315EAA] text-[#315EAA]'
                    : done
                    ? 'bg-[#ECFDF5] border-[#A7F3D0] text-[#16845B]'
                    : 'bg-[#F7F8FA] border-[#E7EAF0] text-[#687385]'
                }`}
              >
                <span className="font-bold">{idx + 1}.</span>
                <span className="truncate">{label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {error && <Alert variant="error">{error}</Alert>}
      {existingApplication && (
        <Alert variant="info">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <span>
              You already have application <strong>{existingApplication.applicationId}</strong> ({existingApplication.status}). Your details are preserved.
            </span>
            <Link
              to={`/applications/${existingApplication.applicationId}`}
              className="font-semibold text-[#315EAA] underline whitespace-nowrap"
            >
              Continue / View Application
            </Link>
          </div>
        </Alert>
      )}

      <Card>
        <form onSubmit={handleSubmitApplication} className="space-y-6">
          {/* Step 1: Personal */}
          {step === 0 && (
            <div className="space-y-4">
              <h2 className="text-lg font-semibold text-[#171A21]">Step 1: Personal Information</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input
                  label="Full Name"
                  required
                  value={personalInfo.fullName}
                  onChange={(e) => setPersonalInfo((p) => ({ ...p, fullName: e.target.value }))}
                />
                <Input label="Email Address" type="email" required disabled value={personalInfo.email} />
                <Input
                  label="Mobile Number"
                  required
                  placeholder="+91 9876543210"
                  value={personalInfo.mobileNumber}
                  onChange={(e) => setPersonalInfo((p) => ({ ...p, mobileNumber: e.target.value }))}
                />
                <Input
                  label="WhatsApp Number"
                  placeholder="Optional"
                  value={personalInfo.whatsappNumber}
                  onChange={(e) => setPersonalInfo((p) => ({ ...p, whatsappNumber: e.target.value }))}
                />
                <Input
                  label="Date of Birth"
                  type="date"
                  required
                  value={personalInfo.dateOfBirth}
                  onChange={(e) => setPersonalInfo((p) => ({ ...p, dateOfBirth: e.target.value }))}
                />
                <Select
                  label="Gender (Optional)"
                  value={personalInfo.gender}
                  onChange={(e) => setPersonalInfo((p) => ({ ...p, gender: e.target.value }))}
                >
                  <option value="">Prefer not to say</option>
                  <option value="Female">Female</option>
                  <option value="Male">Male</option>
                  <option value="Non-binary">Non-binary</option>
                  <option value="Other">Other</option>
                </Select>
                <Input
                  label="City"
                  required
                  value={personalInfo.city}
                  onChange={(e) => setPersonalInfo((p) => ({ ...p, city: e.target.value }))}
                />
                <Input
                  label="State"
                  required
                  value={personalInfo.state}
                  onChange={(e) => setPersonalInfo((p) => ({ ...p, state: e.target.value }))}
                />
                <Input
                  label="Country"
                  required
                  value={personalInfo.country}
                  onChange={(e) => setPersonalInfo((p) => ({ ...p, country: e.target.value }))}
                />
              </div>
            </div>
          )}

          {/* Step 2: Educational */}
          {step === 1 && (
            <div className="space-y-4">
              <h2 className="text-lg font-semibold text-[#171A21]">Step 2: Educational Information</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Select
                  label="Highest Qualification"
                  required
                  value={educationalInfo.highestQualification}
                  onChange={(e) =>
                    setEducationalInfo((ed) => ({ ...ed, highestQualification: e.target.value }))
                  }
                  helper={`Eligible for this drive: ${eligibleQualifications.join(', ')}`}
                >
                  {eligibleQualifications.map((q) => (
                    <option key={q} value={q}>
                      {q}
                    </option>
                  ))}
                </Select>
                <Input
                  label="Specialization / Stream"
                  required
                  placeholder="e.g., Computer Science, Marketing"
                  value={educationalInfo.specialization}
                  onChange={(e) =>
                    setEducationalInfo((ed) => ({ ...ed, specialization: e.target.value }))
                  }
                />
                <Input
                  label="College / University"
                  required
                  value={educationalInfo.collegeName}
                  onChange={(e) =>
                    setEducationalInfo((ed) => ({ ...ed, collegeName: e.target.value }))
                  }
                />
                <Input
                  label="Current Year or Semester"
                  required
                  placeholder="e.g., 3rd Year / 6th Semester"
                  value={educationalInfo.currentYearOrSemester}
                  onChange={(e) =>
                    setEducationalInfo((ed) => ({ ...ed, currentYearOrSemester: e.target.value }))
                  }
                />
                <Input
                  label="Graduation Year"
                  type="number"
                  required
                  min={2015}
                  max={2035}
                  value={educationalInfo.graduationYear}
                  onChange={(e) =>
                    setEducationalInfo((ed) => ({ ...ed, graduationYear: e.target.value }))
                  }
                />
                <Input
                  label="Current CGPA or Percentage"
                  required
                  placeholder="e.g., 8.4 CGPA or 78%"
                  value={educationalInfo.cgpaOrPercentage}
                  onChange={(e) =>
                    setEducationalInfo((ed) => ({ ...ed, cgpaOrPercentage: e.target.value }))
                  }
                />
                <Input
                  label="Class 10 Percentage"
                  type="number"
                  step="0.01"
                  min={0}
                  max={100}
                  required
                  value={educationalInfo.class10Percentage}
                  onChange={(e) =>
                    setEducationalInfo((ed) => ({ ...ed, class10Percentage: e.target.value }))
                  }
                />
                <Input
                  label="Class 12 Percentage"
                  type="number"
                  step="0.01"
                  min={0}
                  max={100}
                  required
                  value={educationalInfo.class12Percentage}
                  onChange={(e) =>
                    setEducationalInfo((ed) => ({ ...ed, class12Percentage: e.target.value }))
                  }
                />
                <Select
                  label="Active Backlogs"
                  required
                  value={educationalInfo.hasActiveBacklogs ? 'yes' : 'no'}
                  onChange={(e) =>
                    setEducationalInfo((ed) => ({
                      ...ed,
                      hasActiveBacklogs: e.target.value === 'yes',
                    }))
                  }
                >
                  <option value="no">No</option>
                  <option value="yes">Yes</option>
                </Select>
                {educationalInfo.hasActiveBacklogs && (
                  <Input
                    label="Number of Active Backlogs"
                    type="number"
                    min={1}
                    max={50}
                    required
                    value={educationalInfo.backlogCount}
                    onChange={(e) =>
                      setEducationalInfo((ed) => ({ ...ed, backlogCount: e.target.value }))
                    }
                  />
                )}
              </div>
            </div>
          )}

          {/* Step 3: Professional */}
          {step === 2 && (
            <div className="space-y-4">
              <h2 className="text-lg font-semibold text-[#171A21]">Step 3: Professional Information</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Select
                  label="Preferred Internship Role"
                  required
                  value={internshipId}
                  onChange={(e) => setInternshipId(e.target.value)}
                >
                  {internships.map((role) => (
                    <option key={role._id} value={role._id}>
                      {role.title} ({role.duration}, {role.workMode})
                    </option>
                  ))}
                </Select>
                <Input
                  label="Expected Joining / Availability Date"
                  type="date"
                  required
                  value={professionalInfo.availabilityDate}
                  onChange={(e) =>
                    setProfessionalInfo((p) => ({ ...p, availabilityDate: e.target.value }))
                  }
                />
              </div>

              <Input
                label="Technical or Professional Skills"
                required
                placeholder="Comma-separated, e.g., React, JavaScript, Node.js, Git"
                helper="Separate multiple skills with commas"
                value={skillsInput}
                onChange={(e) => setSkillsInput(e.target.value)}
              />

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <Input
                  label="GitHub Profile"
                  type="url"
                  required={Boolean(selectedInternship?.requiresGithub)}
                  placeholder="https://github.com/username"
                  helper={
                    selectedInternship?.requiresGithub
                      ? 'Required for technical tracks'
                      : 'Optional for non-engineering tracks'
                  }
                  value={professionalInfo.githubUrl}
                  onChange={(e) =>
                    setProfessionalInfo((p) => ({ ...p, githubUrl: e.target.value }))
                  }
                />
                <Input
                  label="LinkedIn Profile"
                  type="url"
                  placeholder="https://linkedin.com/in/username"
                  helper="Recommended"
                  value={professionalInfo.linkedinUrl}
                  onChange={(e) =>
                    setProfessionalInfo((p) => ({ ...p, linkedinUrl: e.target.value }))
                  }
                />
                <Input
                  label="Portfolio Website"
                  type="url"
                  placeholder="https://yourportfolio.dev"
                  helper="Recommended"
                  value={professionalInfo.portfolioUrl}
                  onChange={(e) =>
                    setProfessionalInfo((p) => ({ ...p, portfolioUrl: e.target.value }))
                  }
                />
              </div>

              <Textarea
                label="Projects Completed"
                required
                rows={3}
                placeholder="Describe 1–3 projects or practical coursework you built..."
                value={professionalInfo.projectsCompleted}
                onChange={(e) =>
                  setProfessionalInfo((p) => ({ ...p, projectsCompleted: e.target.value }))
                }
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Textarea
                  label="Previous Internship Experience (Optional)"
                  rows={2}
                  value={professionalInfo.previousInternshipExperience}
                  onChange={(e) =>
                    setProfessionalInfo((p) => ({
                      ...p,
                      previousInternshipExperience: e.target.value,
                    }))
                  }
                />
                <Textarea
                  label="Previous Work Experience (Optional)"
                  rows={2}
                  value={professionalInfo.previousWorkExperience}
                  onChange={(e) =>
                    setProfessionalInfo((p) => ({ ...p, previousWorkExperience: e.target.value }))
                  }
                />
              </div>

              <Textarea
                label="Why do you want to join Jalify?"
                required
                rows={3}
                placeholder="Share your learning goals and what you hope to build during the 3-month internship..."
                value={professionalInfo.reasonForJoining}
                onChange={(e) =>
                  setProfessionalInfo((p) => ({ ...p, reasonForJoining: e.target.value }))
                }
              />
            </div>
          )}

          {/* Step 4: Document Upload */}
          {step === 3 && (
            <div className="space-y-5">
              <div>
                <h2 className="text-lg font-semibold text-[#171A21]">Step 4: Document Upload</h2>
                <p className="text-sm text-[#687385] mt-1">
                  Documents are stored in private access-controlled storage (max 5 MB per file) and
                  are never publicly exposed.
                </p>
              </div>

              {uploadSuccess && <Alert variant="success">{uploadSuccess}</Alert>}

              {documents?.resume?.documentId && (
                <div className="flex items-center justify-between p-3.5 rounded-lg border border-[#A7F3D0] bg-[#ECFDF5] text-sm">
                  <div className="flex items-center gap-2 text-[#0E5A3E] font-medium">
                    <CheckCircle2 className="h-4 w-4" />
                    <span>Resume uploaded: {documents.resume.originalName}</span>
                  </div>
                  <span className="text-xs text-[#0E5A3E]">
                    {Math.round((documents.resume.sizeBytes || 0) / 1024)} KB
                  </span>
                </div>
              )}

              <div className="grid grid-cols-1 gap-4 p-4 rounded-lg border border-[#E7EAF0] bg-[#F7F8FA]">
                <div>
                  <label className="block text-sm font-medium text-[#171A21] mb-1">
                    Resume (PDF required) <span className="text-[#C81E1E]">*</span>
                  </label>
                  <input
                    type="file"
                    name="resume"
                    accept="application/pdf,.pdf"
                    className="block w-full text-sm text-[#687385] file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border file:border-[#E7EAF0] file:text-xs file:font-semibold file:bg-white file:text-[#171A21] hover:file:bg-[#F7F8FA]"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-[#171A21] mb-1">
                    Certificates (Optional — PDF, PNG, JPEG)
                  </label>
                  <input
                    type="file"
                    name="certificates"
                    multiple
                    accept=".pdf,image/png,image/jpeg"
                    className="block w-full text-sm text-[#687385] file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border file:border-[#E7EAF0] file:text-xs file:font-semibold file:bg-white file:text-[#171A21] hover:file:bg-[#F7F8FA]"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-[#171A21] mb-1">
                    Additional Supporting Documents (Optional — PDF, PNG, JPEG)
                  </label>
                  <input
                    type="file"
                    name="additionalDocs"
                    multiple
                    accept=".pdf,image/png,image/jpeg"
                    className="block w-full text-sm text-[#687385] file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border file:border-[#E7EAF0] file:text-xs file:font-semibold file:bg-white file:text-[#171A21] hover:file:bg-[#F7F8FA]"
                  />
                </div>

                <div>
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={handleFileUpload}
                    loading={uploadingDocs}
                  >
                    <Upload className="h-4 w-4" />
                    Upload &amp; Verify Documents
                  </Button>
                </div>
              </div>

              {(documents?.certificates?.length > 0 || documents?.additionalDocs?.length > 0) && (
                <div className="text-xs text-[#687385] space-y-1">
                  <div className="font-semibold text-[#171A21]">Attached Supporting Files:</div>
                  {[...(documents.certificates || []), ...(documents.additionalDocs || [])].map((d) => (
                    <div key={d.documentId} className="flex items-center gap-1.5">
                      <FileText className="h-3.5 w-3.5" />
                      <span>{d.originalName}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Step 5: Declaration & Consent */}
          {step === 4 && (
            <div className="space-y-5">
              <h2 className="text-lg font-semibold text-[#171A21]">Step 5: Declaration and Consent</h2>

              <Alert variant="info" title="Transparent Internship & Assessment Terms">
                {terms.fullTimeDisclaimer} {terms.feeDisclosure}
              </Alert>

              <div className="space-y-3 border border-[#E7EAF0] rounded-lg p-4 bg-[#F7F8FA]">
                {[
                  ['accurateInfo', 'I confirm that all personal, educational, and project information submitted is accurate and truthful.'],
                  ['unpaidAcknowledged', 'I acknowledge that this Jalify internship is an unpaid internship focused on practical skill development.'],
                  ['durationAcknowledged', 'I confirm my availability for the 3-month remote internship duration.'],
                  ['noJobGuaranteeAcknowledged', 'I understand that full-time employment is not guaranteed after completing the assessment or internship.'],
                  ['termsAccepted', 'I have read and accept the Jalify Terms and Conditions and Privacy Policy.'],
                  ['feePolicyAccepted', `I understand that the ₹${feeINR} charge is an aptitude assessment administration fee (not a job guarantee fee) and have reviewed the Refund Policy.`],
                ].map(([key, text]) => (
                  <label key={key} className="flex items-start gap-3 text-sm text-[#171A21] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={consent[key]}
                      onChange={(e) => setConsent((c) => ({ ...c, [key]: e.target.checked }))}
                      className="mt-1 h-4 w-4 rounded border-[#E7EAF0] text-[#315EAA]"
                    />
                    <span>{text}</span>
                  </label>
                ))}
              </div>

              {activeDrive?.freeWaiverEnabled && (
                <div className="border border-[#E7EAF0] rounded-lg p-4 space-y-3">
                  <label className="flex items-start gap-3 text-sm font-medium text-[#171A21] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={feeWaiverRequest.requested}
                      onChange={(e) =>
                        setFeeWaiverRequest((w) => ({ ...w, requested: e.target.checked }))
                      }
                      className="mt-1 h-4 w-4 rounded border-[#E7EAF0] text-[#315EAA]"
                    />
                    <span>
                      Request an accessible free assessment fee waiver (optional — if paying ₹{feeINR} poses financial difficulty)
                    </span>
                  </label>
                  {feeWaiverRequest.requested && (
                    <Textarea
                      label="Brief Reason for Fee Waiver Request"
                      required
                      rows={2}
                      placeholder="Explain briefly why you are requesting a fee waiver..."
                      value={feeWaiverRequest.reason}
                      onChange={(e) =>
                        setFeeWaiverRequest((w) => ({ ...w, reason: e.target.value }))
                      }
                    />
                  )}
                </div>
              )}

              <div className="text-xs text-[#687385]">
                Review policies:{' '}
                <Link to="/legal/terms" target="_blank" className="text-[#315EAA] hover:underline">
                  Terms &amp; Conditions
                </Link>{' '}
                &middot;{' '}
                <Link to="/legal/privacy" target="_blank" className="text-[#315EAA] hover:underline">
                  Privacy Policy
                </Link>{' '}
                &middot;{' '}
                <Link to="/legal/refund" target="_blank" className="text-[#315EAA] hover:underline">
                  Refund Policy
                </Link>
              </div>
            </div>
          )}

          {/* Footer Buttons */}
          <div className="pt-4 border-t border-[#E7EAF0] flex items-center justify-between gap-3">
            <div>
              {step > 0 && (
                <Button type="button" variant="secondary" onClick={() => setStep((s) => s - 1)}>
                  <ArrowLeft className="h-4 w-4" />
                  Previous
                </Button>
              )}
            </div>

            <div className="flex items-center gap-3">
              {step < STEPS.length - 1 ? (
                <Button
                  type="button"
                  loading={savingStep}
                  onClick={handleContinue}
                >
                  Save &amp; Continue
                  <ArrowRight className="h-4 w-4" />
                </Button>
              ) : (
                <Button type="submit" loading={submitting}>
                  Submit Application
                  <CheckCircle2 className="h-4 w-4" />
                </Button>
              )}
            </div>
          </div>
        </form>
      </Card>
    </div>
  );
}

export default ApplyPage;
