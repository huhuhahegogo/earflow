import { BarChart3, BookOpen, Compass, RotateCcw } from 'lucide-react';
import type { AppView } from '../types/learning';

interface BottomTabBarProps {
  activeView: AppView;
  mistakeCount: number;
  onNavigate: (view: AppView) => void;
}

export function BottomTabBar({ activeView, mistakeCount, onNavigate }: BottomTabBarProps) {
  const tabs: {
    id: Exclude<AppView, 'lesson'>;
    label: string;
    icon: typeof Compass;
    badge?: number;
  }[] = [
    { id: 'roadmap', label: '路線', icon: Compass },
    { id: 'vocabulary', label: '單字', icon: BookOpen },
    { id: 'review', label: '複習', icon: RotateCcw, badge: mistakeCount > 0 ? mistakeCount : undefined },
    { id: 'stats', label: '統計', icon: BarChart3 },
  ];

  const activeIndex = Math.max(
    0,
    tabs.findIndex((t) => t.id === activeView)
  );

  return (
    <nav
      aria-label="底部導覽列"
      className="z-40 bg-white/95 backdrop-blur-md border-t border-[#E5E7EB] shrink-0"
    >
      <div className="relative grid grid-cols-4 h-16">
        {/* Sliding Pill Indicator */}
        <div
          aria-hidden="true"
          data-testid="tab-sliding-indicator"
          style={{ transform: `translate3d(${activeIndex * 100}%, 0, 0)` }}
          className="ef-spring-slider absolute top-0 left-0 w-1/4 h-full pointer-events-none flex flex-col items-center"
        >
          <span className="w-8 h-0.5 rounded-full bg-[#2563EB]" />
          <span className="mt-1.5 w-[calc(100%-16px)] h-[calc(100%-14px)] rounded-[12px] bg-[#EFF6FF]/85 border border-[#DBEAFE]/70" />
        </div>

        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeView === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onNavigate(tab.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`ef-pressable relative z-10 flex flex-col items-center justify-center min-h-[48px] rounded-[12px] focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#2563EB] ${
                isActive ? 'text-[#2563EB]' : 'text-[#6B7280] hover:text-[#111827]'
              }`}
            >
              <Icon
                className={`w-5 h-5 transition-transform duration-300 [transition-timing-function:cubic-bezier(0.34,1.56,0.64,1)] ${
                  isActive ? '-translate-y-0.5 scale-105' : 'translate-y-0 scale-100'
                }`}
                strokeWidth={isActive ? 2.3 : 1.8}
              />
              <span className="mt-1 text-[11px] font-medium tracking-tight leading-none tabular-nums">
                {tab.label}
                {tab.badge !== undefined ? ` (${tab.badge})` : ''}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
