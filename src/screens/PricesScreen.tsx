import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  BellPlus,
  CheckCircle2,
  ClipboardList,
  Edit3,
  MapPin,
  ShieldCheck,
  Trash2,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import {
  Area,
  Bar,
  BarChart,
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceDot,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useI18n } from '../i18n';
import { MandiMarket } from '../data/demoMarketData';
import { getForecast } from '../lib/forecast.js';
import { canEditPrice, validateSensiblePrice } from '../lib/permissions';
import {
  getEffectiveMarketGradePrice,
  getLatestOfficerUpdateForMarket,
} from '../lib/priceStore';
import {
  GradeLetter,
  OfficialPriceOverride,
  PriceAlert,
  PriceAuditEntry,
  UserRole,
} from '../types';

interface PricesScreenProps {
  crop: {
    id: string;
    name: string;
    gradeRules: Record<string, { label: string; maxDefectPct: number; priceFactor: number }>;
    priceSource: { label: string };
  };
  role: UserRole;
  markets: MandiMarket[];
  selectedMarketId: string;
  onSelectMarket: (marketId: string) => void;
  priceOverrides: Record<string, OfficialPriceOverride>;
  auditLog: PriceAuditEntry[];
  onPublishOfficialPrice: (payload: {
    cropId: string;
    cropName: string;
    marketId: string;
    marketName: string;
    grade: GradeLetter;
    oldPrice: number;
    newPrice: number;
    baselineMarketPrice: number;
    effectiveDate: string;
    reason: string;
  }) => void;
  alerts: PriceAlert[];
  onAddAlert: (targetPrice: number) => void;
  onRemoveAlert: (alertId: string) => void;
}

export const PricesScreen: React.FC<PricesScreenProps> = ({
  crop,
  role,
  markets,
  selectedMarketId,
  onSelectMarket,
  priceOverrides,
  auditLog,
  onPublishOfficialPrice,
  alerts,
  onAddAlert,
  onRemoveAlert,
}) => {
  const { t, getCropName } = useI18n();
  const localizedCrop = getCropName(crop.id, crop.name);
  const allowPriceEdit = canEditPrice(role);

  const selectedMarket = useMemo(
    () => markets.find((m) => m.id === selectedMarketId) || markets[0],
    [markets, selectedMarketId]
  );

  // Use Grade A official override if officer updated Grade A rate on selected market
  const effectiveMarketObj = useMemo(() => {
    const eff = getEffectiveMarketGradePrice(
      selectedMarket.todayPrice,
      1.0,
      priceOverrides,
      crop.id,
      selectedMarket.id,
      'A'
    );
    if (!eff.override) return selectedMarket;
    const nextHist = [...selectedMarket.history7d];
    nextHist[nextHist.length - 1] = eff.pricePerKg;
    return {
      ...selectedMarket,
      todayPrice: eff.pricePerKg,
      history7d: nextHist,
      lastUpdated: `${eff.override.effectiveDate} · ${eff.override.updatedAt}`,
    };
  }, [selectedMarket, priceOverrides, crop.id]);

  const forecast = useMemo(() => getForecast(crop, effectiveMarketObj), [crop, effectiveMarketObj]);
  const marketOfficerUpdate = useMemo(
    () => getLatestOfficerUpdateForMarket(priceOverrides, crop.id, selectedMarket.id),
    [priceOverrides, crop.id, selectedMarket.id]
  );

  const [targetInput, setTargetInput] = useState<string>(() =>
    String(Math.round((effectiveMarketObj.todayPrice + 1.5) * 10) / 10)
  );

  // Officer Price Editor state
  const [editGrade, setEditGrade] = useState<GradeLetter>('A');
  const currentEditedRate = useMemo(() => {
    const gFactor = crop.gradeRules[editGrade]?.priceFactor ?? 1.0;
    return getEffectiveMarketGradePrice(
      selectedMarket.todayPrice,
      gFactor,
      priceOverrides,
      crop.id,
      selectedMarket.id,
      editGrade
    ).pricePerKg;
  }, [selectedMarket.todayPrice, crop.gradeRules, editGrade, priceOverrides, crop.id, selectedMarket.id]);

  const [newPriceInput, setNewPriceInput] = useState<string>(String(currentEditedRate));
  const [effectiveDate, setEffectiveDate] = useState<string>(() => new Date().toISOString().slice(0, 10));
  const [changeReason, setChangeReason] = useState<string>('');
  const [editorError, setEditorError] = useState<string | null>(null);
  const [editorWarning, setEditorWarning] = useState<string | null>(null);
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [publishedToast, setPublishedToast] = useState<string | null>(null);

  useEffect(() => {
    setNewPriceInput(String(currentEditedRate));
    setEditorError(null);
    setEditorWarning(null);
  }, [currentEditedRate, crop.id, selectedMarket.id]);

  useEffect(() => {
    setTargetInput(String(Math.round((effectiveMarketObj.todayPrice + 1.5) * 10) / 10));
    setPublishedToast(null);
  }, [crop.id, selectedMarket.id, effectiveMarketObj.todayPrice]);

  useEffect(() => {
    if (!showConfirmModal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowConfirmModal(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showConfirmModal]);

  const cropAlerts = alerts.filter((a) => a.cropId === crop.id);

  const handleSaveAlert = (e: React.FormEvent) => {
    e.preventDefault();
    const num = Number(targetInput);
    if (!Number.isFinite(num) || num <= 0) return;
    onAddAlert(Math.round(num * 100) / 100);
  };

  const handleReviewPriceChange = (e: React.FormEvent) => {
    e.preventDefault();
    setEditorError(null);
    setEditorWarning(null);
    setPublishedToast(null);

    if (!allowPriceEdit) {
      setEditorError('Only a Procurement Officer can edit official prices.');
      return;
    }

    const parsed = Number(newPriceInput);
    const baselineForGrade =
      selectedMarket.todayPrice * (crop.gradeRules[editGrade]?.priceFactor ?? 1.0);
    const validation = validateSensiblePrice(parsed, baselineForGrade, currentEditedRate);
    if (!validation.valid) {
      setEditorError(validation.error || 'Invalid price.');
      return;
    }
    if (changeReason.trim().length < 4) {
      setEditorError('Enter a short reason before publishing.');
      return;
    }
    setEditorWarning(validation.warning || null);
    setShowConfirmModal(true);
  };

  const handleConfirmPublish = () => {
    try {
      const parsed = Number(newPriceInput);
      const baselineForGrade =
        selectedMarket.todayPrice * (crop.gradeRules[editGrade]?.priceFactor ?? 1.0);
      onPublishOfficialPrice({
        cropId: crop.id,
        cropName: crop.name,
        marketId: selectedMarket.id,
        marketName: selectedMarket.name,
        grade: editGrade,
        oldPrice: currentEditedRate,
        newPrice: parsed,
        baselineMarketPrice: baselineForGrade,
        effectiveDate,
        reason: changeReason.trim(),
      });
      setShowConfirmModal(false);
      setChangeReason('');
      setPublishedToast(
        `Published ₹${parsed.toFixed(2)}/kg for ${crop.name} Grade ${editGrade} at ${selectedMarket.name}.`
      );
    } catch (err: unknown) {
      setShowConfirmModal(false);
      setEditorError(err instanceof Error ? err.message : 'Unable to publish price.');
    }
  };

  const isHold = forecast.recommendation.action === 'HOLD';
  const rec = forecast.recommendation;

  const volatilityLabel =
    selectedMarket.volatility === 'Low'
      ? t.prices.volatilityLow
      : selectedMarket.volatility === 'Medium'
      ? t.prices.volatilityMedium
      : t.prices.volatilityHigh;

  const volatilityStyle =
    selectedMarket.volatility === 'Low'
      ? { bg: 'var(--fs-success-soft)', fg: 'var(--fs-success)' }
      : selectedMarket.volatility === 'Medium'
      ? { bg: 'var(--fs-warning-soft)', fg: 'var(--fs-warning)' }
      : { bg: 'var(--fs-danger-soft)', fg: 'var(--fs-danger)' };

  const marketComparisonData = markets.map((m) => {
    const eff = getEffectiveMarketGradePrice(m.todayPrice, 1.0, priceOverrides, crop.id, m.id, 'A');
    return {
      name: m.name.split(' ')[0],
      price: eff.pricePerKg,
    };
  });

  const expectedRows = [
    { label: t.prices.tomorrow, ...forecast.expectedChange.tomorrow },
    { label: t.prices.in3Days, ...forecast.expectedChange.in3Days },
    { label: t.prices.in7Days, ...forecast.expectedChange.in7Days },
  ];

  const allVals: number[] = [];
  forecast.combinedSeries.forEach(
    (pt: {
      actualPrice: number | null;
      bandLow: number | null;
      bandHigh: number | null;
      forecastPrice: number | null;
    }) => {
      if (pt.actualPrice != null) allVals.push(pt.actualPrice);
      if (pt.bandLow != null) allVals.push(pt.bandLow);
      if (pt.bandHigh != null) allVals.push(pt.bandHigh);
      if (pt.forecastPrice != null) allVals.push(pt.forecastPrice);
    }
  );
  const minY = allVals.length > 0 ? Math.max(0, Math.floor(Math.min(...allVals) - 1.5)) : 0;
  const maxY = allVals.length > 0 ? Math.ceil(Math.max(...allVals) + 1.5) : 30;

  return (
    <div className="space-y-4">
      {/* Officer Updated Notice for everyone */}
      {marketOfficerUpdate && (
        <div
          className="fs-card px-4 py-2.5 flex items-center justify-between gap-2 text-[12px]"
          style={{
            backgroundColor: 'var(--fs-primary-soft)',
            borderColor: 'var(--fs-primary)',
          }}
        >
          <span className="font-semibold" style={{ color: 'var(--fs-primary)' }}>
            {t.prices.officerUpdatedPrefix} {marketOfficerUpdate.effectiveDate} (Grade{' '}
            {marketOfficerUpdate.grade}: ₹{marketOfficerUpdate.pricePerKg.toFixed(2)}/kg)
          </span>
          <span style={{ color: 'var(--fs-text-muted)' }}>{marketOfficerUpdate.updatedAt}</span>
        </div>
      )}

      {/* Nearby Mandis Strip / Grid */}
      <section className="fs-card p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-[16px] font-semibold">{t.prices.nearbyMandis}</h2>
          <span className="text-[12px]" style={{ color: 'var(--fs-text-muted)' }}>
            {t.demoDataLabel}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2">
          {markets.map((m) => {
            const active = m.id === selectedMarket.id;
            const eff = getEffectiveMarketGradePrice(
              m.todayPrice,
              1.0,
              priceOverrides,
              crop.id,
              m.id,
              'A'
            );
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => onSelectMarket(m.id)}
                className="fs-tap min-h-[56px] px-3 py-2.5 rounded-xl border flex items-center justify-between gap-2 text-left cursor-pointer"
                style={{
                  backgroundColor: active ? 'var(--fs-primary-soft)' : 'var(--fs-card-muted)',
                  borderColor: active ? 'var(--fs-primary)' : 'var(--fs-border)',
                }}
              >
                <div className="min-w-0">
                  <p className="text-[14px] font-semibold truncate">{m.name}</p>
                  <p
                    className="text-[12px] flex items-center gap-1 mt-0.5"
                    style={{ color: 'var(--fs-text-muted)' }}
                  >
                    <MapPin className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">
                      {m.district} · {m.distanceKm} km
                    </span>
                  </p>
                </div>
                <div className="text-right shrink-0">
                  <p
                    className="font-mono-num text-[16px] font-semibold"
                    style={{ color: active ? 'var(--fs-primary)' : 'var(--fs-text)' }}
                  >
                    ₹{eff.pricePerKg.toFixed(2)}
                  </p>
                  <p className="text-[12px]" style={{ color: 'var(--fs-text-muted)' }}>
                    {t.home.perKg}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Desktop 2-Column: Chart on Left, Forecast + Expected Change on Right */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-start">
        {/* Combined 7d history + 7d forecast Recharts chart */}
        <section className="md:col-span-7 fs-card p-4 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
            <div>
              <h3 className="text-[16px] font-semibold">
                {t.prices.trendAndForecast} · {localizedCrop}
              </h3>
              <p className="text-[12px]" style={{ color: 'var(--fs-text-muted)' }}>
                {t.prices.legendPast} · {t.prices.legendForecast} · {t.prices.legendBand}
              </p>
            </div>
            <span className="text-[12px]" style={{ color: 'var(--fs-text-muted)' }}>
              {effectiveMarketObj.lastUpdated}
            </span>
          </div>

          <div className="w-full h-64">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart
                data={forecast.combinedSeries}
                margin={{ top: 16, right: 12, left: -16, bottom: 4 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(128,128,128,0.18)" />
                <XAxis
                  dataKey="dateLabel"
                  tick={{ fontSize: 11, fill: 'var(--fs-text-muted)' }}
                  interval={1}
                />
                <YAxis
                  domain={[minY, maxY]}
                  tick={{ fontSize: 11, fill: 'var(--fs-text-muted)' }}
                  tickFormatter={(v) => `₹${v}`}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: 'var(--fs-card)',
                    borderColor: 'var(--fs-border)',
                    borderRadius: '12px',
                    fontSize: '12px',
                  }}
                  formatter={(value: unknown, name: unknown) => {
                    const key = String(name || '');
                    if (Array.isArray(value)) {
                      return [`₹${value[0]} to ₹${value[1]}`, t.prices.likelyRange];
                    }
                    if (key === 'actualPrice') return [`₹${value}/kg`, t.prices.legendPast];
                    if (key === 'forecastPrice') return [`₹${value}/kg`, t.prices.legendForecast];
                    return [String(value), key];
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="bandRange"
                  stroke="none"
                  fill="#7b2d8e"
                  fillOpacity={0.14}
                  isAnimationActive={false}
                />
                <ReferenceLine
                  x="Today"
                  stroke="#b45309"
                  strokeDasharray="3 3"
                  label={{ value: t.prices.todayMarker, position: 'top', fontSize: 11, fill: '#b45309' }}
                />
                <Line
                  type="monotone"
                  dataKey="actualPrice"
                  stroke="#7b2d8e"
                  strokeWidth={2.5}
                  dot={{ r: 3, fill: '#7b2d8e' }}
                  connectNulls={false}
                  animationDuration={500}
                />
                <Line
                  type="monotone"
                  dataKey="forecastPrice"
                  stroke="#7b2d8e"
                  strokeWidth={2.5}
                  strokeDasharray="6 4"
                  dot={{ r: 3, fill: '#ffffff', stroke: '#7b2d8e', strokeWidth: 2 }}
                  connectNulls={false}
                  animationDuration={650}
                />
                <ReferenceDot
                  x={forecast.peak.dateLabel}
                  y={forecast.peak.price}
                  r={6}
                  fill="#15803d"
                  stroke="#ffffff"
                  strokeWidth={2}
                  label={{
                    value: `Peak ₹${forecast.peak.price}`,
                    position: 'top',
                    fontSize: 11,
                    fontWeight: 600,
                    fill: '#15803d',
                  }}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </section>

        {/* Right Forecast Summary + Expected Change Table */}
        <div className="md:col-span-5 space-y-4">
          <section
            className="fs-card p-4"
            style={{
              backgroundColor: isHold ? 'var(--fs-success-soft)' : 'var(--fs-warning-soft)',
              borderColor: isHold ? 'var(--fs-success)' : 'var(--fs-warning)',
            }}
          >
            <p
              className="text-[12px] font-semibold"
              style={{ color: isHold ? 'var(--fs-success)' : 'var(--fs-warning)' }}
            >
              {t.prices.bestTimeToSell} · {selectedMarket.name}
            </p>
            <h3 className="text-[20px] font-semibold mt-1">
              {isHold ? `${t.prices.holdTill} ${rec.holdUntilDate}` : t.prices.sellSoon}
            </h3>
            <div className="mt-3 grid grid-cols-3 gap-2 text-[12px]">
              <div className="rounded-xl p-2" style={{ backgroundColor: 'var(--fs-card)' }}>
                <p style={{ color: 'var(--fs-text-muted)' }}>{t.prices.expectedPeak}</p>
                <p className="font-mono-num text-[14px] font-semibold mt-0.5">
                  ₹{rec.expectedPeakPrice}/kg
                </p>
              </div>
              <div className="rounded-xl p-2" style={{ backgroundColor: 'var(--fs-card)' }}>
                <p style={{ color: 'var(--fs-text-muted)' }}>{t.prices.aboveToday}</p>
                <p
                  className="font-mono-num text-[14px] font-semibold mt-0.5"
                  style={{ color: rec.pctAboveToday >= 0 ? 'var(--fs-success)' : 'var(--fs-danger)' }}
                >
                  {rec.pctAboveToday >= 0 ? '+' : ''}
                  {rec.pctAboveToday}%
                </p>
              </div>
              <div className="rounded-xl p-2" style={{ backgroundColor: 'var(--fs-card)' }}>
                <p style={{ color: 'var(--fs-text-muted)' }}>{t.prices.likelyRange}</p>
                <p className="font-mono-num text-[12px] font-semibold mt-0.5">
                  ₹{rec.likelyRange[0]}–{rec.likelyRange[1]}
                </p>
              </div>
            </div>
          </section>

          <section className="fs-card p-4">
            <h3 className="text-[16px] font-semibold mb-2">{t.prices.expectedChangeTitle}</h3>
            <table className="w-full text-[14px]">
              <thead>
                <tr
                  className="border-b text-[12px]"
                  style={{ borderColor: 'var(--fs-border)', color: 'var(--fs-text-muted)' }}
                >
                  <th className="text-left pb-2 font-semibold">{t.prices.horizonCol}</th>
                  <th className="text-right pb-2 font-semibold">{t.prices.priceCol}</th>
                  <th className="text-right pb-2 font-semibold">{t.prices.changeCol}</th>
                </tr>
              </thead>
              <tbody className="divide-y" style={{ borderColor: 'var(--fs-border)' }}>
                {expectedRows.map((row) => {
                  const up = row.diffRs >= 0;
                  return (
                    <tr key={row.label}>
                      <td className="py-2">
                        <p className="font-semibold text-[14px]">{row.label}</p>
                        <p className="text-[12px]" style={{ color: 'var(--fs-text-muted)' }}>
                          {row.dateLabel}
                        </p>
                      </td>
                      <td className="py-2 text-right font-mono-num font-semibold">
                        ₹{row.price.toFixed(2)}
                      </td>
                      <td className="py-2 text-right">
                        <span
                          className="inline-flex items-center justify-end gap-1 font-mono-num text-[12px] font-semibold"
                          style={{ color: up ? 'var(--fs-success)' : 'var(--fs-danger)' }}
                        >
                          {up ? (
                            <TrendingUp className="w-3.5 h-3.5" />
                          ) : (
                            <TrendingDown className="w-3.5 h-3.5" />
                          )}
                          {up ? '+' : ''}₹{row.diffRs.toFixed(2)} ({up ? '+' : ''}
                          {row.diffPct}%)
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </section>
        </div>
      </div>

      {/* Extra Analytics: Seasonal & Mandi Comparison side by side on desktop */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <section className="fs-card p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-[16px] font-semibold">{t.prices.seasonalTitle}</h3>
            <span
              className="text-[12px] font-semibold px-2.5 py-1 rounded-xl"
              style={{ backgroundColor: volatilityStyle.bg, color: volatilityStyle.fg }}
            >
              {t.prices.volatilityLabel}: {volatilityLabel}
            </span>
          </div>
          <div className="w-full h-44">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={selectedMarket.monthlySeasonal}
                margin={{ top: 6, right: 8, left: -20, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(128,128,128,0.15)" />
                <XAxis dataKey="month" tick={{ fontSize: 11, fill: 'var(--fs-text-muted)' }} />
                <YAxis
                  tick={{ fontSize: 11, fill: 'var(--fs-text-muted)' }}
                  tickFormatter={(v) => `₹${v}`}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: 'var(--fs-card)',
                    borderColor: 'var(--fs-border)',
                    borderRadius: '12px',
                    fontSize: '12px',
                  }}
                  formatter={(val: unknown) => [`₹${val}/kg`, 'Seasonal average (Demo)']}
                />
                <Bar dataKey="avgPrice" fill="#7b2d8e" radius={[6, 6, 0, 0]} isAnimationActive={false} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="fs-card p-4 space-y-3">
          <h3 className="text-[16px] font-semibold">{t.prices.marketComparisonTitle}</h3>
          <div className="w-full h-44">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={marketComparisonData}
                margin={{ top: 6, right: 8, left: -20, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(128,128,128,0.15)" />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: 'var(--fs-text-muted)' }} />
                <YAxis
                  tick={{ fontSize: 11, fill: 'var(--fs-text-muted)' }}
                  tickFormatter={(v) => `₹${v}`}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: 'var(--fs-card)',
                    borderColor: 'var(--fs-border)',
                    borderRadius: '12px',
                    fontSize: '12px',
                  }}
                  formatter={(val: unknown) => [`₹${val}/kg`, 'Demo rate']}
                />
                <Bar dataKey="price" fill="#15803d" radius={[6, 6, 0, 0]} isAnimationActive={false} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      {/* Officer-Only Price Editor & Audit Log (enforced by canEditPrice) */}
      {allowPriceEdit && (
        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-start">
          <section
            className="md:col-span-6 fs-card p-4 space-y-3"
            style={{ borderColor: 'var(--fs-primary)' }}
          >
            <div className="flex items-center gap-2">
              <Edit3 className="w-5 h-5" style={{ color: 'var(--fs-primary)' }} />
              <div>
                <h3 className="text-[16px] font-semibold">{t.prices.officerPriceEditorTitle}</h3>
                <p className="text-[12px]" style={{ color: 'var(--fs-text-muted)' }}>
                  {t.prices.officerPriceEditorDesc}
                </p>
              </div>
            </div>

            {publishedToast && (
              <div
                role="status"
                className="rounded-xl p-3 text-[12px] font-semibold flex items-center gap-2"
                style={{
                  backgroundColor: 'var(--fs-success-soft)',
                  color: 'var(--fs-success)',
                }}
              >
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{publishedToast}</span>
              </div>
            )}

            <form onSubmit={handleReviewPriceChange} className="space-y-3">
              <div className="grid grid-cols-3 gap-2">
                {(['A', 'B', 'C'] as GradeLetter[]).map((g) => (
                  <button
                    key={g}
                    type="button"
                    onClick={() => setEditGrade(g)}
                    className="fs-tap min-h-[44px] rounded-xl border text-[14px] font-semibold cursor-pointer"
                    style={{
                      backgroundColor: editGrade === g ? 'var(--fs-primary)' : 'var(--fs-card-muted)',
                      borderColor: editGrade === g ? 'var(--fs-primary)' : 'var(--fs-border)',
                      color: editGrade === g ? '#ffffff' : 'var(--fs-text)',
                    }}
                  >
                    Grade {g}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[12px] font-semibold mb-1">
                    {t.prices.newPriceLabel}
                  </label>
                  <input
                    type="number"
                    step="0.05"
                    min="1"
                    value={newPriceInput}
                    onChange={(e) => setNewPriceInput(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl border px-3 text-[14px] font-mono-num"
                    style={{ backgroundColor: 'var(--fs-card)', borderColor: 'var(--fs-border)' }}
                  />
                </div>
                <div>
                  <label className="block text-[12px] font-semibold mb-1">
                    {t.prices.effectiveDateLabel}
                  </label>
                  <input
                    type="date"
                    value={effectiveDate}
                    onChange={(e) => setEffectiveDate(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl border px-3 text-[14px] font-mono-num"
                    style={{ backgroundColor: 'var(--fs-card)', borderColor: 'var(--fs-border)' }}
                  />
                </div>
              </div>

              <div>
                <label className="block text-[12px] font-semibold mb-1">{t.prices.reasonLabel}</label>
                <input
                  type="text"
                  value={changeReason}
                  onChange={(e) => setChangeReason(e.target.value)}
                  placeholder="Morning arrivals 10% lower at gate"
                  className="w-full min-h-[44px] rounded-xl border px-3 text-[14px]"
                  style={{ backgroundColor: 'var(--fs-card)', borderColor: 'var(--fs-border)' }}
                />
              </div>

              {editorError && (
                <p className="text-[12px] font-semibold" style={{ color: 'var(--fs-danger)' }}>
                  {editorError}
                </p>
              )}

              <button
                type="submit"
                className="fs-tap w-full min-h-[48px] rounded-xl text-white text-[16px] font-semibold cursor-pointer"
                style={{ backgroundColor: 'var(--fs-primary)' }}
              >
                {t.prices.publishPriceBtn}
              </button>
            </form>
          </section>

          <section className="md:col-span-6 fs-card p-4 space-y-3">
            <div className="flex items-center gap-2">
              <ClipboardList className="w-5 h-5" style={{ color: 'var(--fs-primary)' }} />
              <h3 className="text-[16px] font-semibold">{t.prices.auditLogTitle}</h3>
            </div>

            {auditLog.length === 0 ? (
              <p className="text-[14px]" style={{ color: 'var(--fs-text-muted)' }}>
                {t.prices.noAuditLogs}
              </p>
            ) : (
              <div className="divide-y max-h-72 overflow-y-auto" style={{ borderColor: 'var(--fs-border)' }}>
                {auditLog.map((entry) => (
                  <div key={entry.id} className="py-2.5 first:pt-0 last:pb-0 text-[12px] space-y-0.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold">
                        {entry.cropName} Grade {entry.grade} · {entry.marketName}
                      </span>
                      <span className="font-mono-num" style={{ color: 'var(--fs-text-muted)' }}>
                        {entry.changedAt}
                      </span>
                    </div>
                    <p className="font-mono-num font-semibold" style={{ color: 'var(--fs-primary)' }}>
                      ₹{entry.oldPrice.toFixed(2)} to ₹{entry.newPrice.toFixed(2)}/kg
                    </p>
                    <p style={{ color: 'var(--fs-text-muted)' }}>
                      {entry.actorName} ({entry.actorId}): {entry.reason}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {/* Price Alert Card (Farmers) */}
      {role === 'farmer' && (
        <section className="fs-card p-4 space-y-3">
          <div className="flex items-center gap-2">
            <BellPlus className="w-4 h-4" style={{ color: 'var(--fs-primary)' }} />
            <h3 className="text-[16px] font-semibold">{t.prices.priceAlertTitle}</h3>
          </div>
          <p className="text-[14px]" style={{ color: 'var(--fs-text-muted)' }}>
            {t.prices.priceAlertDesc}
          </p>

          <form onSubmit={handleSaveAlert} className="flex gap-2">
            <input
              type="number"
              step="0.5"
              min="1"
              value={targetInput}
              onChange={(e) => setTargetInput(e.target.value)}
              placeholder={t.prices.targetPricePlaceholder}
              aria-label={t.prices.targetPricePlaceholder}
              className="flex-1 min-h-[44px] rounded-xl border px-3 text-[14px] font-mono-num"
              style={{
                backgroundColor: 'var(--fs-card)',
                borderColor: 'var(--fs-border)',
                color: 'var(--fs-text)',
              }}
            />
            <button
              type="submit"
              className="fs-tap min-h-[44px] px-4 rounded-xl text-white text-[14px] font-semibold cursor-pointer"
              style={{ backgroundColor: 'var(--fs-primary)' }}
            >
              {t.prices.saveAlertBtn}
            </button>
          </form>

          {cropAlerts.length > 0 && (
            <div className="space-y-2 pt-1">
              {cropAlerts.map((al) => {
                const crossed = effectiveMarketObj.todayPrice >= al.targetPrice;
                return (
                  <div
                    key={al.id}
                    className="rounded-xl border px-3 py-2 flex items-center justify-between gap-2 text-[12px]"
                    style={{
                      backgroundColor: crossed ? 'var(--fs-success-soft)' : 'var(--fs-card-muted)',
                      borderColor: crossed ? 'var(--fs-success)' : 'var(--fs-border)',
                    }}
                  >
                    <div className="flex items-center gap-2">
                      <CheckCircle2
                        className="w-4 h-4 shrink-0"
                        style={{ color: crossed ? 'var(--fs-success)' : 'var(--fs-text-muted)' }}
                      />
                      <span className="font-semibold">
                        {localizedCrop} &ge; ₹{al.targetPrice}/kg
                      </span>
                      <span style={{ color: crossed ? 'var(--fs-success)' : 'var(--fs-text-muted)' }}>
                        · {crossed ? t.prices.alertTriggered : t.prices.alertActive}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => onRemoveAlert(al.id)}
                      aria-label={t.prices.removeAlert}
                      className="fs-tap min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl cursor-pointer"
                      style={{ color: 'var(--fs-text-muted)' }}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Honest Forecast Disclosure */}
      <section className="fs-card-muted p-4 flex items-start gap-2.5">
        <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" style={{ color: 'var(--fs-text-muted)' }} />
        <p className="text-[12px]" style={{ color: 'var(--fs-text-muted)' }}>
          {t.prices.forecastDisclosure}
        </p>
      </section>

      {/* Confirmation Dialog before Publishing Officer Price Change */}
      {showConfirmModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="fs-card w-full max-w-md p-6 space-y-4">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-5 h-5" style={{ color: 'var(--fs-primary)' }} />
              <h3 className="text-[16px] font-semibold">{t.prices.confirmPublishTitle}</h3>
            </div>
            <div className="fs-card-muted p-3 space-y-1 text-[14px]">
              <p className="font-semibold">
                {crop.name} (Grade {editGrade}) · {selectedMarket.name}
              </p>
              <p className="font-mono-num">
                ₹{currentEditedRate.toFixed(2)}/kg to ₹{Number(newPriceInput).toFixed(2)}/kg
              </p>
              <p className="text-[12px]" style={{ color: 'var(--fs-text-muted)' }}>
                Effective: {effectiveDate} · Reason: {changeReason}
              </p>
            </div>
            {editorWarning && (
              <p className="text-[12px] font-semibold" style={{ color: 'var(--fs-warning)' }}>
                {editorWarning}
              </p>
            )}
            <div className="flex gap-2">
              <button
                type="button"
                onClick={handleConfirmPublish}
                className="fs-tap flex-1 min-h-[44px] rounded-xl text-white text-[14px] font-semibold cursor-pointer"
                style={{ backgroundColor: 'var(--fs-primary)' }}
              >
                {t.prices.confirmPublishBtn}
              </button>
              <button
                type="button"
                onClick={() => setShowConfirmModal(false)}
                className="fs-tap min-h-[44px] px-4 rounded-xl border text-[14px] font-semibold cursor-pointer"
                style={{ borderColor: 'var(--fs-border)' }}
              >
                {t.track.closeBtn}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
