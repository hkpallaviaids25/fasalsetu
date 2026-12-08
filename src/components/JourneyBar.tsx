import React from 'react';
import {
  Camera,
  Check,
  Clock,
  IndianRupee,
  PackageCheck,
  TrendingUp,
  type LucideIcon,
} from 'lucide-react';
import { useI18n } from '../i18n';
import { TabId } from '../types';

const STEPS: { id: TabId; icon: LucideIcon }[] = [
  { id: 'quality', icon: Camera },
  { id: 'prices', icon: TrendingUp },
  { id: 'sell', icon: IndianRupee },
  { id: 'queue', icon: Clock },
  { id: 'track', icon: PackageCheck },
];

interface JourneyBarProps {
  activeTab: TabId;
  onSelect: (tab: TabId) => void;
}

export const JourneyBar: React.FC<JourneyBarProps> = ({ activeTab, onSelect }) => {
  const { t } = useI18n();
  const activeIndex = STEPS.findIndex((step) => step.id === activeTab);

  if (activeIndex < 0) return null;

  return (
    <nav aria-label="Selling journey" className="flex items-center justify-between gap-1 px-1 py-3">
      {STEPS.map((step, index) => {
        const Icon = step.icon;
        const done = index < activeIndex;
        const active = index === activeIndex;

        return (
          <React.Fragment key={step.id}>
            <button
              type="button"
              onClick={() => onSelect(step.id)}
              aria-current={active ? 'step' : undefined}
              className="fs-tap flex flex-col items-center gap-1 min-w-[52px] cursor-pointer"
            >
              <span
                className="w-10 h-10 rounded-full flex items-center justify-center transition-colors"
                style={{
                  backgroundColor: done
                    ? 'var(--fs-success)'
                    : active
                      ? 'var(--fs-primary)'
                      : 'var(--fs-card-muted)',
                  color: done || active ? '#fff' : 'var(--fs-text-muted)',
                  boxShadow: active ? '0 0 0 4px var(--fs-primary-soft)' : 'none',
                }}
              >
                {done ? <Check className="w-4 h-4" /> : <Icon className="w-4 h-4" />}
              </span>
              <span
                className="text-[11px] font-semibold"
                style={{ color: active ? 'var(--fs-primary)' : 'var(--fs-text-muted)' }}
              >
                {t.tabs[step.id]}
              </span>
            </button>
            {index < STEPS.length - 1 && (
              <span
                className="flex-1 h-0.5 rounded"
                style={{
                  backgroundColor: index < activeIndex ? 'var(--fs-success)' : 'var(--fs-border)',
                }}
                aria-hidden="true"
              />
            )}
          </React.Fragment>
        );
      })}
    </nav>
  );
};
