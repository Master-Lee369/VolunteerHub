export interface TabItem {
  id: string;
  label: string;
  badge?: number;
}

interface TabsProps {
  items: TabItem[];
  activeId: string;
  onChange: (id: string) => void;
  tone?: 'dark' | 'light';
  className?: string;
}

export function Tabs({items, activeId, onChange, tone = 'dark', className = ''}: TabsProps) {
  const containerClass =
    tone === 'dark'
      ? 'bg-white/[0.08] border border-white/15'
      : 'bg-[#EAF4FF] border border-[#C9D6EA]';

  return (
    <div
      role="tablist"
      className={`inline-flex items-center gap-1 rounded-full p-1 ${containerClass} ${className}`}
    >
      {items.map((item) => {
        const isActive = item.id === activeId;
        const activeClass =
          tone === 'dark'
            ? 'bg-white text-[#07122E] shadow-sm'
            : 'bg-[#0B1D4D] text-white shadow-sm';
        const inactiveClass =
          tone === 'dark'
            ? 'text-[#E2ECFF] hover:bg-white/10'
            : 'text-[#0B1D4D]/80 hover:bg-white/70';

        return (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => onChange(item.id)}
            className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 font-label text-xs font-semibold transition-colors cursor-pointer ${
              isActive ? activeClass : inactiveClass
            }`}
          >
            <span>{item.label}</span>
            {typeof item.badge === 'number' ? (
              <span
                className={`rounded-full px-1.5 py-0.5 font-mono text-[10px] ${
                  isActive
                    ? tone === 'dark'
                      ? 'bg-[#DBEAFE] text-[#1D4ED8]'
                      : 'bg-white/20 text-white'
                    : 'bg-[#1D4ED8]/20 text-[#38BDF8]'
                }`}
              >
                {item.badge}
              </span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}
