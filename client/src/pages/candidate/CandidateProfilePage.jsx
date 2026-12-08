import { useEffect, useState } from 'react';
import { Card, CardHeader } from '../../components/ui/Card';
import { Input } from '../../components/ui/Input';
import { Button } from '../../components/ui/Button';
import { Alert } from '../../components/ui/Alert';
import { PageLoader } from '../../components/ui/PageLoader';
import api, { getApiErrorMessage } from '../../services/api';

export function CandidateProfilePage() {
  const [candidate, setCandidate] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState({ type: '', text: '' });

  useEffect(() => {
    (async () => {
      try {
        const res = await api.get('/candidate/profile');
        setCandidate(res.data?.data?.candidate || null);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setFeedback({ type: '', text: '' });
    try {
      const res = await api.put('/candidate/profile', {
        personalInfo: candidate.personalInfo,
      });
      setCandidate(res.data?.data?.candidate);
      setFeedback({ type: 'success', text: 'Profile saved successfully.' });
    } catch (err) {
      setFeedback({ type: 'error', text: getApiErrorMessage(err) });
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <PageLoader label="Loading profile..." />;
  if (!candidate) return <Alert variant="error">Could not load profile.</Alert>;

  const p = candidate.personalInfo || {};

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-[#171A21]">Candidate Profile</h1>

      {feedback.text && (
        <Alert variant={feedback.type === 'success' ? 'success' : 'error'}>{feedback.text}</Alert>
      )}

      <Card>
        <CardHeader
          title="Personal Information"
          subtitle={`Profile Completion: ${candidate.profileCompletion || 0}%`}
        />
        <form onSubmit={handleSave} className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4">
          <Input
            label="Full Name"
            value={p.fullName || ''}
            onChange={(e) =>
              setCandidate((c) => ({ ...c, personalInfo: { ...c.personalInfo, fullName: e.target.value } }))
            }
          />
          <Input label="Email" disabled value={p.email || ''} />
          <Input
            label="Mobile Number"
            value={p.mobileNumber || ''}
            onChange={(e) =>
              setCandidate((c) => ({
                ...c,
                personalInfo: { ...c.personalInfo, mobileNumber: e.target.value },
              }))
            }
          />
          <Input
            label="City"
            value={p.city || ''}
            onChange={(e) =>
              setCandidate((c) => ({ ...c, personalInfo: { ...c.personalInfo, city: e.target.value } }))
            }
          />
          <Input
            label="State"
            value={p.state || ''}
            onChange={(e) =>
              setCandidate((c) => ({ ...c, personalInfo: { ...c.personalInfo, state: e.target.value } }))
            }
          />
          <Input
            label="Country"
            value={p.country || ''}
            onChange={(e) =>
              setCandidate((c) => ({ ...c, personalInfo: { ...c.personalInfo, country: e.target.value } }))
            }
          />
          <div className="sm:col-span-2 pt-2">
            <Button type="submit" loading={saving}>
              Save Profile Changes
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
}

export default CandidateProfilePage;
