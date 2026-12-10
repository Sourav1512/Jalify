import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Bell,
  CheckCircle2,
  FileText,
  CreditCard,
  BookOpen,
  Calendar,
  MailCheck,
} from 'lucide-react';
import { Card, CardHeader } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Alert } from '../../components/ui/Alert';
import { PageLoader } from '../../components/ui/PageLoader';
import api, { getApiErrorMessage, getApiUrl } from '../../services/api';

const TRACKER_STAGES = [
  'Submitted',
  'Payment',
  'Assessment',
  'Under Review',
  'Shortlisted',
  'Interview',
  'Decision',
];

function getStageIndex(app) {
  if (!app) return 0;
  if (app.status === 'Selected' || app.status === 'Rejected') return 6;
  if (app.status === 'Interview Scheduled') return 5;
  if (app.status === 'Shortlisted') return 4;
  if (app.status === 'Under Review') return 3;
  if (app.assessmentStatus === 'completed' || app.status === 'Assessment Completed') return 3;
  if (app.paymentStatus === 'paid' || app.paymentStatus === 'waived') return 2;
  return 1;
}

export function CandidateDashboardPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [verifyMsg, setVerifyMsg] = useState('');

  const loadDashboard = async () => {
    try {
      const res = await api.get('/candidate/dashboard');
      setData(res.data?.data || null);
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard();
  }, []);

  const handleResendVerification = async () => {
    setVerifyMsg('');
    try {
      const res = await api.post('/auth/resend-verification');
      setVerifyMsg(res.data?.message || 'Verification email sent.');
    } catch (err) {
      setVerifyMsg(getApiErrorMessage(err));
    }
  };

  const handleMarkRead = async (id) => {
    try {
      await api.patch(`/candidate/notifications/${id}/read`);
      loadDashboard();
    } catch {
      // Ignore notification mark read error
    }
  };

  if (loading) return <PageLoader label="Loading your candidate dashboard..." />;
  if (error) return <Alert variant="error">{error}</Alert>;

  const { user, candidate, applications = [], payments = [], assessments = [], notifications = [] } = data || {};
  const unreadCount = notifications.filter((n) => !n.read).length;

  return (
    <div className="space-y-6">
      {/* Welcome & Email Verification */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#171A21]">Welcome back, {user?.name}</h1>
          <p className="text-sm text-[#687385]">
            Track your internship applications, ₹29 assessment fee payments, and aptitude results.
          </p>
        </div>
        <Link to="/apply">
          <Button>
            New Application
            <ArrowRight className="h-4 w-4" />
          </Button>
        </Link>
      </div>

      {!user?.isEmailVerified && (
        <Alert variant="warning" title="Email Verification Pending">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span>Please verify your email address ({user?.email}) so you receive status updates.</span>
            <Button size="sm" variant="secondary" onClick={handleResendVerification}>
              <MailCheck className="h-3.5 w-3.5" />
              Resend Verification Email
            </Button>
          </div>
          {verifyMsg && <div className="mt-2 text-xs font-medium">{verifyMsg}</div>}
        </Alert>
      )}

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card padding="p-4">
          <div className="text-xs font-medium text-[#687385]">Profile Completion</div>
          <div className="mt-1 flex items-baseline justify-between">
            <span className="text-2xl font-bold text-[#171A21]">
              {candidate?.profileCompletion || 0}%
            </span>
            <Link to="/dashboard/profile" className="text-xs text-[#315EAA] hover:underline">
              Edit Profile
            </Link>
          </div>
          <div className="mt-2 h-1.5 w-full rounded-full bg-[#E7EAF0] overflow-hidden">
            <div
              className="h-full bg-[#315EAA]"
              style={{ width: `${candidate?.profileCompletion || 0}%` }}
            />
          </div>
        </Card>

        <Card padding="p-4">
          <div className="text-xs font-medium text-[#687385]">Applications</div>
          <div className="mt-1 text-2xl font-bold text-[#171A21]">{applications.length}</div>
          <div className="mt-1 text-xs text-[#687385]">Active &amp; past submissions</div>
        </Card>

        <Card padding="p-4">
          <div className="text-xs font-medium text-[#687385]">Assessments Completed</div>
          <div className="mt-1 text-2xl font-bold text-[#171A21]">
            {assessments.filter((a) => a.status !== 'in_progress').length}
          </div>
          <div className="mt-1 text-xs text-[#687385]">40 MCQs &middot; 60 minutes</div>
        </Card>

        <Card padding="p-4">
          <div className="text-xs font-medium text-[#687385]">Resume Status</div>
          <div className="mt-1 text-sm font-semibold text-[#171A21] truncate">
            {candidate?.documents?.resume?.originalName || 'Not uploaded'}
          </div>
          <div className="mt-1 text-xs text-[#687385]">
            {candidate?.documents?.resume?.documentId ? (
              <a
                href={getApiUrl(
                  `/candidate/documents/${candidate._id}/${candidate.documents.resume.documentId}`
                )}
                target="_blank"
                rel="noreferrer"
                className="text-[#315EAA] hover:underline"
              >
                View Protected PDF
              </a>
            ) : (
              <Link to="/dashboard/profile" className="text-[#315EAA] hover:underline">
                Upload resume
              </Link>
            )}
          </div>
        </Card>
      </div>

      {/* Applications List + Progress Tracker */}
      <Card>
        <CardHeader
          title="Your Applications"
          subtitle="Manage payments, start your aptitude test, and track recruitment progress"
        />

        {applications.length === 0 ? (
          <div className="py-10 text-center space-y-3">
            <p className="text-sm text-[#687385]">You have not submitted an internship application yet.</p>
            <Link to="/apply">
              <Button>Start Your Application</Button>
            </Link>
          </div>
        ) : (
          <div className="divide-y divide-[#E7EAF0]">
            {applications.map((app) => {
              const stageIdx = getStageIndex(app);
              const matchingAsmt = assessments.find((a) => a.application === app._id || a.application?._id === app._id);
              return (
                <div key={app._id} className="py-5 space-y-4">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-semibold px-2 py-0.5 rounded bg-[#F7F8FA] border border-[#E7EAF0]">
                          {app.applicationId}
                        </span>
                        <Badge>{app.status}</Badge>
                        <Badge>{`Payment: ${app.paymentStatus}`}</Badge>
                        <Badge>{`Assessment: ${app.assessmentStatus}`}</Badge>
                      </div>
                      <h3 className="text-base font-semibold text-[#171A21]">
                        {app.internship?.title}
                      </h3>
                      <p className="text-xs text-[#687385]">
                        Submitted {new Date(app.submittedAt).toLocaleDateString()} &middot;{' '}
                        {app.internship?.duration} &middot; {app.internship?.workMode} &middot;{' '}
                        {app.internship?.stipendDisclosure}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {app.assessmentStatus === 'completed' && matchingAsmt && (
                        <Link to={`/assessment/${matchingAsmt._id}/result`}>
                          <Button variant="secondary" size="sm">
                            View Result ({matchingAsmt.score}/{matchingAsmt.totalMarks})
                          </Button>
                        </Link>
                      )}
                      <Link to={`/applications/${app.applicationId}`}>
                        <Button size="sm">
                          {app.paymentStatus !== 'paid' && app.paymentStatus !== 'waived'
                            ? 'Pay ₹29 / Manage'
                            : app.assessmentStatus === 'unlocked' || app.assessmentStatus === 'in_progress'
                            ? 'Go to Assessment'
                            : 'View Details'}
                          <ArrowRight className="h-3.5 w-3.5" />
                        </Button>
                      </Link>
                    </div>
                  </div>

                  {/* Visual Application Progress Tracker */}
                  <div className="grid grid-cols-7 gap-1.5 pt-1">
                    {TRACKER_STAGES.map((label, idx) => {
                      const reached = idx <= stageIdx;
                      return (
                        <div key={label} className="space-y-1">
                          <div
                            className={`h-1.5 rounded-full ${
                              reached ? 'bg-[#315EAA]' : 'bg-[#E7EAF0]'
                            }`}
                          />
                          <div
                            className={`text-[10px] sm:text-xs truncate ${
                              reached ? 'font-medium text-[#171A21]' : 'text-[#687385]'
                            }`}
                          >
                            {label}
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {app.interviewDetails?.scheduledAt && (
                    <div className="flex items-center gap-2 text-xs bg-[#EAF1FC] border border-[#C9DBFA] rounded-lg px-3 py-2 text-[#1E3A6D]">
                      <Calendar className="h-4 w-4 shrink-0" />
                      <span>
                        Interview Scheduled:{' '}
                        <strong>{new Date(app.interviewDetails.scheduledAt).toLocaleString()}</strong> (
                        {app.interviewDetails.mode})
                        {app.interviewDetails.meetingLink ? ` — ${app.interviewDetails.meetingLink}` : ''}
                      </span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </Card>

      {/* Bottom 2-column grid: Notifications & Payment/Assessment History */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader
            title={`Notifications (${unreadCount} unread)`}
            action={
              unreadCount > 0 && (
                <Button variant="ghost" size="sm" onClick={() => handleMarkRead('all')}>
                  Mark all read
                </Button>
              )
            }
          />
          <div className="divide-y divide-[#E7EAF0] mt-2">
            {notifications.length === 0 ? (
              <p className="py-6 text-sm text-[#687385]">No notifications yet.</p>
            ) : (
              notifications.slice(0, 6).map((n) => (
                <div key={n._id} className="py-3 flex items-start justify-between gap-3">
                  <div className="flex items-start gap-2.5">
                    <Bell
                      className={`h-4 w-4 mt-0.5 shrink-0 ${
                        n.read ? 'text-[#98A2B3]' : 'text-[#315EAA]'
                      }`}
                    />
                    <div>
                      <div className={`text-sm ${n.read ? 'text-[#687385]' : 'font-semibold text-[#171A21]'}`}>
                        {n.title}
                      </div>
                      <p className="text-xs text-[#687385]">{n.message}</p>
                    </div>
                  </div>
                  {!n.read && (
                    <button
                      type="button"
                      onClick={() => handleMarkRead(n._id)}
                      className="text-xs text-[#315EAA] hover:underline shrink-0"
                    >
                      Mark read
                    </button>
                  )}
                </div>
              ))
            )}
          </div>
        </Card>

        <Card>
          <CardHeader title="Recent Payments & Assessments" />
          <div className="space-y-4 mt-3">
            <div>
              <div className="text-xs font-semibold uppercase tracking-wider text-[#687385] mb-2 flex items-center gap-1.5">
                <CreditCard className="h-3.5 w-3.5" />
                Payment History
              </div>
              {payments.length === 0 ? (
                <p className="text-xs text-[#687385]">No payment records yet.</p>
              ) : (
                <div className="space-y-2">
                  {payments.slice(0, 4).map((p) => (
                    <div
                      key={p._id}
                      className="flex items-center justify-between text-xs p-2.5 rounded-lg bg-[#F7F8FA] border border-[#E7EAF0]"
                    >
                      <div>
                        <span className="font-mono font-medium text-[#171A21]">{p.applicationId}</span>
                        <span className="text-[#687385] ml-2">
                          ₹{p.amountINR} ({p.razorpayPaymentId || p.razorpayOrderId || 'Waiver'})
                        </span>
                      </div>
                      <Badge>{p.status}</Badge>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div>
              <div className="text-xs font-semibold uppercase tracking-wider text-[#687385] mb-2 flex items-center gap-1.5">
                <BookOpen className="h-3.5 w-3.5" />
                Assessment History
              </div>
              {assessments.length === 0 ? (
                <p className="text-xs text-[#687385]">No assessment attempts yet.</p>
              ) : (
                <div className="space-y-2">
                  {assessments.map((a) => (
                    <div
                      key={a._id}
                      className="flex items-center justify-between text-xs p-2.5 rounded-lg bg-[#F7F8FA] border border-[#E7EAF0]"
                    >
                      <div>
                        <span className="font-mono font-medium text-[#171A21]">{a.applicationId}</span>
                        {a.status !== 'in_progress' && (
                          <span className="text-[#171A21] ml-2 font-medium">
                            {a.score}/{a.totalMarks} ({a.percentage}%)
                          </span>
                        )}
                      </div>
                      {a.status === 'in_progress' ? (
                        <Link to={`/assessment/${a._id}`} className="text-[#315EAA] font-medium hover:underline">
                          Resume Test
                        </Link>
                      ) : (
                        <Link
                          to={`/assessment/${a._id}/result`}
                          className="text-[#315EAA] font-medium hover:underline"
                        >
                          View Result
                        </Link>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
}

export default CandidateDashboardPage;
