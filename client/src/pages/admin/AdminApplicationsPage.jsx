import { useCallback, useEffect, useState } from 'react';
import { Download, Search, Eye, FileText } from 'lucide-react';
import { Card } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Input, Select, Textarea } from '../../components/ui/Input';
import { Modal } from '../../components/ui/Modal';
import { Alert } from '../../components/ui/Alert';
import { PageLoader } from '../../components/ui/PageLoader';
import { usePublicConfig } from '../../context/PublicConfigContext';
import api, { getApiErrorMessage, getApiUrl } from '../../services/api';
import { APPLICATION_STATUSES } from '@shared/constants.js';

export function AdminApplicationsPage() {
  const { internships } = usePublicConfig();
  const [applications, setApplications] = useState([]);
  const [meta, setMeta] = useState({ page: 1, totalPages: 1, total: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [filters, setFilters] = useState({
    search: '',
    status: '',
    paymentStatus: '',
    assessmentStatus: '',
    internshipId: '',
    qualification: '',
    waiverStatus: '',
    minScore: '',
    page: 1,
  });

  const [detailModal, setDetailModal] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [statusForm, setStatusForm] = useState({
    status: 'Under Review',
    reason: '',
    adminNote: '',
    interviewDate: '',
    interviewMode: 'Video Call',
    meetingLink: '',
  });
  const [savingAction, setSavingAction] = useState(false);
  const [actionMessage, setActionMessage] = useState('');

  const fetchApplications = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      Object.entries(filters).forEach(([k, v]) => {
        if (v !== '' && v !== null && v !== undefined) params.set(k, v);
      });
      const res = await api.get(`/admin/applications?${params.toString()}`);
      setApplications(res.data?.data?.applications || []);
      setMeta(res.data?.meta || { page: 1, totalPages: 1, total: 0 });
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    fetchApplications();
  }, [fetchApplications]);

  const openApplicationDetail = async (id) => {
    setDetailLoading(true);
    setActionMessage('');
    try {
      const res = await api.get(`/admin/applications/${id}`);
      const d = res.data?.data;
      setDetailModal(d);
      setStatusForm({
        status: d.application.status,
        reason: '',
        adminNote: '',
        interviewDate: d.recruitment?.interviewDetails?.scheduledAt
          ? new Date(d.recruitment.interviewDetails.scheduledAt).toISOString().slice(0, 16)
          : '',
        interviewMode: d.recruitment?.interviewDetails?.mode || 'Video Call',
        meetingLink: d.recruitment?.interviewDetails?.meetingLink || '',
      });
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setDetailLoading(false);
    }
  };

  const handleUpdateStatus = async (e) => {
    e.preventDefault();
    if (!detailModal) return;
    setSavingAction(true);
    setActionMessage('');
    try {
      const payload = {
        status: statusForm.status,
        reason: statusForm.reason,
        adminNote: statusForm.adminNote,
      };
      if (statusForm.status === 'Interview Scheduled' || statusForm.interviewDate) {
        payload.interviewDetails = {
          scheduledAt: statusForm.interviewDate || null,
          mode: statusForm.interviewMode,
          meetingLink: statusForm.meetingLink,
          status: statusForm.interviewDate ? 'scheduled' : 'not_scheduled',
        };
      }
      await api.patch(`/admin/applications/${detailModal.application._id}/status`, payload);
      setActionMessage('Application status and recruitment record updated.');
      await openApplicationDetail(detailModal.application._id);
      fetchApplications();
    } catch (err) {
      setActionMessage(getApiErrorMessage(err));
    } finally {
      setSavingAction(false);
    }
  };

  const handleWaiverDecision = async (decision) => {
    if (!detailModal) return;
    setSavingAction(true);
    try {
      await api.patch(`/admin/applications/${detailModal.application._id}/waiver`, {
        decision,
        reviewNote: decision === 'approved' ? 'Approved by administrator' : 'Standard assessment fee applies',
      });
      setActionMessage(`Fee waiver ${decision}.`);
      await openApplicationDetail(detailModal.application._id);
      fetchApplications();
    } catch (err) {
      setActionMessage(getApiErrorMessage(err));
    } finally {
      setSavingAction(false);
    }
  };

  const exportFilteredExcel = () => {
    const params = new URLSearchParams();
    if (filters.internshipId) params.set('internshipId', filters.internshipId);
    if (filters.paymentStatus) params.set('paymentStatus', filters.paymentStatus);
    if (filters.assessmentStatus) params.set('assessmentStatus', filters.assessmentStatus);
    if (filters.status) params.set('status', filters.status);
    window.open(getApiUrl(`/admin/reports/excel?${params.toString()}`), '_blank');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#171A21]">Candidate &amp; Application Management</h1>
          <p className="text-sm text-[#687385]">
            Search, filter, inspect resumes, review fee waivers, schedule interviews, and update decisions.
          </p>
        </div>
        <Button variant="secondary" onClick={exportFilteredExcel}>
          <Download className="h-4 w-4" />
          Export Filtered Excel
        </Button>
      </div>

      {error && <Alert variant="error">{error}</Alert>}

      {/* Filter Bar */}
      <Card padding="p-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <Input
            placeholder="Search name, email, App ID, college..."
            value={filters.search}
            onChange={(e) => setFilters((f) => ({ ...f, search: e.target.value, page: 1 }))}
          />
          <Select
            value={filters.internshipId}
            onChange={(e) => setFilters((f) => ({ ...f, internshipId: e.target.value, page: 1 }))}
          >
            <option value="">All Internship Roles</option>
            {internships.map((i) => (
              <option key={i._id} value={i._id}>
                {i.title}
              </option>
            ))}
          </Select>
          <Select
            value={filters.status}
            onChange={(e) => setFilters((f) => ({ ...f, status: e.target.value, page: 1 }))}
          >
            <option value="">All Application Statuses</option>
            {APPLICATION_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </Select>
          <Select
            value={filters.paymentStatus}
            onChange={(e) => setFilters((f) => ({ ...f, paymentStatus: e.target.value, page: 1 }))}
          >
            <option value="">All Payment Statuses</option>
            <option value="paid">Paid</option>
            <option value="waived">Waived</option>
            <option value="unpaid">Unpaid</option>
            <option value="pending">Pending</option>
            <option value="failed">Failed</option>
          </Select>
          <Select
            value={filters.assessmentStatus}
            onChange={(e) => setFilters((f) => ({ ...f, assessmentStatus: e.target.value, page: 1 }))}
          >
            <option value="">All Assessment Statuses</option>
            <option value="completed">Completed</option>
            <option value="unlocked">Unlocked</option>
            <option value="in_progress">In Progress</option>
            <option value="locked">Locked</option>
          </Select>
          <Select
            value={filters.waiverStatus}
            onChange={(e) => setFilters((f) => ({ ...f, waiverStatus: e.target.value, page: 1 }))}
          >
            <option value="">All Waiver Requests</option>
            <option value="pending">Pending Waiver Review</option>
            <option value="approved">Waiver Approved</option>
            <option value="rejected">Waiver Rejected</option>
          </Select>
          <Input
            placeholder="Qualification (e.g., BCA)"
            value={filters.qualification}
            onChange={(e) => setFilters((f) => ({ ...f, qualification: e.target.value, page: 1 }))}
          />
          <Input
            type="number"
            placeholder="Min Score (out of 40)"
            value={filters.minScore}
            onChange={(e) => setFilters((f) => ({ ...f, minScore: e.target.value, page: 1 }))}
          />
        </div>
      </Card>

      {/* Applications Table */}
      <Card padding="p-0" className="overflow-hidden">
        {loading ? (
          <PageLoader label="Loading applications..." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-[#F7F8FA] text-left text-xs uppercase text-[#687385] border-b border-[#E7EAF0]">
                <tr>
                  <th className="px-4 py-3">Application ID</th>
                  <th className="px-4 py-3">Candidate</th>
                  <th className="px-4 py-3">Role</th>
                  <th className="px-4 py-3">Qualification</th>
                  <th className="px-4 py-3">Payment</th>
                  <th className="px-4 py-3">Score</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E7EAF0]">
                {applications.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-4 py-10 text-center text-[#687385]">
                      <Search className="h-5 w-5 mx-auto mb-2 text-[#98A2B3]" />
                      No applications match the selected filters.
                    </td>
                  </tr>
                ) : (
                  applications.map((app) => (
                    <tr key={app._id} className="hover:bg-[#F7F8FA]">
                      <td className="px-4 py-3 font-mono text-xs font-semibold">
                        {app.applicationId}
                        {app.feeWaiverRequest?.status === 'pending' && (
                          <div className="mt-1">
                            <Badge tone="warning">Waiver Pending</Badge>
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-medium text-[#171A21]">
                          {app.snapshot?.personalInfo?.fullName || app.user?.name}
                        </div>
                        <div className="text-xs text-[#687385]">{app.user?.email}</div>
                      </td>
                      <td className="px-4 py-3">{app.internship?.title}</td>
                      <td className="px-4 py-3 text-xs">
                        <div>{app.snapshot?.educationalInfo?.highestQualification}</div>
                        <div className="text-[#687385] truncate max-w-[180px]">
                          {app.snapshot?.educationalInfo?.collegeName}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <Badge>{app.paymentStatus}</Badge>
                      </td>
                      <td className="px-4 py-3 font-medium">
                        {app.assessmentSummary
                          ? `${app.assessmentSummary.score}/${app.assessmentSummary.totalMarks} (${app.assessmentSummary.percentage}%)`
                          : '—'}
                      </td>
                      <td className="px-4 py-3">
                        <Badge>{app.status}</Badge>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => openApplicationDetail(app._id)}
                        >
                          <Eye className="h-3.5 w-3.5" />
                          Review
                        </Button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination */}
        {meta.totalPages > 1 && (
          <div className="px-4 py-3 border-t border-[#E7EAF0] flex items-center justify-between text-xs text-[#687385]">
            <span>
              Page {meta.page} of {meta.totalPages} ({meta.total} total)
            </span>
            <div className="flex gap-2">
              <Button
                size="sm"
                variant="secondary"
                disabled={meta.page <= 1}
                onClick={() => setFilters((f) => ({ ...f, page: f.page - 1 }))}
              >
                Previous
              </Button>
              <Button
                size="sm"
                variant="secondary"
                disabled={meta.page >= meta.totalPages}
                onClick={() => setFilters((f) => ({ ...f, page: f.page + 1 }))}
              >
                Next
              </Button>
            </div>
          </div>
        )}
      </Card>

      {/* Review & Action Modal */}
      <Modal
        open={Boolean(detailModal || detailLoading)}
        onClose={() => setDetailModal(null)}
        title={
          detailModal
            ? `Review Application — ${detailModal.application.applicationId}`
            : 'Loading Application...'
        }
        maxWidth="max-w-3xl"
      >
        {detailLoading || !detailModal ? (
          <PageLoader label="Fetching candidate details..." />
        ) : (
          <div className="space-y-5 text-sm">
            {actionMessage && <Alert variant="info">{actionMessage}</Alert>}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 p-4 rounded-lg bg-[#F7F8FA] border border-[#E7EAF0]">
              <div className="space-y-1">
                <div className="text-xs font-semibold uppercase text-[#687385]">Candidate</div>
                <div className="font-semibold text-[#171A21]">
                  {detailModal.application.snapshot?.personalInfo?.fullName}
                </div>
                <div className="text-[#687385]">{detailModal.application.user?.email}</div>
                <div className="text-[#687385]">
                  {detailModal.application.snapshot?.personalInfo?.mobileNumber}
                </div>
                <div className="text-[#687385]">
                  {detailModal.application.snapshot?.educationalInfo?.highestQualification} &middot;{' '}
                  {detailModal.application.snapshot?.educationalInfo?.collegeName} (
                  {detailModal.application.snapshot?.educationalInfo?.cgpaOrPercentage})
                </div>
              </div>

              <div className="space-y-1">
                <div className="text-xs font-semibold uppercase text-[#687385]">
                  Role &amp; Links
                </div>
                <div className="font-semibold text-[#171A21]">
                  {detailModal.application.internship?.title}
                </div>
                <div className="text-xs text-[#687385]">
                  Skills:{' '}
                  {(detailModal.application.snapshot?.professionalInfo?.skills || []).join(', ')}
                </div>
                {detailModal.application.snapshot?.documents?.resume?.documentId && (
                  <a
                    href={getApiUrl(
                      `/candidate/documents/${detailModal.application.candidate._id}/${detailModal.application.snapshot.documents.resume.documentId}`
                    )}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-[#315EAA] hover:underline pt-1"
                  >
                    <FileText className="h-3.5 w-3.5" />
                    Open Protected Resume (PDF)
                  </a>
                )}
              </div>
            </div>

            {detailModal.application.feeWaiverRequest?.requested && (
              <div className="p-4 rounded-lg border border-[#FDE68A] bg-[#FFFBEB] space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-[#854D0E]">Fee Waiver Request</span>
                  <Badge>{detailModal.application.feeWaiverRequest.status}</Badge>
                </div>
                <p className="text-xs text-[#854D0E]">
                  {detailModal.application.feeWaiverRequest.reason}
                </p>
                {detailModal.application.feeWaiverRequest.status === 'pending' && (
                  <div className="flex gap-2 pt-1">
                    <Button
                      size="sm"
                      variant="success"
                      loading={savingAction}
                      onClick={() => handleWaiverDecision('approved')}
                    >
                      Approve Waiver &amp; Unlock Assessment
                    </Button>
                    <Button
                      size="sm"
                      variant="danger"
                      loading={savingAction}
                      onClick={() => handleWaiverDecision('rejected')}
                    >
                      Reject Waiver
                    </Button>
                  </div>
                )}
              </div>
            )}

            {detailModal.assessment && (
              <div className="p-4 rounded-lg border border-[#E7EAF0] space-y-1">
                <div className="text-xs font-semibold uppercase text-[#687385]">
                  Aptitude Result
                </div>
                <div className="text-base font-semibold text-[#171A21]">
                  Score: {detailModal.assessment.score}/{detailModal.assessment.totalMarks} (
                  {detailModal.assessment.percentage}%) &middot; Correct:{' '}
                  {detailModal.assessment.correctCount}, Incorrect:{' '}
                  {detailModal.assessment.incorrectCount}
                </div>
              </div>
            )}

            <form onSubmit={handleUpdateStatus} className="space-y-4 border-t border-[#E7EAF0] pt-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Select
                  label="Update Application Status"
                  value={statusForm.status}
                  onChange={(e) => setStatusForm((f) => ({ ...f, status: e.target.value }))}
                >
                  {APPLICATION_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </Select>
                <Input
                  label="Reason for Status Change"
                  placeholder="Optional audit note"
                  value={statusForm.reason}
                  onChange={(e) => setStatusForm((f) => ({ ...f, reason: e.target.value }))}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <Input
                  label="Interview Date & Time"
                  type="datetime-local"
                  value={statusForm.interviewDate}
                  onChange={(e) => setStatusForm((f) => ({ ...f, interviewDate: e.target.value }))}
                />
                <Select
                  label="Interview Mode"
                  value={statusForm.interviewMode}
                  onChange={(e) => setStatusForm((f) => ({ ...f, interviewMode: e.target.value }))}
                >
                  <option value="Video Call">Video Call</option>
                  <option value="Technical Panel">Technical Panel</option>
                  <option value="Phone">Phone</option>
                </Select>
                <Input
                  label="Meeting Link"
                  placeholder="https://meet.example/..."
                  value={statusForm.meetingLink}
                  onChange={(e) => setStatusForm((f) => ({ ...f, meetingLink: e.target.value }))}
                />
              </div>

              <Textarea
                label="Add Internal Admin Note"
                rows={2}
                placeholder="Internal evaluation comments (never shown to candidates)"
                value={statusForm.adminNote}
                onChange={(e) => setStatusForm((f) => ({ ...f, adminNote: e.target.value }))}
              />

              <div className="flex justify-end gap-2">
                <Button variant="secondary" onClick={() => setDetailModal(null)}>
                  Close
                </Button>
                <Button type="submit" loading={savingAction}>
                  Save Status &amp; Notify Candidate
                </Button>
              </div>
            </form>
          </div>
        )}
      </Modal>
    </div>
  );
}

export default AdminApplicationsPage;
