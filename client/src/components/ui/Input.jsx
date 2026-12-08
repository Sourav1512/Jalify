import { forwardRef } from 'react';

const baseFieldClass =
  'w-full rounded-lg border border-[#E7EAF0] bg-white px-3.5 py-2.5 text-sm text-[#171A21] placeholder:text-[#98A2B3] transition-colors focus:border-[#315EAA] focus:ring-2 focus:ring-[#EAF1FC] focus:outline-none disabled:bg-[#F7F8FA] disabled:text-[#687385]';

export const Input = forwardRef(function Input(
  { label, error, helper, required, id, className = '', ...props },
  ref
) {
  const fieldId = id || props.name;
  return (
    <div className="space-y-1.5">
      {label && (
        <label htmlFor={fieldId} className="block text-sm font-medium text-[#171A21]">
          {label}
          {required && <span className="ml-1 text-[#C81E1E]">*</span>}
        </label>
      )}
      <input
        ref={ref}
        id={fieldId}
        aria-invalid={Boolean(error)}
        className={`${baseFieldClass} ${error ? 'border-[#C81E1E] focus:border-[#C81E1E] focus:ring-[#FEF2F2]' : ''} ${className}`}
        {...props}
      />
      {helper && !error && <p className="text-xs text-[#687385]">{helper}</p>}
      {error && <p className="text-xs font-medium text-[#C81E1E]">{error}</p>}
    </div>
  );
});

export const Select = forwardRef(function Select(
  { label, error, helper, required, id, children, className = '', ...props },
  ref
) {
  const fieldId = id || props.name;
  return (
    <div className="space-y-1.5">
      {label && (
        <label htmlFor={fieldId} className="block text-sm font-medium text-[#171A21]">
          {label}
          {required && <span className="ml-1 text-[#C81E1E]">*</span>}
        </label>
      )}
      <select
        ref={ref}
        id={fieldId}
        aria-invalid={Boolean(error)}
        className={`${baseFieldClass} ${error ? 'border-[#C81E1E]' : ''} ${className}`}
        {...props}
      >
        {children}
      </select>
      {helper && !error && <p className="text-xs text-[#687385]">{helper}</p>}
      {error && <p className="text-xs font-medium text-[#C81E1E]">{error}</p>}
    </div>
  );
});

export const Textarea = forwardRef(function Textarea(
  { label, error, helper, required, id, rows = 4, className = '', ...props },
  ref
) {
  const fieldId = id || props.name;
  return (
    <div className="space-y-1.5">
      {label && (
        <label htmlFor={fieldId} className="block text-sm font-medium text-[#171A21]">
          {label}
          {required && <span className="ml-1 text-[#C81E1E]">*</span>}
        </label>
      )}
      <textarea
        ref={ref}
        id={fieldId}
        rows={rows}
        aria-invalid={Boolean(error)}
        className={`${baseFieldClass} ${error ? 'border-[#C81E1E]' : ''} ${className}`}
        {...props}
      />
      {helper && !error && <p className="text-xs text-[#687385]">{helper}</p>}
      {error && <p className="text-xs font-medium text-[#C81E1E]">{error}</p>}
    </div>
  );
});
