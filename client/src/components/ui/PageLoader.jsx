import { Loader2 } from 'lucide-react';

export function PageLoader({ label = 'Loading...' }) {
  return (
    <div className="min-h-[50vh] flex flex-col items-center justify-center gap-3 text-[#687385]">
      <Loader2 className="h-6 w-6 animate-spin text-[#315EAA]" />
      <p className="text-sm font-medium">{label}</p>
    </div>
  );
}

export default PageLoader;
