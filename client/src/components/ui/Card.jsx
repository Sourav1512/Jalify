export function Card({ children, className = '', padding = 'p-6' }) {
  return (
    <div className={`jalify-card ${padding} ${className}`}>
      {children}
    </div>
  );
}

export function CardHeader({ title, subtitle, action, className = '' }) {
  return (
    <div className={`flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-[#E7EAF0] ${className}`}>
      <div>
        <h3 className="text-base font-semibold text-[#171A21]">{title}</h3>
        {subtitle && <p className="mt-0.5 text-sm text-[#687385]">{subtitle}</p>}
      </div>
      {action && <div>{action}</div>}
    </div>
  );
}

export default Card;
