import React from 'react';
import {
  ArrowRight,
  Bell,
  Camera,
  Clock,
  CloudRain,
  IndianRupee,
  Mic,
  PackageCheck,
  TrendingUp,
  Truck,
  WifiOff,
} from 'lucide-react';
import { useI18n } from '../i18n';
import { MandiMarket, SmartAlertItem } from '../data/demoMarketData';
import { OfficialPriceOverride, TabId } from '../types';

interface HomeScreenProps {
  crop: {
    id: string;
    name: string;
    varietyNote: string;
  };
  bestMarket: MandiMarket;
  effectiveBestPrice: number;
  priceRecommendation: {
    action: 'HOLD' | 'SELL_SOON';
    holdUntilDate: string;
    pctAboveToday: number;
  };
  officerUpdate: OfficialPriceOverride | null;
  alerts: SmartAlertItem[];
  offlinePreview: boolean;
  onToggleOfflinePreview: () => void;
  lastSyncTime: string | null;
  onNavigate: (tab: TabId) => void;
  onOpenVoice: () => void;
}

export const HomeScreen: React.FC<HomeScreenProps> = ({
  crop,
  bestMarket,
  effectiveBestPrice,
  priceRecommendation,
  officerUpdate,
  alerts,
  offlinePreview,
  onToggleOfflinePreview,
  lastSyncTime,
  onNavigate,
  onOpenVoice,
}) => {
  const { t, getCropName } = useI18n();
  const localizedCrop = getCropName(crop.id, crop.name);

  const quickActions: {
    tab: TabId;
    title: string;
    desc: string;
    icon: React.FC<{ className?: string }>;
  }[] = [
    {
      tab: 'quality',
      title: t.home.actionCheckQuality,
      desc: t.home.actionCheckQualityDesc,
      icon: Camera,
    },
    {
      tab: 'queue',
      title: t.home.actionBookSlot,
      desc: t.home.actionBookSlotDesc,
      icon: Clock,
    },
    {
      tab: 'sell',
      title: t.home.actionBestReturn,
      desc: t.home.actionBestReturnDesc,
      icon: IndianRupee,
    },
    {
      tab: 'track',
      title: t.home.actionBatchStatus,
      desc: t.home.actionBatchStatusDesc,
      icon: PackageCheck,
    },
  ];

  const getAlertIcon = (kind: SmartAlertItem['kind']) => {
    if (kind === 'price') return TrendingUp;
    if (kind === 'weather') return CloudRain;
    return Truck;
  };

  const getAlertColor = (tone: SmartAlertItem['tone']) => {
    if (tone === 'success') return { bg: 'var(--fs-success-soft)', fg: 'var(--fs-success)' };
    if (tone === 'warning') return { bg: 'var(--fs-warning-soft)', fg: 'var(--fs-warning)' };
    return { bg: 'var(--fs-primary-soft)', fg: 'var(--fs-primary)' };
  };

  const formatSync = (iso: string | null) => {
    if (!iso) return 'Just now';
    try {
      return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    } catch {
      return 'Saved';
    }
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-start">
        {/* Best Nearby Price Hero Card */}
        <section className="md:col-span-5 fs-card p-4 space-y-4">
          <div className="space-y-1">
            <p className="text-[12px] font-semibold" style={{ color: 'var(--fs-text-muted)' }}>
              {t.home.bestNearbyTitle} · {localizedCrop}
            </p>
            <div className="flex items-baseline gap-2">
              <span
                className="font-mono-num text-[28px] font-semibold leading-tight"
                style={{ color: 'var(--fs-primary)' }}
              >
                ₹{effectiveBestPrice.toFixed(2)}
              </span>
              <span className="text-[14px]" style={{ color: 'var(--fs-text-muted)' }}>
                {t.home.perKg} (₹{Math.round(effectiveBestPrice * 100).toLocaleString('en-IN')}/qtl)
              </span>
            </div>
            <p className="text-[14px] font-semibold">
              {bestMarket.name}{' '}
              <span className="font-normal text-[12px]" style={{ color: 'var(--fs-text-muted)' }}>
                · {bestMarket.distanceKm} {t.home.kmAway}
              </span>
            </p>
            <p className="text-[12px]" style={{ color: 'var(--fs-text-muted)' }}>
              Last updated: {bestMarket.lastUpdated} · {t.demoDataLabel}
            </p>
            <span
              className="inline-flex mt-2 text-[12px] font-semibold px-2.5 py-1 rounded-full"
              style={{
                backgroundColor:
                  priceRecommendation.action === 'HOLD'
                    ? 'var(--fs-success-soft)'
                    : 'var(--fs-warning-soft)',
                color:
                  priceRecommendation.action === 'HOLD'
                    ? 'var(--fs-success)'
                    : 'var(--fs-warning)',
              }}
            >
              {priceRecommendation.action === 'HOLD'
                ? `${t.prices.holdTill} ${priceRecommendation.holdUntilDate} · +${priceRecommendation.pctAboveToday.toFixed(1)}%`
                : t.prices.sellSoon}
            </span>
            {officerUpdate && (
              <p className="text-[12px] font-semibold" style={{ color: 'var(--fs-primary)' }}>
                {t.prices.officerUpdatedPrefix} {officerUpdate.effectiveDate}
              </p>
            )}
          </div>

          <button
            type="button"
            onClick={() => onNavigate('prices')}
            className="fs-tap w-full min-h-[48px] px-4 rounded-xl text-[16px] font-semibold text-white flex items-center justify-center gap-2 cursor-pointer"
            style={{ backgroundColor: 'var(--fs-primary)' }}
          >
            <span>{t.home.viewAllMarkets}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </section>

        {/* 4 Quick-Action Tiles */}
        <section className="md:col-span-7 space-y-2">
          <h2 className="text-[16px] font-semibold">{t.home.quickActionsTitle}</h2>
          <div className="grid grid-cols-2 gap-4">
            {quickActions.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.tab}
                  type="button"
                  onClick={() => onNavigate(item.tab)}
                  className="fs-card fs-tap min-h-[104px] p-4 text-left flex flex-col justify-between cursor-pointer hover:border-[var(--fs-primary)]"
                >
                  <div
                    className="w-10 h-10 rounded-xl flex items-center justify-center"
                    style={{
                      backgroundColor: 'var(--fs-primary-soft)',
                      color: 'var(--fs-primary)',
                    }}
                  >
                    <Icon className="w-5 h-5" />
                  </div>
                  <div className="mt-2">
                    <p className="text-[16px] font-semibold leading-snug">{item.title}</p>
                    <p className="text-[12px] leading-snug mt-0.5" style={{ color: 'var(--fs-text-muted)' }}>
                      {item.desc}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      </div>

      {/* Second Row: Smart Alerts + Voice & Offline */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-start">
        <section className="md:col-span-7 fs-card p-4">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-[16px] font-semibold flex items-center gap-2">
              <Bell className="w-4 h-4" style={{ color: 'var(--fs-primary)' }} />
              <span>{t.home.smartAlertsTitle}</span>
            </h2>
            <span className="text-[12px]" style={{ color: 'var(--fs-text-muted)' }}>
              {localizedCrop}
            </span>
          </div>

          <div className="divide-y" style={{ borderColor: 'var(--fs-border)' }}>
            {alerts.map((alert) => {
              const Icon = getAlertIcon(alert.kind);
              const colors = getAlertColor(alert.tone);
              const titleText =
                alert.titleKey === 'alertPriceTrend'
                  ? t.home.alertPriceTrend
                  : alert.titleKey === 'alertRain'
                  ? t.home.alertRain
                  : t.home.alertTransport;

              return (
                <div key={alert.id} className="py-3 first:pt-0 last:pb-0 flex items-start gap-3">
                  <div
                    className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0 mt-0.5"
                    style={{ backgroundColor: colors.bg, color: colors.fg }}
                  >
                    <Icon className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[12px] font-semibold" style={{ color: colors.fg }}>
                      {titleText}
                    </p>
                    <p className="text-[14px] mt-0.5">{alert.summary}</p>
                    <p className="text-[12px] mt-0.5" style={{ color: 'var(--fs-text-muted)' }}>
                      {alert.detail}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <div className="md:col-span-5 space-y-4">
          {/* Voice Assistant Quick Card */}
          <section className="fs-card p-4 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <h2 className="text-[16px] font-semibold">{t.home.voiceCardTitle}</h2>
              <p className="text-[12px] mt-0.5" style={{ color: 'var(--fs-text-muted)' }}>
                {t.home.voiceCardDesc}
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenVoice}
              className="fs-tap min-h-[44px] px-4 rounded-xl text-[14px] font-semibold text-white flex items-center gap-1.5 shrink-0 cursor-pointer"
              style={{ backgroundColor: 'var(--fs-primary)' }}
            >
              <Mic className="w-4 h-4" />
              <span>{t.home.askVoiceBtn}</span>
            </button>
          </section>

          {/* Offline Mode Preview Card */}
          <section className="fs-card-muted p-4 flex items-center justify-between gap-3">
            <div className="flex items-start gap-3 min-w-0">
              <div
                className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                style={{
                  backgroundColor: offlinePreview ? 'var(--fs-warning-soft)' : 'var(--fs-card)',
                  color: offlinePreview ? 'var(--fs-warning)' : 'var(--fs-text-muted)',
                }}
              >
                <WifiOff className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <p className="text-[14px] font-semibold">{t.home.offlinePreviewTitle}</p>
                <p className="text-[12px] mt-0.5" style={{ color: 'var(--fs-text-muted)' }}>
                  {t.home.offlinePreviewDesc} · {t.home.lastSyncedLabel}: {formatSync(lastSyncTime)}
                </p>
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={offlinePreview}
              onClick={onToggleOfflinePreview}
              className="fs-tap min-h-[44px] px-3 rounded-xl border text-[12px] font-semibold shrink-0 cursor-pointer"
              style={{
                backgroundColor: offlinePreview ? 'var(--fs-warning)' : 'var(--fs-card)',
                borderColor: offlinePreview ? 'var(--fs-warning)' : 'var(--fs-border)',
                color: offlinePreview ? '#ffffff' : 'var(--fs-text)',
              }}
            >
              {offlinePreview ? 'ON' : 'OFF'}
            </button>
          </section>
        </div>
      </div>
    </div>
  );
};
