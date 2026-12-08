import React, { useState } from 'react';
import { Download, LogOut, Mic, RotateCcw } from 'lucide-react';
import { Logo } from './Logo';
import { useI18n } from '../i18n';
import { LANGUAGE_OPTIONS } from '../i18n/types';
import { AuthUser, LanguageCode, TabId, UserRole } from '../types';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface HeaderProps {
  user: AuthUser;
  activeTab: TabId;
  onOpenVoice: () => void;
  onSwitchDemoRole: (role: UserRole) => void;
  onResetDemo: () => void;
  onExitDemoOrSignOut: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  user,
  activeTab,
  onOpenVoice,
  onSwitchDemoRole,
  onResetDemo,
  onExitDemoOrSignOut,
}) => {
  const { lang, setLang, t } = useI18n();
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIosGuide, setShowIosGuide] = useState(false);

  const subtitle = t.subtitles[activeTab] || t.tagline;

  return (
    <>
      <header
        className="md:hidden sticky top-0 z-30 border-b"
        style={{
          backgroundColor: 'var(--fs-bg)',
          borderColor: 'var(--fs-border)',
        }}
      >
        <div className="flex items-center justify-between gap-2 px-4 py-2">
          <div className="flex items-center gap-2 min-w-0">
            <Logo size={36} className="shrink-0" />
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <h1 className="text-[16px] font-semibold leading-tight truncate">{t.appName}</h1>
                {user.isDemo && (
                  <span
                    className="text-[12px] font-semibold px-1.5 py-0.5 rounded-xl shrink-0"
                    style={{
                      backgroundColor: 'var(--fs-warning-soft)',
                      color: 'var(--fs-warning)',
                    }}
                  >
                    {t.demoBadge}
                  </span>
                )}
              </div>
              <p className="text-[12px] leading-tight truncate" style={{ color: 'var(--fs-text-muted)' }}>
                {subtitle}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {!isInstalled && (isInstallable || isIOS) && (
              <button
                type="button"
                onClick={() => (isInstallable ? install() : setShowIosGuide(true))}
                aria-label={t.install.button}
                title={t.install.button}
                className="fs-tap min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border cursor-pointer"
                style={{
                  backgroundColor: 'var(--fs-card)',
                  borderColor: 'var(--fs-border)',
                  color: 'var(--fs-primary)',
                }}
              >
                <Download className="w-4 h-4" />
              </button>
            )}

            <button
              type="button"
              onClick={onOpenVoice}
              aria-label={t.voice.title}
              title={t.voice.title}
              className="fs-tap min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border cursor-pointer"
              style={{
                backgroundColor: 'var(--fs-card)',
                borderColor: 'var(--fs-border)',
                color: 'var(--fs-primary)',
              }}
            >
              <Mic className="w-4 h-4" />
            </button>

            <label className="sr-only" htmlFor="fasalsetu-lang-select">
              Language
            </label>
            <select
              id="fasalsetu-lang-select"
              value={lang}
              onChange={(e) => setLang(e.target.value as LanguageCode)}
              className="min-h-[44px] rounded-xl border px-2 text-[12px] font-semibold cursor-pointer"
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
              aria-label={user.isDemo ? t.exitDemo : t.signOut}
              title={user.isDemo ? t.exitDemo : t.signOut}
              className="fs-tap min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border cursor-pointer"
              style={{
                backgroundColor: 'var(--fs-card)',
                borderColor: 'var(--fs-border)',
                color: 'var(--fs-text-muted)',
              }}
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Mobile Demo Switcher Strip */}
        {user.isDemo && (
          <div
            className="px-4 py-2 border-t flex items-center justify-between gap-2"
            style={{
              backgroundColor: 'var(--fs-card-muted)',
              borderColor: 'var(--fs-border)',
            }}
          >
            <div className="flex items-center gap-1.5">
              {(['farmer', 'officer'] as UserRole[]).map((r) => {
                const active = user.role === r;
                const lbl = r === 'farmer' ? t.roleFarmer : t.roleOfficer;
                return (
                  <button
                    key={r}
                    type="button"
                    onClick={() => onSwitchDemoRole(r)}
                    className="fs-tap min-h-[44px] px-3 rounded-xl text-[12px] font-semibold cursor-pointer"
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
              className="fs-tap min-h-[44px] px-3 rounded-xl border text-[12px] font-semibold flex items-center gap-1 cursor-pointer shrink-0"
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
      </header>

      {showIosGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="fs-card w-full max-w-sm p-6">
            <h2 className="text-[16px] font-semibold">{t.install.iosGuideTitle}</h2>
            <p className="mt-2 text-[14px]" style={{ color: 'var(--fs-text-muted)' }}>
              {t.install.iosGuideStep1}
              <br />
              {t.install.iosGuideStep2}
            </p>
            <button
              type="button"
              onClick={() => setShowIosGuide(false)}
              className="fs-tap mt-4 w-full min-h-[44px] rounded-xl font-semibold text-[14px] text-white cursor-pointer"
              style={{ backgroundColor: 'var(--fs-primary)' }}
            >
              {t.track.closeBtn}
            </button>
          </div>
        </div>
      )}
    </>
  );
};
