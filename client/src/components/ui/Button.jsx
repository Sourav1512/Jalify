import { Loader2 } from 'lucide-react';

const VARIANTS = {
  primary:
    'bg-[#315EAA] text-white border border-[#315EAA] hover:bg-[#264B8A] hover:border-[#264B8A] shadow-xs',
  secondary:
    'bg-white text-[#171A21] border border-[#E7EAF0] hover:bg-[#F7F8FA] hover:border-[#D5DBE5]',
  subtle:
    'bg-[#EAF1FC] text-[#315EAA] border border-[#C9DBFA] hover:bg-[#DCE8FA]',
  ghost:
    'bg-transparent text-[#687385] border border-transparent hover:bg-[#F7F8FA] hover:text-[#171A21]',
  danger:
    'bg-[#C81E1E] text-white border border-[#C81E1E] hover:bg-[#A51616]',
  success:
    'bg-[#16845B] text-white border border-[#16845B] hover:bg-[#126D4B]',
};

const SIZES = {
  sm: 'h-8 px-3 text-xs rounded-md',
  md: 'h-10 px-4 text-sm rounded-lg',
  lg: 'h-11 px-5 text-sm rounded-lg',
};

export function Button({
  children,
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled = false,
  className = '',
  type = 'button',
  ...props
}) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={`inline-flex items-center justify-center gap-2 font-medium transition-colors cursor-pointer disabled:opacity-55 disabled:cursor-not-allowed ${
        VARIANTS[variant] || VARIANTS.primary
      } ${SIZES[size] || SIZES.md} ${className}`}
      {...props}
    >
      {loading && <Loader2 className="h-4 w-4 animate-spin" />}
      {children}
    </button>
  );
}

export default Button;
