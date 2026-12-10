import { useEffect, useState } from 'react';
import { Download } from 'lucide-react';
import { Card, CardHeader } from '../../components/ui/Card';
import { Input, Select } from '../../components/ui/Input';
import { Button } from '../../components/ui/Button';
import { Alert } from '../../components/ui/Alert';
import { PageLoader } from '../../components/ui/PageLoader';
import api, { getApiErrorMessage, getApiUrl } from '../../services/api';

export function AdminSettingsPage() {
  const [drive, setDrive] = useState(null);
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState({ type: '', text: '' });

  const [qualText, setQualText] = useState('');

  useEffect(() => {
    (async () => {
      try {
        const [dRes, lRes] = await Promise.all([
          api.get('/admin/drives'),
          api.get('/admin/audit-logs'),
        ]);
        const firstDrive = dRes.data?.data?.drives?.[0] || null;
        setDrive(firstDrive);
        if (firstDrive) {
          setQualText((firstDrive.eligibleQualifications || []).join(', '));
        }
        setLogs(lRes.data?.data?.logs || []);
      } catch (err) {
        setFeedback({ type: 'error', text: getApiErrorMessage(err) });
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const handleSaveDrive = async (e) => {
    e.preventDefault();
    if (!drive) return;
    setSaving(true);
    setFeedback({ type: '', text: '' });
    try {
      const eligibleQualifications = qualText
        .split(',')
        .map((q) => q.trim())
        .filter(Boolean);

      const res = await api.put(`/admin/drives/${drive._id}`, {
        name: drive.name,
        eligibleQualifications,
        assessmentFeeINR: Number(drive.assessmentFeeINR),
        freeWaiverEnabled: drive.freeWaiverEnabled,
        status: drive.status,
        assessmentConfig: {
          ...drive.assessmentConfig,
          durationMinutes: Number(drive.assessmentConfig.durationMinutes),
          passingPercentage: Number(drive.assessmentConfig.passingPercentage),
        },
      });
      setDrive(res.data?.data?.drive);
      setFeedback({ type: 'success', text: 'Recruitment drive settings updated.' });
    } catch (err) {
      setFeedback({ type: 'error', text: getApiErrorMessage(err) });
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <PageLoader label="Loading recruitment settings..." />;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#171A21]">Recruitment Configuration &amp; Exports</h1>
        <p className="text-sm text-[#687385]">
          Configure eligible qualifications, assessment thresholds, and export multi-sheet Excel reports.
        </p>
      </div>

      {feedback.text && (
        <Alert variant={feedback.type === 'success' ? 'success' : 'error'}>{feedback.text}</Alert>
      )}

      {/* Excel Export Center */}
      <Card>
        <CardHeader
          title="Excel Reporting Center (ExcelJS)"
          subtitle="Workbooks include Candidates, Applications, Payments, Aptitude Results, Shortlisted Candidates, and Final Selection sheets."
        />
        <div className="flex flex-wrap gap-3 pt-4">
          <Button variant="secondary" onClick={() => window.open(getApiUrl('/admin/reports/excel'), '_blank')}>
            <Download className="h-4 w-4" />
            Export All Records
          </Button>
          <Button
            variant="secondary"
            onClick={() =>
              window.open(getApiUrl('/admin/reports/excel?shortlistedOnly=true'), '_blank')
            }
          >
            <Download className="h-4 w-4" />
            Export Shortlisted Candidates
          </Button>
          <Button
            variant="secondary"
            onClick={() =>
              window.open(getApiUrl('/admin/reports/excel?selectedOnly=true'), '_blank')
            }
          >
            <Download className="h-4 w-4" />
            Export Selected Candidates
          </Button>
          <Button
            variant="secondary"
            onClick={() =>
              window.open(getApiUrl('/admin/reports/excel?paymentStatus=paid'), '_blank')
            }
          >
            <Download className="h-4 w-4" />
            Export Paid Only
          </Button>
        </div>
      </Card>

      {/* Drive Configuration */}
      {drive && (
        <Card>
          <CardHeader title={`Active Drive Configuration (${drive.code})`} />
          <form onSubmit={handleSaveDrive} className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4">
            <Input
              label="Drive Name"
              value={drive.name}
              onChange={(e) => setDrive((d) => ({ ...d, name: e.target.value }))}
            />
            <Select
              label="Drive Status"
              value={drive.status}
              onChange={(e) => setDrive((d) => ({ ...d, status: e.target.value }))}
            >
              <option value="upcoming">Upcoming</option>
              <option value="active">Active</option>
              <option value="closed">Closed</option>
            </Select>
            <Input
              label="Eligible Qualifications (comma-separated)"
              value={qualText}
              onChange={(e) => setQualText(e.target.value)}
            />
            <Input
              label="Assessment Fee (INR)"
              type="number"
              value={drive.assessmentFeeINR}
              onChange={(e) => setDrive((d) => ({ ...d, assessmentFeeINR: e.target.value }))}
            />
            <Input
              label="Assessment Duration (Minutes)"
              type="number"
              value={drive.assessmentConfig?.durationMinutes || 60}
              onChange={(e) =>
                setDrive((d) => ({
                  ...d,
                  assessmentConfig: { ...d.assessmentConfig, durationMinutes: e.target.value },
                }))
              }
            />
            <Input
              label="Shortlisting Passing Threshold (%)"
              type="number"
              value={drive.assessmentConfig?.passingPercentage || 60}
              onChange={(e) =>
                setDrive((d) => ({
                  ...d,
                  assessmentConfig: { ...d.assessmentConfig, passingPercentage: e.target.value },
                }))
              }
            />
            <div className="sm:col-span-2 flex items-center gap-2">
              <input
                type="checkbox"
                id="waiverToggle"
                checked={Boolean(drive.freeWaiverEnabled)}
                onChange={(e) => setDrive((d) => ({ ...d, freeWaiverEnabled: e.target.checked }))}
              />
              <label htmlFor="waiverToggle" className="text-sm text-[#171A21]">
                Allow candidates to request accessible fee waivers
              </label>
            </div>
            <div className="sm:col-span-2">
              <Button type="submit" loading={saving}>
                Save Drive Configuration
              </Button>
            </div>
          </form>
        </Card>
      )}

      {/* Recent Audit Logs */}
      <Card>
        <CardHeader title="Recent Security & Admin Audit Logs" />
        <div className="overflow-x-auto mt-3">
          <table className="w-full text-xs">
            <thead className="bg-[#F7F8FA] text-left uppercase text-[#687385]">
              <tr>
                <th className="px-3 py-2">Timestamp</th>
                <th className="px-3 py-2">Actor</th>
                <th className="px-3 py-2">Action</th>
                <th className="px-3 py-2">Resource</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E7EAF0]">
              {logs.slice(0, 15).map((l) => (
                <tr key={l._id}>
                  <td className="px-3 py-2 text-[#687385]">
                    {new Date(l.createdAt).toLocaleString()}
                  </td>
                  <td className="px-3 py-2">{l.actor?.email || l.actorRole}</td>
                  <td className="px-3 py-2 font-mono font-medium">{l.action}</td>
                  <td className="px-3 py-2">{l.targetResource}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}

export default AdminSettingsPage;
