export type AvatarSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl';

interface AvatarProps {
  name: string;
  src?: string;
  size?: AvatarSize;
  tone?: 'navy' | 'blue' | 'sky' | 'purple' | 'green';
  bordered?: boolean;
  className?: string;
}

const sizeClasses: Record<AvatarSize, string> = {
  xs: 'w-6 h-6 text-[10px]',
  sm: 'w-8 h-8 text-[11px]',
  md: 'w-9 h-9 text-xs',
  lg: 'w-10 h-10 text-xs',
  xl: 'w-14 h-14 text-base',
};

const toneClasses: Record<NonNullable<AvatarProps['tone']>, string> = {
  navy: 'bg-[#0B1D4D] text-white',
  blue: 'bg-[#1D4ED8] text-white',
  sky: 'bg-[#38BDF8] text-[#07122E]',
  purple: 'bg-[#6D28D9] text-white',
  green: 'bg-[#15803D] text-white',
};

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'VH';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function Avatar({
  name,
  src,
  size = 'md',
  tone = 'navy',
  bordered = true,
  className = '',
}: AvatarProps) {
  const borderClass = bordered ? 'border-2 border-white' : '';
  if (src) {
    return (
      <img
        src={src}
        alt={name}
        referrerPolicy="no-referrer"
        className={`rounded-full object-cover shrink-0 shadow-md ${sizeClasses[size]} ${borderClass} ${className}`}
      />
    );
  }
  return (
    <span
      aria-label={name}
      className={`inline-flex items-center justify-center rounded-full font-label font-semibold shrink-0 shadow-md ${sizeClasses[size]} ${toneClasses[tone]} ${borderClass} ${className}`}
    >
      {getInitials(name)}
    </span>
  );
}
