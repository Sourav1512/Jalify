const TONES = {
  neutral: 'bg-[#F7F8FA] text-[#687385] border-[#E7EAF0]',
  accent: 'bg-[#EAF1FC] text-[#315EAA] border-[#C9DBFA]',
  success: 'bg-[#ECFDF5] text-[#16845B] border-[#A7F3D0]',
  warning: 'bg-[#FFFBEB] text-[#B45309] border-[#FDE68A]',
  danger: 'bg-[#FEF2F2] text-[#C81E1E] border-[#FECACA]',
};

export function getStatusTone(status) {
  const s = String(status || '').toLowerCase();
  if (['selected', 'paid', 'waived', 'completed', 'shortlisted', 'approved', 'submitted', 'auto_submitted', 'active'].includes(s)) {
    return 'success';
  }
  if (['assessment pending', 'unlocked', 'in_progress', 'interview scheduled', 'under review', 'pending', 'scheduled'].includes(s)) {
    return 'accent';
  }
  if (['payment pending', 'unpaid', 'draft', 'on_hold', 'upcoming'].includes(s)) {
    return 'warning';
  }
  if (['rejected', 'failed', 'withdrawn', 'expired', 'locked', 'cancelled', 'closed'].includes(s)) {
    return 'danger';
  }
  return 'neutral';
}

export function Badge({ children, tone, className = '' }) {
  const resolvedTone = tone || getStatusTone(children);
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${
        TONES[resolvedTone] || TONES.neutral
      } ${className}`}
    >
      {children}
    </span>
  );
}

export default Badge;
