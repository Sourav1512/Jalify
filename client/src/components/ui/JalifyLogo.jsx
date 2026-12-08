export function JalifyLogo({ showTagline = false, size = 'md' }) {
  const markSize = size === 'sm' ? 'h-7 w-7' : 'h-8 w-8';
  const textSize = size === 'sm' ? 'text-lg' : 'text-xl';

  return (
    <span className="inline-flex items-center gap-2.5 select-none">
      <svg
        className={`${markSize} shrink-0`}
        viewBox="0 0 36 36"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        <rect width="36" height="36" rx="8" fill="#315EAA" />
        <path
          d="M11 23.5C11 25.433 12.567 27 14.5 27C16.433 27 18 25.433 18 23.5V10.5H25"
          stroke="#FFFFFF"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="25" cy="17" r="2.25" fill="#EAF1FC" />
      </svg>
      <span className="flex flex-col leading-none">
        <span className={`${textSize} font-bold tracking-tight text-[#171A21]`}>Jalify</span>
        {showTagline && (
          <span className="mt-0.5 text-[11px] font-medium tracking-wide text-[#687385]">
            Learn. Build. Grow.
          </span>
        )}
      </span>
    </span>
  );
}

export default JalifyLogo;
