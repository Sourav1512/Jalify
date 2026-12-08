import { AlertCircle, CheckCircle2, Info, AlertTriangle } from 'lucide-react';

const STYLES = {
  info: {
    box: 'bg-[#EAF1FC] border-[#C9DBFA] text-[#1E3A6D]',
    Icon: Info,
  },
  success: {
    box: 'bg-[#ECFDF5] border-[#A7F3D0] text-[#0E5A3E]',
    Icon: CheckCircle2,
  },
  warning: {
    box: 'bg-[#FFFBEB] border-[#FDE68A] text-[#854D0E]',
    Icon: AlertTriangle,
  },
  error: {
    box: 'bg-[#FEF2F2] border-[#FECACA] text-[#991B1B]',
    Icon: AlertCircle,
  },
};

export function Alert({ variant = 'info', title, children, className = '' }) {
  const cfg = STYLES[variant] || STYLES.info;
  const Icon = cfg.Icon;
  return (
    <div
      role="alert"
      className={`flex items-start gap-3 rounded-lg border px-4 py-3 text-sm ${cfg.box} ${className}`}
    >
      <Icon className="h-4 w-4 mt-0.5 shrink-0" />
      <div className="space-y-0.5">
        {title && <div className="font-semibold">{title}</div>}
        <div>{children}</div>
      </div>
    </div>
  );
}

export default Alert;
