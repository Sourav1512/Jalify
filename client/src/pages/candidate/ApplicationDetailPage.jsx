import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  CreditCard,
  ShieldCheck,
  Play,
  CheckCircle2,
  XCircle,
  RefreshCw,
  FileText,
} from 'lucide-react';
import { Card, CardHeader } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Alert } from '../../components/ui/Alert';
import { Modal } from '../../components/ui/Modal';
import { PageLoader } from '../../components/ui/PageLoader';
import api, { getApiErrorMessage, getApiUrl } from '../../services/api';

function loadRazorpayScript() {
  if (window.Razorpay) return Promise.resolve(true);
  return new Promise((resolve) => {
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export function ApplicationDetailPage() {
  const { applicationId } = useParams();
  const navigate = useNavigate();

  const [application, setApplication] = useState(null);
  const [payments, setPayments] = useState([]);
  const [assessments, setAssessments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [error, setError] = useState('');
  const [paymentFeedback, setPaymentFeedback] = useState({ type: '', text: '' });
  const [simModal, setSimModal] = useState(null);

  const loadDetail = useCallback(async () => {
    try {
      const [appRes, dashRes] = await Promise.all([
        api.get(`/applications/${applicationId}`),
        api.get('/candidate/dashboard'),
      ]);
      const appData = appRes.data?.data?.application;
      setApplication(appData);
      const allPayments = dashRes.data?.data?.payments || [];
      const allAsmts = dashRes.data?.data?.assessments || [];
      setPayments(allPayments.filter((p) => p.applicationId === appData.applicationId));
      setAssessments(allAsmts.filter((a) => a.applicationId === appData.applicationId));
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [applicationId]);

  useEffect(() => {
    loadDetail();
  }, [loadDetail]);

  const handlePayFee = async () => {
    if (actionLoading || checkoutOpen) return;
    setError('');
    setPaymentFeedback({ type: '', text: '' });
    setActionLoading(true);
    try {
      const orderRes = await api.post('/payments/create-order', {
        applicationObjectId: application._id,
      });
      const { checkoutConfig } = orderRes.data.data;

      if (checkoutConfig.simulationMode) {
        setSimModal(checkoutConfig);
        setActionLoading(false);
        return;
      }

      const loaded = await loadRazorpayScript();
      if (!loaded) {
        throw new Error('Could not load Razorpay Checkout SDK. Check your internet connection.');
      }

      let failureReported = false;
      let failureReportError = '';
      const rzp = new window.Razorpay({
        key: checkoutConfig.keyId,
        amount: checkoutConfig.amountPaise,
        currency: checkoutConfig.currency,
        name: 'Jalify',
        description: `Aptitude Assessment Fee (${application.applicationId})`,
        order_id: checkoutConfig.orderId,
        handler: async (response) => {
          setCheckoutOpen(false);
          setActionLoading(true);
          try {
            const verifyRes = await api.post('/payments/verify', {
              razorpayOrderId: response.razorpay_order_id,
              razorpayPaymentId: response.razorpay_payment_id,
              razorpaySignature: response.razorpay_signature,
            });
            const pending = verifyRes.data?.data?.pending;
            setPaymentFeedback(
              pending
                ? {
                    type: 'warning',
                    text: 'Razorpay received the payment. Assessment access will unlock after capture confirmation.',
                  }
                : {
                    type: 'success',
                    text: 'Payment verified on the server. Your aptitude assessment is now unlocked.',
                  }
            );
            await loadDetail();
          } catch (verifyErr) {
            setPaymentFeedback({
              type: 'error',
              text: getApiErrorMessage(verifyErr),
            });
            await loadDetail();
          } finally {
            setActionLoading(false);
          }
        },
        modal: {
          ondismiss: () => {
            setCheckoutOpen(false);
            if (!failureReported) {
              setPaymentFeedback({
                type: 'warning',
                text: 'Checkout was closed. No payment was confirmed; you can retry whenever ready.',
              });
            }
            loadDetail();
          },
        },
        theme: { color: '#315EAA' },
      });
      rzp.on('payment.failed', async (response) => {
        failureReported = true;
        setCheckoutOpen(false);
        setActionLoading(true);
        try {
          await api.post('/payments/failure', {
            razorpayOrderId: checkoutConfig.orderId,
            reason: response.error?.description || 'Razorpay reported a failed payment.',
          });
        } catch (failureErr) {
          failureReportError = getApiErrorMessage(failureErr);
        } finally {
          setPaymentFeedback(
            failureReportError
              ? {
                  type: 'warning',
                  text: `${failureReportError} Razorpay will reconcile payment status by webhook.`,
                }
              : {
                  type: 'error',
                  text: 'Razorpay reported that the payment failed. Your assessment remains locked.',
                }
          );
          await loadDetail();
          setActionLoading(false);
        }
      });
      setCheckoutOpen(true);
      rzp.open();
    } catch (err) {
      setCheckoutOpen(false);
      setError(getApiErrorMessage(err));
    } finally {
      setActionLoading(false);
    }
  };

  const handleSimulatedPayment = async (outcome) => {
    if (!simModal || actionLoading) return;
    setActionLoading(true);
    setPaymentFeedback({ type: '', text: '' });
    try {
      if (outcome === 'success') {
        await api.post('/payments/simulate-test-checkout', {
          razorpayOrderId: simModal.orderId,
          outcome,
        });
        setSimModal(null);
        setPaymentFeedback({
          type: 'warning',
          text: 'Simulation completed only. No real payment was made, and your assessment remains locked.',
        });
      } else {
        await api.post('/payments/simulate-test-checkout', {
          razorpayOrderId: simModal.orderId,
          outcome,
        });
        setSimModal(null);
        setPaymentFeedback({
          type: 'error',
          text: 'Payment failed or was cancelled. Assessment remains locked — you can retry payment anytime.',
        });
      }
      await loadDetail();
    } catch (err) {
      setSimModal(null);
      setPaymentFeedback({ type: 'error', text: getApiErrorMessage(err) });
    } finally {
      setActionLoading(false);
    }
  };

  const handleStartAssessment = async () => {
    setError('');
    setActionLoading(true);
    try {
      const res = await api.post('/assessments/start', {
        applicationObjectId: application._id,
      });
      const asmt = res.data?.data?.assessment;
      navigate(`/assessment/${asmt.id}`);
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setActionLoading(false);
    }
  };

  if (loading) return <PageLoader label="Loading application details..." />;
  if (error && !application) return <Alert variant="error">{error}</Alert>;
  if (!application) return <Alert variant="error">Application not found.</Alert>;

  const isUnlocked = application.paymentStatus === 'paid' || application.paymentStatus === 'waived';
  const latestAsmt = assessments[0];
  const feeINR = application.drive?.assessmentFeeINR ?? 29;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/dashboard"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#687385] hover:text-[#171A21]"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Dashboard
        </Link>
        <div className="flex items-center gap-2">
          <Badge>{application.status}</Badge>
        </div>
      </div>

      {error && <Alert variant="error">{error}</Alert>}
      {paymentFeedback.text && (
        <Alert variant={paymentFeedback.type === 'success' ? 'success' : paymentFeedback.type === 'warning' ? 'warning' : 'error'}>
          {paymentFeedback.text}
        </Alert>
      )}

      {/* Header Card */}
      <Card>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="font-mono text-xs font-semibold text-[#315EAA]">
              {application.applicationId}
            </div>
            <h1 className="text-2xl font-bold text-[#171A21]">{application.internship?.title}</h1>
            <p className="text-sm text-[#687385]">
              {application.drive?.name} &middot; {application.internship?.duration} &middot;{' '}
              {application.internship?.workMode} &middot; {application.internship?.stipendDisclosure}
            </p>
          </div>

          <div className="text-right text-xs text-[#687385]">
            <div>Submitted: {new Date(application.submittedAt).toLocaleString()}</div>
            <div>Policy Version: {application.consent?.policyVersion}</div>
          </div>
        </div>
      </Card>

      {/* Step Cards: Payment & Assessment */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="space-y-4">
          <CardHeader
            title={`Step 1: Assessment Fee (₹${feeINR})`}
            subtitle="Covers aptitude test administration — not a job guarantee"
            action={<Badge>{application.paymentStatus}</Badge>}
          />

          {isUnlocked ? (
            <Alert variant="success" title={application.paymentStatus === 'waived' ? 'Fee Waiver Approved' : 'Payment Verified'}>
              {application.paymentStatus === 'waived'
                ? 'Your fee waiver request has been approved. Your assessment is unlocked.'
                : 'Your ₹29 assessment fee has been verified on the server.'}
            </Alert>
          ) : (
            <div className="space-y-4">
              {application.feeWaiverRequest?.requested && (
                <Alert variant={application.feeWaiverRequest.status === 'rejected' ? 'warning' : 'info'}>
                  Fee Waiver Status: <strong className="capitalize">{application.feeWaiverRequest.status}</strong>
                  {application.feeWaiverRequest.reviewNote ? ` — ${application.feeWaiverRequest.reviewNote}` : ''}
                </Alert>
              )}

              <p className="text-sm text-[#687385]">
                Complete the ₹{feeINR} aptitude assessment fee via Razorpay to unlock your
                60-minute online assessment. We never store card or UPI credentials.
              </p>

              <Button onClick={handlePayFee} loading={actionLoading || checkoutOpen} className="w-full">
                {application.paymentStatus === 'failed' ? (
                  <>
                    <RefreshCw className="h-4 w-4" />
                    Retry ₹{feeINR} Payment
                  </>
                ) : (
                  <>
                    <CreditCard className="h-4 w-4" />
                    Pay ₹{feeINR} Assessment Fee
                  </>
                )}
              </Button>
            </div>
          )}

          {payments.length > 0 && (
            <div className="pt-2 space-y-2">
              <div className="text-xs font-semibold text-[#687385] uppercase">Transaction History</div>
              {payments.map((p) => (
                <div
                  key={p._id}
                  className="text-xs p-2.5 rounded-lg bg-[#F7F8FA] border border-[#E7EAF0] flex justify-between gap-2"
                >
                  <div>
                    <div className="font-mono text-[#171A21]">{p.razorpayOrderId || 'WAIVER'}</div>
                    {p.razorpayPaymentId && <div className="text-[#687385]">{p.razorpayPaymentId}</div>}
                    {p.failureReason && <div className="text-[#C81E1E]">{p.failureReason}</div>}
                  </div>
                  <Badge>{p.status}</Badge>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card className="space-y-4">
          <CardHeader
            title="Step 2: Online Aptitude Assessment"
            subtitle="40 randomized MCQs · 60 minutes · 4 sections · No negative marking"
            action={<Badge>{application.assessmentStatus}</Badge>}
          />

          {!isUnlocked ? (
            <Alert variant="info">
              Assessment unlocks automatically once your ₹{feeINR} payment is verified (or your fee
              waiver is approved).
            </Alert>
          ) : application.assessmentStatus === 'completed' && latestAsmt ? (
            <div className="space-y-4">
              <div className="p-4 rounded-lg bg-[#ECFDF5] border border-[#A7F3D0] flex items-center justify-between">
                <div>
                  <div className="text-xs text-[#0E5A3E] font-medium">Completed Score</div>
                  <div className="text-2xl font-bold text-[#0E5A3E]">
                    {latestAsmt.score} / {latestAsmt.totalMarks} ({latestAsmt.percentage}%)
                  </div>
                </div>
                <CheckCircle2 className="h-7 w-7 text-[#16845B]" />
              </div>
              <Link to={`/assessment/${latestAsmt._id}/result`}>
                <Button variant="secondary" className="w-full">
                  View Detailed Result Breakdown
                </Button>
              </Link>
            </div>
          ) : (
            <div className="space-y-4">
              <ul className="text-sm text-[#687385] space-y-1.5 list-disc pl-5">
                <li>Server-authoritative 60-minute timer starts when you click Start.</li>
                <li>Answers auto-save and recover safely if you refresh.</li>
                <li>Full-screen and tab-focus checks serve as integrity deterrents.</li>
              </ul>
              <Button onClick={handleStartAssessment} loading={actionLoading} className="w-full">
                <Play className="h-4 w-4" />
                {application.assessmentStatus === 'in_progress'
                  ? 'Resume Aptitude Assessment'
                  : 'Start Aptitude Assessment'}
              </Button>
            </div>
          )}
        </Card>
      </div>

      {/* Application Snapshot Summary */}
      <Card>
        <CardHeader title="Submitted Application Summary" />
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-4 text-sm">
          <div className="space-y-1">
            <div className="text-xs font-semibold uppercase text-[#687385]">Personal</div>
            <div className="font-medium text-[#171A21]">{application.snapshot?.personalInfo?.fullName}</div>
            <div className="text-[#687385]">{application.snapshot?.personalInfo?.email}</div>
            <div className="text-[#687385]">{application.snapshot?.personalInfo?.mobileNumber}</div>
            <div className="text-[#687385]">
              {application.snapshot?.personalInfo?.city}, {application.snapshot?.personalInfo?.state}
            </div>
          </div>

          <div className="space-y-1">
            <div className="text-xs font-semibold uppercase text-[#687385]">Education</div>
            <div className="font-medium text-[#171A21]">
              {application.snapshot?.educationalInfo?.highestQualification} —{' '}
              {application.snapshot?.educationalInfo?.specialization}
            </div>
            <div className="text-[#687385]">{application.snapshot?.educationalInfo?.collegeName}</div>
            <div className="text-[#687385]">
              Graduating {application.snapshot?.educationalInfo?.graduationYear} &middot;{' '}
              {application.snapshot?.educationalInfo?.cgpaOrPercentage}
            </div>
          </div>

          <div className="space-y-1">
            <div className="text-xs font-semibold uppercase text-[#687385]">Documents &amp; Links</div>
            {application.snapshot?.documents?.resume?.documentId && (
              <a
                href={getApiUrl(
                  `/candidate/documents/${application.candidate}/${application.snapshot.documents.resume.documentId}`
                )}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 text-[#315EAA] hover:underline"
              >
                <FileText className="h-4 w-4" />
                {application.snapshot.documents.resume.originalName}
              </a>
            )}
            {application.snapshot?.professionalInfo?.githubUrl && (
              <div className="truncate text-xs text-[#687385]">
                GitHub: {application.snapshot.professionalInfo.githubUrl}
              </div>
            )}
          </div>
        </div>
      </Card>

      {/* Development-only simulator modal; simulated outcomes cannot unlock assessments. */}
      <Modal
        open={Boolean(simModal)}
        onClose={() => setSimModal(null)}
        title="Razorpay Test-Mode Simulator"
      >
        <div className="space-y-4">
          <Alert variant="info">
            The development simulator is enabled explicitly in server configuration. It does not
            contact Razorpay, create a real payment, or unlock the assessment.
          </Alert>

          <div className="p-4 rounded-lg bg-[#F7F8FA] border border-[#E7EAF0] text-sm space-y-1.5">
            <div className="flex justify-between">
              <span className="text-[#687385]">Order ID</span>
              <span className="font-mono text-[#171A21]">{simModal?.orderId}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#687385]">Amount</span>
              <span className="font-semibold text-[#171A21]">₹{simModal?.amountINR} INR</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#687385]">Application</span>
              <span className="font-mono text-[#171A21]">{application.applicationId}</span>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-3">
            <Button
              variant="success"
              className="flex-1"
              loading={actionLoading}
              onClick={() => handleSimulatedPayment('success')}
            >
              <ShieldCheck className="h-4 w-4" />
              Simulate Outcome (No Payment)
            </Button>
            <Button
              variant="danger"
              className="flex-1"
              loading={actionLoading}
              onClick={() => handleSimulatedPayment('failure')}
            >
              <XCircle className="h-4 w-4" />
              Simulate Failed Payment
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

export default ApplicationDetailPage;
