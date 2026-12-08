import { useEffect, useState } from 'react';
import { Card } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Input, Select } from '../../components/ui/Input';
import { Alert } from '../../components/ui/Alert';
import { PageLoader } from '../../components/ui/PageLoader';
import api, { getApiErrorMessage } from '../../services/api';

export function AdminPaymentsPage() {
  const [payments, setPayments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [search, setSearch] = useState('');

  useEffect(() => {
    let mounted = true;
    (async () => {
      setLoading(true);
      try {
        const params = new URLSearchParams();
        if (statusFilter) params.set('status', statusFilter);
        if (search) params.set('search', search);
        const res = await api.get(`/admin/payments?${params.toString()}`);
        if (mounted) setPayments(res.data?.data?.payments || []);
      } catch (err) {
        if (mounted) setError(getApiErrorMessage(err));
      } finally {
        if (mounted) setLoading(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, [statusFilter, search]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#171A21]">Payment Monitoring &amp; Reconciliation</h1>
        <p className="text-sm text-[#687385]">
          Only server-verified Razorpay signatures, webhooks, or audited waivers unlock assessments.
        </p>
      </div>

      {error && <Alert variant="error">{error}</Alert>}

      <Card padding="p-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Input
            placeholder="Search by Application ID, Order ID, or Payment ID..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="">All Payment Statuses</option>
            <option value="paid">Paid</option>
            <option value="waived">Waived</option>
            <option value="created">Created (Pending)</option>
            <option value="failed">Failed</option>
          </Select>
        </div>
      </Card>

      <Card padding="p-0" className="overflow-hidden">
        {loading ? (
          <PageLoader label="Loading payments..." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-[#F7F8FA] text-left text-xs uppercase text-[#687385] border-b border-[#E7EAF0]">
                <tr>
                  <th className="px-4 py-3">Application ID</th>
                  <th className="px-4 py-3">Candidate</th>
                  <th className="px-4 py-3">Amount</th>
                  <th className="px-4 py-3">Order / Transaction ID</th>
                  <th className="px-4 py-3">Verified Via</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E7EAF0]">
                {payments.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-8 text-center text-[#687385]">
                      No payment records found.
                    </td>
                  </tr>
                ) : (
                  payments.map((p) => (
                    <tr key={p._id} className="hover:bg-[#F7F8FA]">
                      <td className="px-4 py-3 font-mono text-xs font-semibold">
                        {p.applicationId}
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-medium text-[#171A21]">{p.user?.name}</div>
                        <div className="text-xs text-[#687385]">{p.user?.email}</div>
                      </td>
                      <td className="px-4 py-3 font-medium">₹{p.amountINR}</td>
                      <td className="px-4 py-3 text-xs font-mono">
                        <div>{p.razorpayOrderId || '—'}</div>
                        <div className="text-[#687385]">{p.razorpayPaymentId || ''}</div>
                      </td>
                      <td className="px-4 py-3 text-xs text-[#687385]">
                        {p.verifiedVia || '—'}
                      </td>
                      <td className="px-4 py-3">
                        <Badge>{p.status}</Badge>
                      </td>
                      <td className="px-4 py-3 text-xs text-[#687385]">
                        {new Date(p.verifiedAt || p.createdAt).toLocaleString()}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}

export default AdminPaymentsPage;
