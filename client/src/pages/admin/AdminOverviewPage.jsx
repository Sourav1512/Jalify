import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Download, ArrowRight } from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { Card, CardHeader } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Alert } from '../../components/ui/Alert';
import { PageLoader } from '../../components/ui/PageLoader';
import api, { getApiErrorMessage, getApiUrl } from '../../services/api';

export function AdminOverviewPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    (async () => {
      try {
        const res = await api.get('/admin/dashboard');
        setData(res.data?.data || null);
      } catch (err) {
        setError(getApiErrorMessage(err));
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const handleDownloadAllExcel = () => {
    window.open(getApiUrl('/admin/reports/excel'), '_blank');
  };

  if (loading) return <PageLoader label="Loading recruitment analytics..." />;
  if (error) return <Alert variant="error">{error}</Alert>;

  const m = data?.metrics || {};
  const roleBreakdown = data?.roleBreakdown || [];
  const recentApplications = data?.recentApplications || [];

  const statCards = [
    { label: 'Registered Candidates', value: m.totalCandidates ?? 0 },
    { label: 'Submitted Applications', value: m.totalApplications ?? 0 },
    { label: 'Payments Completed / Waived', value: m.paymentsCompleted ?? 0 },
    { label: 'Payments Pending', value: m.paymentsPending ?? 0 },
    { label: 'Assessments Completed', value: m.assessmentsCompleted ?? 0 },
    { label: 'Assessments Pending', value: m.assessmentsPending ?? 0 },
    { label: 'Shortlisted', value: m.shortlistedCount ?? 0 },
    { label: 'Selected / Rejected', value: `${m.selectedCount ?? 0} / ${m.rejectedCount ?? 0}` },
  ];

  const funnelData = [
    { stage: 'Applications', count: m.totalApplications ?? 0 },
    { stage: 'Paid/Waived', count: m.paymentsCompleted ?? 0 },
    { stage: 'Tested', count: m.assessmentsCompleted ?? 0 },
    { stage: 'Shortlisted', count: m.shortlistedCount ?? 0 },
    { stage: 'Selected', count: m.selectedCount ?? 0 },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#171A21]">Recruitment Overview</h1>
          <p className="text-sm text-[#687385]">
            Live database metrics across candidate applications, payments, and assessments.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="secondary" onClick={handleDownloadAllExcel}>
            <Download className="h-4 w-4" />
            Export Excel Report
          </Button>
          <Link to="/admin/applications">
            <Button>
              Review Applications
              <ArrowRight className="h-4 w-4" />
            </Button>
          </Link>
        </div>
      </div>

      {m.pendingWaivers > 0 && (
        <Alert variant="info" title="Pending Fee Waiver Requests">
          There {m.pendingWaivers === 1 ? 'is' : 'are'} <strong>{m.pendingWaivers}</strong> fee waiver{' '}
          {m.pendingWaivers === 1 ? 'request' : 'requests'} awaiting review in Applications.
        </Alert>
      )}

      {/* Metrics Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {statCards.map((card) => (
          <Card key={card.label} padding="p-4">
            <div className="text-xs font-medium text-[#687385]">{card.label}</div>
            <div className="mt-1.5 text-2xl font-bold text-[#171A21]">{card.value}</div>
          </Card>
        ))}
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader title="Applications by Internship Track" />
          <div className="h-64 pt-4">
            {roleBreakdown.length === 0 ? (
              <div className="h-full flex items-center justify-center text-sm text-[#687385]">
                No application data yet.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={roleBreakdown} margin={{ top: 8, right: 12, left: -12, bottom: 8 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E7EAF0" />
                  <XAxis dataKey="roleTitle" tick={{ fontSize: 11, fill: '#687385' }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#687385' }} />
                  <Tooltip />
                  <Bar dataKey="count" fill="#315EAA" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </Card>

        <Card>
          <CardHeader title="Recruitment Funnel" />
          <div className="h-64 pt-4">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={funnelData} margin={{ top: 8, right: 12, left: -12, bottom: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E7EAF0" />
                <XAxis dataKey="stage" tick={{ fontSize: 11, fill: '#687385' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#687385' }} />
                <Tooltip />
                <Bar dataKey="count" fill="#16845B" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      {/* Recent Applications */}
      <Card>
        <CardHeader
          title="Recent Applications"
          action={
            <Link to="/admin/applications" className="text-sm font-medium text-[#315EAA] hover:underline">
              View all
            </Link>
          }
        />
        <div className="overflow-x-auto mt-3">
          <table className="w-full text-sm">
            <thead className="bg-[#F7F8FA] text-left text-xs uppercase text-[#687385]">
              <tr>
                <th className="px-4 py-2.5">Application ID</th>
                <th className="px-4 py-2.5">Candidate</th>
                <th className="px-4 py-2.5">Role</th>
                <th className="px-4 py-2.5">Payment</th>
                <th className="px-4 py-2.5">Assessment</th>
                <th className="px-4 py-2.5">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E7EAF0]">
              {recentApplications.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-[#687385]">
                    No applications submitted yet.
                  </td>
                </tr>
              ) : (
                recentApplications.map((app) => (
                  <tr key={app._id} className="hover:bg-[#F7F8FA]">
                    <td className="px-4 py-2.5 font-mono text-xs font-semibold">
                      {app.applicationId}
                    </td>
                    <td className="px-4 py-2.5">
                      <div className="font-medium text-[#171A21]">{app.user?.name}</div>
                      <div className="text-xs text-[#687385]">{app.user?.email}</div>
                    </td>
                    <td className="px-4 py-2.5">{app.internship?.title}</td>
                    <td className="px-4 py-2.5">
                      <Badge>{app.paymentStatus}</Badge>
                    </td>
                    <td className="px-4 py-2.5">
                      <Badge>{app.assessmentStatus}</Badge>
                    </td>
                    <td className="px-4 py-2.5">
                      <Badge>{app.status}</Badge>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}

export default AdminOverviewPage;
