import React from 'react';
import {
  Camera,
  Clock,
  Home,
  IndianRupee,
  LogOut,
  Mic,
  PackageCheck,
  RotateCcw,
  TrendingUp,
} from 'lucide-react';
import { Logo } from './Logo';
import { useI18n } from '../i18n';
import { LANGUAGE_OPTIONS } from '../i18n/types';
import { AuthUser, LanguageCode, TabId, UserRole } from '../types';
import { getAllowedTabs } from '../lib/permissions';

interface SidebarNavProps {
  user: AuthUser;
  activeTab: TabId;
  onSelectTab: (tab: TabId) => void;
  onSwitchDemoRole: (role: UserRole) => void;
  onResetDemo: () => void;
  onExitDemoOrSignOut: () => void;
  onOpenVoice: () => void;
}

const TAB_ICONS: Record<TabId, React.FC<{ className?: string }>> = {
  home: Home,
  quality: Camera,
  prices: TrendingUp,
  sell: IndianRupee,
  queue: Clock,
  track: PackageCheck,
};

export const SidebarNav: React.FC<SidebarNavProps> = ({
  user,
  activeTab,
  onSelectTab,
  onSwitchDemoRole,
  onResetDemo,
  onExitDemoOrSignOut,
  onOpenVoice,
}) => {
  const { lang, setLang, t } = useI18n();
  const allowedTabs = getAllowedTabs(user.role);

  const roleLabel = user.role === 'officer' ? t.roleOfficer : t.roleFarmer;

  return (
    <aside
      aria-label="Primary sidebar navigation"
      className="hidden md:flex md:flex-col md:w-64 md:shrink-0 border-r min-h-screen sticky top-0 h-screen p-4 justify-between"
      style={{
        backgroundColor: 'var(--fs-card)',
        borderColor: 'var(--fs-border)',
      }}
    >
      <div className="space-y-4 overflow-y-auto">
        {/* Brand */}
        <div className="flex items-center gap-3 px-2 py-1">
          <Logo size={36} className="shrink-0" />
          <div className="min-w-0">
            <p className="text-[16px] font-semibold leading-tight truncate">{t.appName}</p>
            <p className="text-[12px] leading-tight truncate" style={{ color: 'var(--fs-text-muted)' }}>
              {t.tagline}
            </p>
          </div>
        </div>

        {/* Role & Profile Summary */}
        <div
          className="rounded-xl border p-3 space-y-2"
          style={{
            backgroundColor: 'var(--fs-card-muted)',
            borderColor: 'var(--fs-border)',
          }}
        >
          <div className="flex items-center justify-between gap-2">
            <span
              className="text-[12px] font-semibold px-2 py-0.5 rounded-xl"
              style={{
                backgroundColor: 'var(--fs-primary-soft)',
                color: 'var(--fs-primary)',
              }}
            >
              {roleLabel}
            </span>
            {user.isDemo && (
              <span
                className="text-[12px] font-semibold px-2 py-0.5 rounded-xl"
                style={{
                  backgroundColor: 'var(--fs-warning-soft)',
                  color: 'var(--fs-warning)',
                }}
              >
                {t.demoBadge}
              </span>
            )}
          </div>
          <div>
            <p className="text-[14px] font-semibold truncate">{user.name}</p>
            <p className="text-[12px] truncate" style={{ color: 'var(--fs-text-muted)' }}>
              {user.officerId
                ? `${user.officerId} · ${user.district || ''}`
                : `${user.village || ''}${user.district ? `, ${user.district}` : ''}`}
            </p>
          </div>

          {user.isDemo && (
            <div className="pt-2 border-t space-y-2" style={{ borderColor: 'var(--fs-border)' }}>
              <div className="grid grid-cols-2 gap-1.5">
                {(['farmer', 'officer'] as UserRole[]).map((r) => {
                  const active = user.role === r;
                  const lbl = r === 'farmer' ? t.roleFarmer : t.roleOfficer;
                  return (
                    <button
                      key={r}
                      type="button"
                      onClick={() => onSwitchDemoRole(r)}
                      className="fs-tap min-h-[44px] px-2 rounded-xl text-[12px] font-semibold cursor-pointer truncate"
                      style={{
                        backgroundColor: active ? 'var(--fs-primary)' : 'var(--fs-card)',
                        color: active ? '#ffffff' : 'var(--fs-text)',
                      }}
                    >
                      {lbl}
                    </button>
                  );
                })}
              </div>
              <button
                type="button"
                onClick={onResetDemo}
                className="fs-tap w-full min-h-[44px] rounded-xl border text-[12px] font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                style={{
                  backgroundColor: 'var(--fs-card)',
                  borderColor: 'var(--fs-border)',
                }}
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>{t.resetDemo}</span>
              </button>
            </div>
          )}
        </div>

        {/* Navigation Links */}
        <nav className="space-y-1">
          {allowedTabs.map((tabId) => {
            const Icon = TAB_ICONS[tabId];
            const active = activeTab === tabId;
            return (
              <button
                key={tabId}
                type="button"
                onClick={() => onSelectTab(tabId)}
                aria-current={active ? 'page' : undefined}
                className="fs-tap w-full min-h-[44px] px-3 rounded-xl text-[14px] font-semibold flex items-center gap-3 cursor-pointer"
                style={{
                  backgroundColor: active ? 'var(--fs-primary)' : 'transparent',
                  color: active ? '#ffffff' : 'var(--fs-text)',
                }}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{t.tabs[tabId]}</span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Bottom Controls: Voice, Language, Exit */}
      <div className="pt-4 border-t space-y-2" style={{ borderColor: 'var(--fs-border)' }}>
        <button
          type="button"
          onClick={onOpenVoice}
          className="fs-tap w-full min-h-[44px] px-3 rounded-xl border text-[14px] font-semibold flex items-center gap-2.5 cursor-pointer"
          style={{
            backgroundColor: 'var(--fs-card-muted)',
            borderColor: 'var(--fs-border)',
            color: 'var(--fs-primary)',
          }}
        >
          <Mic className="w-4 h-4 shrink-0" />
          <span className="truncate">{t.voice.title}</span>
        </button>

        <div className="flex items-center gap-2">
          <label className="sr-only" htmlFor="fasalsetu-sidebar-lang">
            Language
          </label>
          <select
            id="fasalsetu-sidebar-lang"
            value={lang}
            onChange={(e) => setLang(e.target.value as LanguageCode)}
            className="flex-1 min-h-[44px] rounded-xl border px-3 text-[12px] font-semibold cursor-pointer"
            style={{
              backgroundColor: 'var(--fs-card)',
              borderColor: 'var(--fs-border)',
              color: 'var(--fs-text)',
            }}
          >
            {LANGUAGE_OPTIONS.map((opt) => (
              <option key={opt.code} value={opt.code}>
                {opt.nativeLabel}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={onExitDemoOrSignOut}
            title={user.isDemo ? t.exitDemo : t.signOut}
            aria-label={user.isDemo ? t.exitDemo : t.signOut}
            className="fs-tap min-h-[44px] px-3 rounded-xl border text-[12px] font-semibold flex items-center gap-1.5 cursor-pointer shrink-0"
            style={{
              borderColor: 'var(--fs-border)',
              color: 'var(--fs-text-muted)',
            }}
          >
            <LogOut className="w-4 h-4" />
            <span>{user.isDemo ? t.exitDemo : t.signOut}</span>
          </button>
        </div>
      </div>
    </aside>
  );
};
