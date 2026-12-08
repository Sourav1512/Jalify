import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  Clock,
  Flag,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  AlertTriangle,
  Maximize2,
} from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Modal } from '../../components/ui/Modal';
import { Alert } from '../../components/ui/Alert';
import { JalifyLogo } from '../../components/ui/JalifyLogo';
import { PageLoader } from '../../components/ui/PageLoader';
import { useAuth } from '../../context/AuthContext';
import api, { getApiErrorMessage } from '../../services/api';

function formatTimer(totalSec) {
  const safe = Math.max(0, Number(totalSec) || 0);
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function getPaletteStyle(q, isCurrent) {
  const answered = q.selectedIndex !== null && q.selectedIndex !== undefined;
  const marked = Boolean(q.markedForReview);
  const visited = Boolean(q.visited);

  let base = 'bg-white text-[#687385] border-[#E7EAF0]'; // Not visited
  if (answered && marked) {
    base = 'bg-[#EAF1FC] text-[#315EAA] border-[#315EAA] ring-1 ring-[#B45309]';
  } else if (marked) {
    base = 'bg-[#FFFBEB] text-[#B45309] border-[#FDE68A]';
  } else if (answered) {
    base = 'bg-[#ECFDF5] text-[#16845B] border-[#A7F3D0]';
  } else if (visited) {
    base = 'bg-[#FEF2F2] text-[#C81E1E] border-[#FECACA]';
  }

  return `${base} ${isCurrent ? 'ring-2 ring-[#315EAA] ring-offset-1 font-bold' : 'font-medium'}`;
}

export function AssessmentExamPage() {
  const { id: assessmentId } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();

  const [assessment, setAssessment] = useState(null);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [remainingSeconds, setRemainingSeconds] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [saveState, setSaveState] = useState('Saved');
  const [submitModalOpen, setSubmitModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [deterrentNotice, setDeterrentNotice] = useState('');

  const autoSubmitTriggered = useRef(false);

  const loadSession = useCallback(async () => {
    try {
      const res = await api.get(`/assessments/${assessmentId}/questions`);
      const data = res.data?.data?.assessment;
      setAssessment(data);
      setRemainingSeconds(data.remainingSeconds);
    } catch (err) {
      const code = err.response?.data?.code;
      if (code === 'ASSESSMENT_ALREADY_SUBMITTED' || code === 'ASSESSMENT_EXPIRED') {
        navigate(`/assessment/${assessmentId}/result`, { replace: true });
        return;
      }
      setError(getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [assessmentId, navigate]);

  useEffect(() => {
    loadSession();
  }, [loadSession]);

  const handleFinalSubmit = useCallback(async () => {
    if (submitting) return;
    setSubmitting(true);
    try {
      await api.post(`/assessments/${assessmentId}/submit`);
      navigate(`/assessment/${assessmentId}/result`, { replace: true });
    } catch (err) {
      setError(getApiErrorMessage(err));
      setSubmitting(false);
    }
  }, [assessmentId, navigate, submitting]);

  // Server-authoritative countdown tick + auto-submit
  useEffect(() => {
    if (!assessment || assessment.status !== 'in_progress') return;
    const timer = setInterval(() => {
      setRemainingSeconds((prev) => {
        if (prev <= 1) {
          if (!autoSubmitTriggered.current) {
            autoSubmitTriggered.current = true;
            handleFinalSubmit();
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [assessment, handleFinalSubmit]);

  // Integrity deterrent: tab switch visibility warning
  useEffect(() => {
    if (!assessment) return;
    const onVisibilityChange = () => {
      if (document.hidden) {
        setDeterrentNotice(
          'Tab switch detected and logged. Staying focused on this assessment window is recommended.'
        );
        api
          .put(`/assessments/${assessmentId}/answers`, { deterrentEvent: 'tab_switch' })
          .catch(() => {});
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => document.removeEventListener('visibilitychange', onVisibilityChange);
  }, [assessment, assessmentId]);

  const syncQuestionToServer = async (q, extra = {}) => {
    setSaveState('Saving...');
    try {
      const res = await api.put(`/assessments/${assessmentId}/answers`, {
        questionId: q.questionId,
        selectedDisplayIndex: extra.selectedIndex !== undefined ? extra.selectedIndex : q.selectedIndex,
        markedForReview:
          extra.markedForReview !== undefined ? extra.markedForReview : q.markedForReview,
        visited: true,
      });
      if (res.data?.data?.autoSubmitted) {
        navigate(`/assessment/${assessmentId}/result`, { replace: true });
        return;
      }
      if (typeof res.data?.data?.remainingSeconds === 'number') {
        setRemainingSeconds(res.data.data.remainingSeconds);
      }
      setSaveState('Saved');
    } catch {
      setSaveState('Sync pending — retrying on next action');
    }
  };

  const selectOption = (displayIdx) => {
    const questions = [...assessment.questions];
    const target = { ...questions[currentIdx], selectedIndex: displayIdx, visited: true };
    questions[currentIdx] = target;
    setAssessment((prev) => ({ ...prev, questions }));
    syncQuestionToServer(target, { selectedIndex: displayIdx });
  };

  const toggleMarkForReview = () => {
    const questions = [...assessment.questions];
    const nextMarked = !questions[currentIdx].markedForReview;
    const target = { ...questions[currentIdx], markedForReview: nextMarked, visited: true };
    questions[currentIdx] = target;
    setAssessment((prev) => ({ ...prev, questions }));
    syncQuestionToServer(target, { markedForReview: nextMarked });
  };

  const clearResponse = () => {
    const questions = [...assessment.questions];
    const target = { ...questions[currentIdx], selectedIndex: null, visited: true };
    questions[currentIdx] = target;
    setAssessment((prev) => ({ ...prev, questions }));
    syncQuestionToServer(target, { selectedIndex: null });
  };

  const goToQuestion = (nextIdx) => {
    if (!assessment) return;
    const clamped = Math.max(0, Math.min(assessment.questions.length - 1, nextIdx));
    const questions = [...assessment.questions];
    const target = { ...questions[clamped], visited: true };
    questions[clamped] = target;
    setAssessment((prev) => ({ ...prev, questions }));
    setCurrentIdx(clamped);
    syncQuestionToServer(target);
  };

  const requestFullscreen = () => {
    document.documentElement.requestFullscreen?.().catch(() => {});
  };

  if (loading) return <PageLoader label="Loading aptitude assessment..." />;
  if (error) {
    return (
      <div className="max-w-xl mx-auto px-4 py-12 space-y-4">
        <Alert variant="error">{error}</Alert>
        <Button onClick={() => navigate('/dashboard')}>Return to Dashboard</Button>
      </div>
    );
  }
  if (!assessment) return null;

  const questions = assessment.questions || [];
  const currentQ = questions[currentIdx];
  const answeredCount = questions.filter((q) => q.selectedIndex !== null && q.selectedIndex !== undefined).length;
  const markedCount = questions.filter((q) => q.markedForReview).length;
  const unansweredCount = questions.length - answeredCount;
  const lowTime = remainingSeconds <= 300;

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F8FA] text-[#171A21]">
      {/* Distraction-free Assessment Top Bar */}
      <header className="sticky top-0 z-30 border-b border-[#E7EAF0] bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <JalifyLogo size="sm" />
            <div className="hidden md:block border-l border-[#E7EAF0] pl-4 text-xs">
              <div className="font-semibold text-[#171A21]">{user?.name}</div>
              <div className="font-mono text-[#687385]">{assessment.applicationId}</div>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <span className="hidden sm:inline text-xs text-[#687385]">{saveState}</span>

            <div
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg border font-mono text-sm font-semibold ${
                lowTime
                  ? 'bg-[#FEF2F2] border-[#FECACA] text-[#C81E1E]'
                  : 'bg-[#EAF1FC] border-[#C9DBFA] text-[#315EAA]'
              }`}
            >
              <Clock className="h-4 w-4" />
              <span>{formatTimer(remainingSeconds)}</span>
            </div>

            <button
              type="button"
              onClick={requestFullscreen}
              title="Enter fullscreen"
              className="hidden sm:inline-flex p-2 rounded-lg border border-[#E7EAF0] text-[#687385] hover:text-[#171A21]"
            >
              <Maximize2 className="h-4 w-4" />
            </button>

            <Button size="sm" variant="primary" onClick={() => setSubmitModalOpen(true)}>
              Submit Test
            </Button>
          </div>
        </div>
      </header>

      <div className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 space-y-4">
        {deterrentNotice && (
          <Alert variant="warning">
            <div className="flex items-center justify-between gap-2">
              <span>{deterrentNotice}</span>
              <button
                type="button"
                onClick={() => setDeterrentNotice('')}
                className="text-xs underline shrink-0"
              >
                Dismiss
              </button>
            </div>
          </Alert>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Question Workspace */}
          <div className="lg:col-span-8 jalify-card p-6 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-[#E7EAF0]">
              <div className="flex items-center gap-2">
                <span className="text-sm font-semibold text-[#171A21]">
                  Question {currentIdx + 1} of {questions.length}
                </span>
                <Badge tone="accent">{currentQ.category}</Badge>
              </div>
              <span className="text-xs text-[#687385]">1 Mark &middot; No Negative Marking</span>
            </div>

            <div className="text-base sm:text-lg font-medium text-[#171A21] leading-relaxed">
              {currentQ.questionText}
            </div>

            <div className="space-y-2.5">
              {currentQ.options.map((opt) => {
                const selected = currentQ.selectedIndex === opt.index;
                return (
                  <button
                    key={opt.index}
                    type="button"
                    onClick={() => selectOption(opt.index)}
                    className={`w-full text-left px-4 py-3.5 rounded-lg border text-sm flex items-start gap-3 transition-colors cursor-pointer ${
                      selected
                        ? 'bg-[#EAF1FC] border-[#315EAA] text-[#171A21] font-medium'
                        : 'bg-white border-[#E7EAF0] text-[#171A21] hover:bg-[#F7F8FA]'
                    }`}
                  >
                    <span
                      className={`mt-0.5 h-4 w-4 rounded-full border flex items-center justify-center shrink-0 ${
                        selected ? 'border-[#315EAA] bg-[#315EAA]' : 'border-[#98A2B3]'
                      }`}
                    >
                      {selected && <span className="h-1.5 w-1.5 rounded-full bg-white" />}
                    </span>
                    <span>{opt.text}</span>
                  </button>
                );
              })}
            </div>

            <div className="pt-4 border-t border-[#E7EAF0] flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={currentIdx === 0}
                  onClick={() => goToQuestion(currentIdx - 1)}
                >
                  <ChevronLeft className="h-4 w-4" />
                  Previous
                </Button>
                <Button variant="ghost" size="sm" onClick={clearResponse}>
                  Clear Response
                </Button>
                <Button
                  variant={currentQ.markedForReview ? 'subtle' : 'secondary'}
                  size="sm"
                  onClick={toggleMarkForReview}
                >
                  <Flag className="h-3.5 w-3.5" />
                  {currentQ.markedForReview ? 'Marked for Review' : 'Mark for Review'}
                </Button>
              </div>

              <div>
                {currentIdx < questions.length - 1 ? (
                  <Button onClick={() => goToQuestion(currentIdx + 1)}>
                    Save &amp; Next
                    <ChevronRight className="h-4 w-4" />
                  </Button>
                ) : (
                  <Button variant="success" onClick={() => setSubmitModalOpen(true)}>
                    Review &amp; Submit
                    <CheckCircle2 className="h-4 w-4" />
                  </Button>
                )}
              </div>
            </div>
          </div>

          {/* Question Navigation Palette */}
          <aside className="lg:col-span-4 jalify-card p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-[#171A21]">Question Palette</h2>
              <span className="text-xs text-[#687385]">
                {answeredCount}/{questions.length} Answered
              </span>
            </div>

            <div className="grid grid-cols-5 sm:grid-cols-8 lg:grid-cols-5 gap-2">
              {questions.map((q, idx) => (
                <button
                  key={q.questionId}
                  type="button"
                  onClick={() => goToQuestion(idx)}
                  className={`h-9 rounded-md border text-xs transition-colors cursor-pointer ${getPaletteStyle(
                    q,
                    idx === currentIdx
                  )}`}
                >
                  {idx + 1}
                </button>
              ))}
            </div>

            <div className="pt-3 border-t border-[#E7EAF0] grid grid-cols-2 gap-2 text-xs text-[#687385]">
              <div className="flex items-center gap-2">
                <span className="h-3 w-3 rounded border border-[#E7EAF0] bg-white" />
                <span>Not visited</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="h-3 w-3 rounded border border-[#FECACA] bg-[#FEF2F2]" />
                <span>Visited</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="h-3 w-3 rounded border border-[#A7F3D0] bg-[#ECFDF5]" />
                <span>Answered ({answeredCount})</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="h-3 w-3 rounded border border-[#FDE68A] bg-[#FFFBEB]" />
                <span>Review ({markedCount})</span>
              </div>
              <div className="col-span-2 flex items-center gap-2">
                <span className="h-3 w-3 rounded border border-[#315EAA] ring-1 ring-[#B45309] bg-[#EAF1FC]" />
                <span>Answered &amp; marked for review</span>
              </div>
            </div>
          </aside>
        </div>
      </div>

      {/* Confirm Submit Modal */}
      <Modal
        open={submitModalOpen}
        onClose={() => setSubmitModalOpen(false)}
        title="Submit Aptitude Assessment"
      >
        <div className="space-y-4">
          <div className="flex items-start gap-3 text-sm text-[#171A21]">
            <AlertTriangle className="h-5 w-5 text-[#B45309] shrink-0 mt-0.5" />
            <p>
              Once submitted, you cannot modify your answers or restart this attempt. Please review
              your progress below:
            </p>
          </div>

          <div className="grid grid-cols-3 gap-3 text-center">
            <div className="p-3 rounded-lg bg-[#ECFDF5] border border-[#A7F3D0]">
              <div className="text-lg font-bold text-[#16845B]">{answeredCount}</div>
              <div className="text-xs text-[#0E5A3E]">Answered</div>
            </div>
            <div className="p-3 rounded-lg bg-[#F7F8FA] border border-[#E7EAF0]">
              <div className="text-lg font-bold text-[#171A21]">{unansweredCount}</div>
              <div className="text-xs text-[#687385]">Unanswered</div>
            </div>
            <div className="p-3 rounded-lg bg-[#FFFBEB] border border-[#FDE68A]">
              <div className="text-lg font-bold text-[#B45309]">{markedCount}</div>
              <div className="text-xs text-[#854D0E]">Marked</div>
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <Button variant="secondary" onClick={() => setSubmitModalOpen(false)}>
              Continue Test
            </Button>
            <Button variant="primary" loading={submitting} onClick={handleFinalSubmit}>
              Confirm Final Submit
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

export default AssessmentExamPage;
