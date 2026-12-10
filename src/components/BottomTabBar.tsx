import { BarChart3, BookOpen, Compass, MessageSquareText, RotateCcw } from 'lucide-react';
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
    { id: 'roadmap', label: '首頁', icon: Compass },
    { id: 'vocabulary', label: '單字', icon: BookOpen },
    { id: 'phrases', label: '片語', icon: MessageSquareText },
    { id: 'review', label: '複習', icon: RotateCcw, badge: mistakeCount > 0 ? mistakeCount : undefined },
    { id: 'stats', label: '統計', icon: BarChart3 },
  ];

  const activeIndex = Math.max(
    0,
    tabs.findIndex((t) => t.id === activeView)
  );

  return (
    <div className="z-40 shrink-0 px-3 pt-1.5 pb-[calc(0.75rem+env(safe-area-inset-bottom))] bg-gradient-to-t from-[#F3F8FE] via-[#F3F8FE]/90 to-transparent">
      <nav
        aria-label="底部導覽列"
        className="rounded-[28px] bg-white/88 backdrop-blur-xl border border-white shadow-[0_12px_30px_-10px_rgba(30,64,175,0.2)] p-1.5"
      >
        <div className="relative grid grid-cols-5 h-[54px]">
          {/* Sliding Cerulean Pill Indicator */}
          <div
            aria-hidden="true"
            data-testid="tab-sliding-indicator"
            style={{ transform: `translate3d(${activeIndex * 100}%, 0, 0)` }}
            className="ef-spring-slider absolute inset-y-0 left-0 w-1/5 p-0.5 pointer-events-none"
          >
            <div className="w-full h-full rounded-[22px] bg-gradient-to-br from-[#3F84F6] to-[#2563EB] shadow-[0_6px_16px_-4px_rgba(37,99,235,0.48)]" />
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
                className={`ef-pressable relative z-10 flex flex-col items-center justify-center min-h-[48px] rounded-[22px] focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#2563EB] ${
                  isActive ? 'text-white' : 'text-[#5A708D] hover:text-[#132238]'
                }`}
              >
                <Icon
                  className={`w-[18px] h-[18px] transition-transform duration-300 [transition-timing-function:cubic-bezier(0.34,1.56,0.64,1)] ${
                    isActive ? '-translate-y-0.5 scale-105' : 'translate-y-0 scale-100'
                  }`}
                  strokeWidth={isActive ? 2.25 : 1.85}
                />
                <span className="mt-1 text-[15.5px] font-medium tracking-tight leading-none tabular-nums whitespace-nowrap">
                  {tab.label}
                  {tab.badge !== undefined ? ` (${tab.badge})` : ''}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
