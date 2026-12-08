import { useCallback, useEffect, useState } from 'react';
import { Plus, Trash2, Edit3 } from 'lucide-react';
import { Card, CardHeader } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Input, Select, Textarea } from '../../components/ui/Input';
import { Modal } from '../../components/ui/Modal';
import { Alert } from '../../components/ui/Alert';
import { PageLoader } from '../../components/ui/PageLoader';
import api, { getApiErrorMessage } from '../../services/api';
import { ASSESSMENT_SECTIONS } from '@shared/constants.js';

const EMPTY_FORM = {
  questionText: '',
  option0: '',
  option1: '',
  option2: '',
  option3: '',
  correctOptionIndex: 0,
  category: ASSESSMENT_SECTIONS[0],
  difficulty: 'medium',
  marks: 1,
  isActive: true,
};

export function AdminQuestionsPage() {
  const [questions, setQuestions] = useState([]);
  const [counts, setCounts] = useState({});
  const [results, setResults] = useState([]);
  const [categoryFilter, setCategoryFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [qRes, rRes] = await Promise.all([
        api.get(`/admin/questions${categoryFilter ? `?category=${encodeURIComponent(categoryFilter)}` : ''}`),
        api.get('/admin/assessments/results'),
      ]);
      setQuestions(qRes.data?.data?.questions || []);
      setCounts(qRes.data?.data?.activeCountsBySection || {});
      setResults(rRes.data?.data?.results || []);
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [categoryFilter]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openNew = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setModalOpen(true);
  };

  const openEdit = (q) => {
    setEditingId(q._id);
    setForm({
      questionText: q.questionText,
      option0: q.options[0] || '',
      option1: q.options[1] || '',
      option2: q.options[2] || '',
      option3: q.options[3] || '',
      correctOptionIndex: q.correctOptionIndex ?? 0,
      category: q.category,
      difficulty: q.difficulty || 'medium',
      marks: q.marks || 1,
      isActive: q.isActive !== false,
    });
    setModalOpen(true);
  };

  const handleSaveQuestion = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const payload = {
        questionText: form.questionText,
        options: [form.option0, form.option1, form.option2, form.option3],
        correctOptionIndex: Number(form.correctOptionIndex),
        category: form.category,
        difficulty: form.difficulty,
        marks: Number(form.marks),
        isActive: form.isActive,
      };
      if (editingId) {
        await api.put(`/admin/questions/${editingId}`, payload);
      } else {
        await api.post('/admin/questions', payload);
      }
      setModalOpen(false);
      loadData();
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleDeactivate = async (id) => {
    try {
      await api.delete(`/admin/questions/${id}`);
      loadData();
    } catch (err) {
      setError(getApiErrorMessage(err));
    }
  };

  if (loading) return <PageLoader label="Loading question bank and results..." />;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#171A21]">Assessment Bank &amp; Results</h1>
          <p className="text-sm text-[#687385]">
            Manage section question pools (10 active questions minimum per section for a 40-question test).
          </p>
        </div>
        <Button onClick={openNew}>
          <Plus className="h-4 w-4" />
          Add Question
        </Button>
      </div>

      {error && <Alert variant="error">{error}</Alert>}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {ASSESSMENT_SECTIONS.map((sec) => {
          const count = counts[sec] || 0;
          return (
            <Card key={sec} padding="p-4">
              <div className="text-xs font-medium text-[#687385]">{sec}</div>
              <div className="mt-1 flex items-center justify-between">
                <span className="text-2xl font-bold text-[#171A21]">{count}</span>
                <Badge tone={count >= 10 ? 'success' : 'danger'}>
                  {count >= 10 ? 'Ready' : 'Below 10'}
                </Badge>
              </div>
            </Card>
          );
        })}
      </div>

      {/* Candidate Results */}
      <Card>
        <CardHeader title="Candidate Aptitude Results" />
        <div className="overflow-x-auto mt-3">
          <table className="w-full text-sm">
            <thead className="bg-[#F7F8FA] text-left text-xs uppercase text-[#687385]">
              <tr>
                <th className="px-4 py-2.5">Application ID</th>
                <th className="px-4 py-2.5">Candidate</th>
                <th className="px-4 py-2.5">Role</th>
                <th className="px-4 py-2.5">Score</th>
                <th className="px-4 py-2.5">Percentage</th>
                <th className="px-4 py-2.5">Submitted</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E7EAF0]">
              {results.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-6 text-center text-[#687385]">
                    No submitted assessments yet.
                  </td>
                </tr>
              ) : (
                results.map((r) => (
                  <tr key={r._id}>
                    <td className="px-4 py-2.5 font-mono text-xs font-semibold">{r.applicationId}</td>
                    <td className="px-4 py-2.5">{r.user?.name}</td>
                    <td className="px-4 py-2.5">{r.application?.internship?.title}</td>
                    <td className="px-4 py-2.5 font-semibold">
                      {r.score} / {r.totalMarks}
                    </td>
                    <td className="px-4 py-2.5">{r.percentage}%</td>
                    <td className="px-4 py-2.5 text-xs text-[#687385]">
                      {r.submittedAt ? new Date(r.submittedAt).toLocaleString() : '—'}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Question Bank */}
      <Card>
        <CardHeader
          title={`Question Bank (${questions.length})`}
          action={
            <Select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="h-9 py-1 text-xs"
            >
              <option value="">All Sections</option>
              {ASSESSMENT_SECTIONS.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </Select>
          }
        />

        <div className="divide-y divide-[#E7EAF0] mt-2">
          {questions.map((q) => (
            <div key={q._id} className="py-4 flex flex-wrap items-start justify-between gap-4">
              <div className="space-y-1.5 max-w-2xl">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone="accent">{q.category}</Badge>
                  <Badge tone="neutral">{q.difficulty}</Badge>
                  <Badge tone={q.isActive ? 'success' : 'danger'}>
                    {q.isActive ? 'Active' : 'Inactive'}
                  </Badge>
                </div>
                <p className="text-sm font-medium text-[#171A21]">{q.questionText}</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1 text-xs text-[#687385]">
                  {q.options.map((opt, idx) => (
                    <div
                      key={idx}
                      className={idx === q.correctOptionIndex ? 'font-semibold text-[#16845B]' : ''}
                    >
                      {String.fromCharCode(65 + idx)}. {opt}
                      {idx === q.correctOptionIndex ? ' (Correct)' : ''}
                    </div>
                  ))}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Button size="sm" variant="secondary" onClick={() => openEdit(q)}>
                  <Edit3 className="h-3.5 w-3.5" />
                  Edit
                </Button>
                {q.isActive && (
                  <Button size="sm" variant="ghost" onClick={() => handleDeactivate(q._id)}>
                    <Trash2 className="h-3.5 w-3.5 text-[#C81E1E]" />
                  </Button>
                )}
              </div>
            </div>
          ))}
        </div>
      </Card>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingId ? 'Edit Question' : 'Add Aptitude Question'}
      >
        <form onSubmit={handleSaveQuestion} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <Select
              label="Section"
              value={form.category}
              onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))}
            >
              {ASSESSMENT_SECTIONS.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </Select>
            <Select
              label="Difficulty"
              value={form.difficulty}
              onChange={(e) => setForm((f) => ({ ...f, difficulty: e.target.value }))}
            >
              <option value="easy">Easy</option>
              <option value="medium">Medium</option>
              <option value="hard">Hard</option>
            </Select>
          </div>

          <Textarea
            label="Question Text"
            required
            rows={3}
            value={form.questionText}
            onChange={(e) => setForm((f) => ({ ...f, questionText: e.target.value }))}
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input
              label="Option A"
              required
              value={form.option0}
              onChange={(e) => setForm((f) => ({ ...f, option0: e.target.value }))}
            />
            <Input
              label="Option B"
              required
              value={form.option1}
              onChange={(e) => setForm((f) => ({ ...f, option1: e.target.value }))}
            />
            <Input
              label="Option C"
              required
              value={form.option2}
              onChange={(e) => setForm((f) => ({ ...f, option2: e.target.value }))}
            />
            <Input
              label="Option D"
              required
              value={form.option3}
              onChange={(e) => setForm((f) => ({ ...f, option3: e.target.value }))}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Select
              label="Correct Option"
              value={form.correctOptionIndex}
              onChange={(e) => setForm((f) => ({ ...f, correctOptionIndex: Number(e.target.value) }))}
            >
              <option value={0}>Option A</option>
              <option value={1}>Option B</option>
              <option value={2}>Option C</option>
              <option value={3}>Option D</option>
            </Select>
            <Select
              label="Status"
              value={form.isActive ? 'active' : 'inactive'}
              onChange={(e) => setForm((f) => ({ ...f, isActive: e.target.value === 'active' }))}
            >
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </Select>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              Save Question
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export default AdminQuestionsPage;
