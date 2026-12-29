interface SkillChipProps {
  label: string;
  active?: boolean;
  onClick?: () => void;
  className?: string;
}

export function SkillChip({label, active = false, onClick, className = ''}: SkillChipProps) {
  const baseClasses = active
    ? 'bg-[#0B1D4D] text-white border border-[#0B1D4D]'
    : 'bg-[#EAF4FF] text-[#0B1D4D] border border-[#C9D6EA] hover:bg-[#DBEAFE]';

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        className={`inline-flex items-center rounded-full px-3 py-1 font-label text-xs font-medium transition-colors cursor-pointer ${baseClasses} ${className}`}
      >
        {label}
      </button>
    );
  }

  return (
    <span
      className={`inline-flex items-center rounded-full px-3 py-1 font-label text-xs font-medium ${baseClasses} ${className}`}
    >
      {label}
    </span>
  );
}
