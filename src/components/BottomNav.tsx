import React from 'react';
import {
  Camera,
  Clock,
  Home,
  IndianRupee,
  PackageCheck,
  TrendingUp,
} from 'lucide-react';
import { useI18n } from '../i18n';
import { TabId, UserRole } from '../types';
import { getAllowedTabs } from '../lib/permissions';

interface BottomNavProps {
  role: UserRole;
  activeTab: TabId;
  onSelectTab: (tab: TabId) => void;
}

const TAB_ICONS: Record<TabId, React.FC<{ className?: string }>> = {
  home: Home,
  quality: Camera,
  prices: TrendingUp,
  sell: IndianRupee,
  queue: Clock,
  track: PackageCheck,
};

export const BottomNav: React.FC<BottomNavProps> = ({ role, activeTab, onSelectTab }) => {
  const { t } = useI18n();
  const allowedTabs = getAllowedTabs(role);

  const gridColsClass =
    allowedTabs.length <= 4 ? 'grid-cols-4' : allowedTabs.length === 5 ? 'grid-cols-5' : 'grid-cols-6';

  return (
    <nav
      aria-label="Mobile bottom navigation"
      className="md:hidden fixed bottom-0 left-0 right-0 z-40 border-t no-print"
      style={{
        backgroundColor: 'var(--fs-card)',
        borderColor: 'var(--fs-border)',
      }}
    >
      <div className={`grid ${gridColsClass} items-center h-[60px] px-1`}>
        {allowedTabs.map((id) => {
          const Icon = TAB_ICONS[id];
          const active = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => onSelectTab(id)}
              aria-current={active ? 'page' : undefined}
              className="fs-tap min-h-[48px] flex flex-col items-center justify-center gap-0.5 rounded-xl cursor-pointer px-1"
              style={{
                color: active ? 'var(--fs-primary)' : 'var(--fs-text-muted)',
                backgroundColor: active ? 'var(--fs-primary-soft)' : 'transparent',
              }}
            >
              <Icon className="w-[18px] h-[18px]" />
              <span className="text-[12px] font-semibold leading-none truncate max-w-full">
                {t.tabs[id]}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
