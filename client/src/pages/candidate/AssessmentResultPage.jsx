import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { CheckCircle2, Clock, Award, ArrowLeft } from 'lucide-react';
import { Card, CardHeader } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Alert } from '../../components/ui/Alert';
import { PageLoader } from '../../components/ui/PageLoader';
import api, { getApiErrorMessage } from '../../services/api';

function formatDuration(seconds = 0) {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins}m ${secs}s`;
}

export function AssessmentResultPage() {
  const { id } = useParams();
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    (async () => {
      try {
        const res = await api.get(`/assessments/${id}/result`);
        setResult(res.data?.data?.result || null);
      } catch (err) {
        setError(getApiErrorMessage(err));
      } finally {
        setLoading(false);
      }
    })();
  }, [id]);

  if (loading) return <PageLoader label="Loading assessment result..." />;
  if (error) return <Alert variant="error">{error}</Alert>;
  if (!result) return <Alert variant="error">Result not found.</Alert>;

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="flex items-center justify-between gap-3">
        <Link
          to="/dashboard"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#687385] hover:text-[#171A21]"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Candidate Dashboard
        </Link>
        <Badge tone="success">
          {result.status === 'auto_submitted' ? 'Auto-Submitted (Time Expired)' : 'Completed'}
        </Badge>
      </div>

      <Card className="space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E7EAF0] pb-5">
          <div className="space-y-1">
            <div className="font-mono text-xs font-semibold text-[#315EAA]">{result.applicationId}</div>
            <h1 className="text-2xl font-bold text-[#171A21]">Aptitude Assessment Result</h1>
            <p className="text-sm text-[#687385]">
              {result.candidateName} &middot; {result.internshipRole}
            </p>
          </div>
          <div className="text-right">
            <div className="text-3xl font-bold text-[#315EAA]">
              {result.score} / {result.totalMarks}
            </div>
            <div className="text-sm font-medium text-[#171A21]">{result.percentage}% Overall</div>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <div className="p-4 rounded-lg bg-[#ECFDF5] border border-[#A7F3D0]">
            <div className="text-xs font-medium text-[#0E5A3E]">Correct Answers</div>
            <div className="mt-1 text-2xl font-bold text-[#16845B]">{result.correctCount}</div>
          </div>
          <div className="p-4 rounded-lg bg-[#FEF2F2] border border-[#FECACA]">
            <div className="text-xs font-medium text-[#991B1B]">Incorrect Answers</div>
            <div className="mt-1 text-2xl font-bold text-[#C81E1E]">{result.incorrectCount}</div>
          </div>
          <div className="p-4 rounded-lg bg-[#F7F8FA] border border-[#E7EAF0]">
            <div className="text-xs font-medium text-[#687385]">Unanswered</div>
            <div className="mt-1 text-2xl font-bold text-[#171A21]">{result.unansweredCount}</div>
          </div>
          <div className="p-4 rounded-lg bg-[#EAF1FC] border border-[#C9DBFA]">
            <div className="text-xs font-medium text-[#1E3A6D] flex items-center gap-1">
              <Clock className="h-3.5 w-3.5" />
              Time Taken
            </div>
            <div className="mt-1 text-2xl font-bold text-[#315EAA]">
              {formatDuration(result.timeTakenSeconds)}
            </div>
          </div>
        </div>

        <div>
          <CardHeader title="Section Breakdown" />
          <div className="overflow-x-auto mt-3 border border-[#E7EAF0] rounded-lg">
            <table className="w-full text-sm">
              <thead className="bg-[#F7F8FA] text-left text-xs uppercase text-[#687385]">
                <tr>
                  <th className="px-4 py-2.5">Section</th>
                  <th className="px-4 py-2.5 text-right">Total</th>
                  <th className="px-4 py-2.5 text-right">Correct</th>
                  <th className="px-4 py-2.5 text-right">Incorrect</th>
                  <th className="px-4 py-2.5 text-right">Unanswered</th>
                  <th className="px-4 py-2.5 text-right">Score</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E7EAF0]">
                {Object.entries(result.sectionBreakdown || {}).map(([section, stats]) => (
                  <tr key={section}>
                    <td className="px-4 py-2.5 font-medium text-[#171A21]">{section}</td>
                    <td className="px-4 py-2.5 text-right">{stats.total}</td>
                    <td className="px-4 py-2.5 text-right text-[#16845B] font-medium">
                      {stats.correct}
                    </td>
                    <td className="px-4 py-2.5 text-right text-[#C81E1E]">{stats.incorrect}</td>
                    <td className="px-4 py-2.5 text-right text-[#687385]">{stats.unanswered}</td>
                    <td className="px-4 py-2.5 text-right font-semibold">{stats.score}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <Alert variant="info" title="Next Steps">
          Your assessment score has been recorded with your application ({result.applicationId}).
          Shortlisting and interview decisions are made independently by the Jalify review team after
          evaluating your overall profile, projects, and aptitude performance.
        </Alert>

        <div className="flex justify-end">
          <Link to={`/applications/${result.applicationId}`}>
            <Button variant="secondary">
              <Award className="h-4 w-4" />
              View Application Status
            </Button>
          </Link>
        </div>
      </Card>
    </div>
  );
}

export default AssessmentResultPage;
