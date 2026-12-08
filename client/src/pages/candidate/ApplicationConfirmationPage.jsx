import { useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { CheckCircle2, ArrowRight, LayoutDashboard } from 'lucide-react';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { PageLoader } from '../../components/ui/PageLoader';
import api from '../../services/api';

export function ApplicationConfirmationPage() {
  const { applicationId } = useParams();
  const location = useLocation();
  const [application, setApplication] = useState(location.state?.application || null);
  const [loading, setLoading] = useState(!location.state?.application);

  useEffect(() => {
    if (application) return;
    let mounted = true;
    (async () => {
      try {
        const res = await api.get(`/applications/${applicationId}`);
        if (mounted) setApplication(res.data?.data?.application || null);
      } finally {
        if (mounted) setLoading(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, [application, applicationId]);

  if (loading) return <PageLoader label="Loading application confirmation..." />;

  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-6 py-12 space-y-6">
      <Card className="space-y-6 text-center">
        <div className="mx-auto h-12 w-12 rounded-full bg-[#ECFDF5] border border-[#A7F3D0] flex items-center justify-center text-[#16845B]">
          <CheckCircle2 className="h-6 w-6" />
        </div>

        <div className="space-y-1.5">
          <h1 className="text-2xl font-bold text-[#171A21]">Application Submitted</h1>
          <p className="text-sm text-[#687385]">
            A confirmation email has been queued for your registered address.
          </p>
        </div>

        <div className="bg-[#F7F8FA] border border-[#E7EAF0] rounded-lg p-5 text-left space-y-3 text-sm">
          <div className="flex justify-between gap-4">
            <span className="text-[#687385]">Application ID</span>
            <span className="font-mono font-semibold text-[#171A21]">
              {application?.applicationId || applicationId}
            </span>
          </div>
          {application?.internship?.title && (
            <div className="flex justify-between gap-4">
              <span className="text-[#687385]">Internship Role</span>
              <span className="font-medium text-[#171A21]">{application.internship.title}</span>
            </div>
          )}
          <div className="flex justify-between gap-4">
            <span className="text-[#687385]">Current Status</span>
            <Badge>{application?.status || 'Payment Pending'}</Badge>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-3 justify-center pt-2">
          <Link to={`/applications/${application?.applicationId || applicationId}`}>
            <Button className="w-full sm:w-auto">
              Proceed to ₹29 Assessment Fee &amp; Test
              <ArrowRight className="h-4 w-4" />
            </Button>
          </Link>
          <Link to="/dashboard">
            <Button variant="secondary" className="w-full sm:w-auto">
              <LayoutDashboard className="h-4 w-4" />
              Go to Dashboard
            </Button>
          </Link>
        </div>
      </Card>
    </div>
  );
}

export default ApplicationConfirmationPage;
