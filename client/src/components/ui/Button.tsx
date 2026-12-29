import type {ButtonHTMLAttributes, ReactNode} from 'react';

export type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger';
export type ButtonSize = 'sm' | 'md' | 'lg';
export type ButtonShape = 'pill' | 'rounded';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  shape?: ButtonShape;
  fullWidth?: boolean;
  children: ReactNode;
}

const variantClasses: Record<ButtonVariant, string> = {
  primary:
    'bg-white text-[#07122E] shadow-[0_12px_28px_-6px_rgba(255,255,255,0.28)] hover:bg-[#EAF4FF]',
  secondary:
    'bg-[#0B1D4D] text-white border border-white/25 hover:bg-[#1D4ED8] shadow-sm',
  outline:
    'bg-transparent text-white border border-white/30 hover:bg-white/10',
  ghost:
    'bg-transparent text-[#07122E] hover:bg-[#EAF4FF]',
  danger:
    'bg-[#FEE2E2] text-[#B91C1C] border border-[#FCA5A5]/60 hover:bg-[#FECACA]',
};

const sizeClasses: Record<ButtonSize, string> = {
  sm: 'px-4 py-1.5 text-xs',
  md: 'px-5 py-2.5 text-sm',
  lg: 'px-7 py-3.5 text-sm',
};

export function Button({
  variant = 'primary',
  size = 'md',
  shape = 'pill',
  fullWidth = false,
  className = '',
  type = 'button',
  children,
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={[
        'inline-flex items-center justify-center gap-2 font-label font-semibold transition-colors duration-150 ease-out focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#38BDF8] disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer',
        shape === 'pill' ? 'rounded-full' : 'rounded-xl',
        variantClasses[variant],
        sizeClasses[size],
        fullWidth ? 'w-full' : '',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
      {...props}
    >
      {children}
    </button>
  );
}
