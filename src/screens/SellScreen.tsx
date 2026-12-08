import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Award,
  BadgeCheck,
  Clock,
  ShieldCheck,
  TrendingUp,
  Truck,
} from 'lucide-react';
import { useI18n } from '../i18n';
import { BuyerOption, MandiMarket } from '../data/demoMarketData';
import { getForecast } from '../lib/forecast.js';
import { getEffectiveMarketGradePrice } from '../lib/priceStore';
import {
  GradeLetter,
  GradingResult,
  OfficialPriceOverride,
} from '../types';

interface SellScreenProps {
  crop: {
    id: string;
    name: string;
    gradeRules: Record<string, { label: string; maxDefectPct: number; priceFactor: number }>;
  };
  market: MandiMarket;
  priceOverrides: Record<string, OfficialPriceOverride>;
  buyers: BuyerOption[];
  quantityKg: number;
  onChangeQuantityKg: (qty: number) => void;
  gradingResult: GradingResult | null;
  defaultGrade: GradeLetter;
  selectedBuyerId: string;
  onSelectBuyerAndBook: (buyer: BuyerOption, estimatedNet: number) => void;
}

export const SellScreen: React.FC<SellScreenProps> = ({
  crop,
  market,
  priceOverrides,
  buyers,
  quantityKg,
  onChangeQuantityKg,
  gradingResult,
  defaultGrade,
  selectedBuyerId,
  onSelectBuyerAndBook,
}) => {
  const { t, getCropName } = useI18n();
  const localizedCrop = getCropName(crop.id, crop.name);

  const [qtyText, setQtyText] = useState<string>(String(quantityKg));
  useEffect(() => {
    setQtyText(String(quantityKg));
  }, [quantityKg]);

  const activeGrade: GradeLetter = gradingResult?.grade || defaultGrade || 'B';
  const gradeFactor = crop.gradeRules[activeGrade]?.priceFactor ?? 1.0;

  const effectiveGradePrice = useMemo(
    () =>
      getEffectiveMarketGradePrice(
        market.todayPrice,
        gradeFactor,
        priceOverrides,
        crop.id,
        market.id,
        activeGrade
      ),
    [market.todayPrice, gradeFactor, priceOverrides, crop.id, market.id, activeGrade]
  );

  // Align forecast base series with any Officer Grade A override on the selected market
  const effectiveMarketObj = useMemo(() => {
    const eff = getEffectiveMarketGradePrice(
      market.todayPrice,
      1.0,
      priceOverrides,
      crop.id,
      market.id,
      'A'
    );
    if (!eff.override) return market;
    const nextHist = [...market.history7d];
    nextHist[nextHist.length - 1] = eff.pricePerKg;
    return {
      ...market,
      todayPrice: eff.pricePerKg,
      history7d: nextHist,
    };
  }, [market, priceOverrides, crop.id]);

  const forecast = useMemo(() => getForecast(crop, effectiveMarketObj), [crop, effectiveMarketObj]);

  const rankedBuyers = useMemo(() => {
    return buyers
      .map((b) => {
        const scaledTransport =
          quantityKg > 0
            ? Math.round(b.transportCostTotal * Math.max(0.6, quantityKg / 1200))
            : 0;
        const gross = quantityKg * effectiveGradePrice.pricePerKg * b.buyerFactor;
        const net = Math.max(0, Math.round(gross - scaledTransport));
        return {
          ...b,
          scaledTransport,
          gross: Math.round(gross),
          net,
          effectiveRate: Math.round(effectiveGradePrice.pricePerKg * b.buyerFactor * 100) / 100,
        };
      })
      .sort((a, b) => b.net - a.net);
  }, [buyers, quantityKg, effectiveGradePrice.pricePerKg]);

  const bestBuyer = rankedBuyers[0];
  const peakGradeRate = forecast.peak.price * gradeFactor;
  const peakGross = quantityKg * peakGradeRate * (bestBuyer?.buyerFactor || 1.0);
  const peakNet =
    quantityKg > 0 ? Math.max(0, Math.round(peakGross - (bestBuyer?.scaledTransport || 0))) : 0;
  const extraHoldGain = peakNet - (bestBuyer?.net || 0);
  const quintals = (quantityKg / 100).toFixed(2);

  return (
    <div className="space-y-4">
      {/* Top 2-Col on Desktop: Lot Quantity + Sell Today vs Wait */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-start">
        <section className="md:col-span-7 fs-card p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label htmlFor="fasalsetu-qty-input" className="text-[16px] font-semibold">
              {t.sell.quantityLabel} · {localizedCrop}
            </label>
            <span className="text-[12px] font-semibold" style={{ color: 'var(--fs-primary)' }}>
              {t.sell.activeGradeLabel}: {activeGrade} ({gradeFactor.toFixed(2)}x) · ₹
              {effectiveGradePrice.pricePerKg.toFixed(2)}/kg
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              id="fasalsetu-qty-input"
              type="number"
              min={0}
              max={50000}
              step={10}
              value={qtyText}
              onChange={(e) => {
                const raw = e.target.value;
                setQtyText(raw);
                if (raw.trim() === '') {
                  onChangeQuantityKg(0);
                  return;
                }
                const parsed = Number(raw);
                if (!Number.isFinite(parsed)) return;
                const clamped = Math.max(0, Math.min(50000, Math.round(parsed)));
                onChangeQuantityKg(clamped);
              }}
              onBlur={() => setQtyText(String(quantityKg))}
              className="flex-1 min-w-[120px] min-h-[48px] rounded-xl border px-3 text-[20px] font-mono-num font-semibold"
              style={{
                backgroundColor: 'var(--fs-card-muted)',
                borderColor: 'var(--fs-border)',
                color: 'var(--fs-text)',
              }}
            />
            <div className="flex gap-2">
              {[500, 1180, 2500].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => onChangeQuantityKg(preset)}
                  className="fs-tap min-h-[48px] px-3 rounded-xl border text-[12px] font-mono-num font-semibold cursor-pointer"
                  style={{
                    backgroundColor: quantityKg === preset ? 'var(--fs-primary-soft)' : 'var(--fs-card)',
                    borderColor: quantityKg === preset ? 'var(--fs-primary)' : 'var(--fs-border)',
                    color: quantityKg === preset ? 'var(--fs-primary)' : 'var(--fs-text)',
                  }}
                >
                  {preset} kg
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-[12px]" style={{ color: 'var(--fs-text-muted)' }}>
            <span>
              Total weight: <strong className="font-mono-num">{quantityKg.toLocaleString('en-IN')} kg</strong> ({quintals} qtl)
            </span>
            <span className="font-mono-num">{t.sell.formulaHint}</span>
          </div>

          {!gradingResult && (
            <p className="text-[12px]" style={{ color: 'var(--fs-text-muted)' }}>
              {t.sell.noGradeHint}
            </p>
          )}
          {effectiveGradePrice.override && (
            <p className="text-[12px] font-semibold" style={{ color: 'var(--fs-primary)' }}>
              {t.prices.officerUpdatedPrefix} {effectiveGradePrice.override.effectiveDate}
            </p>
          )}
        </section>

        <section className="md:col-span-5 fs-card p-4 space-y-3">
          <div className="flex items-center gap-2">
            <TrendingUp className="w-4 h-4" style={{ color: 'var(--fs-primary)' }} />
            <h2 className="text-[16px] font-semibold">{t.sell.holdVsSellTitle}</h2>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div className="fs-card-muted p-3">
              <p className="text-[12px]" style={{ color: 'var(--fs-text-muted)' }}>
                {t.sell.sellTodayLabel}
              </p>
              <p className="font-mono-num text-[20px] font-semibold mt-0.5">
                ₹{(bestBuyer?.net || 0).toLocaleString('en-IN')}
              </p>
              <p className="text-[12px]" style={{ color: 'var(--fs-text-muted)' }}>
                @ ₹{effectiveGradePrice.pricePerKg.toFixed(2)}/kg
              </p>
            </div>

            <div
              className="rounded-xl border p-3"
              style={{
                backgroundColor: extraHoldGain > 0 ? 'var(--fs-success-soft)' : 'var(--fs-card-muted)',
                borderColor: extraHoldGain > 0 ? 'var(--fs-success)' : 'var(--fs-border)',
              }}
            >
              <p className="text-[12px]" style={{ color: 'var(--fs-text-muted)' }}>
                {t.sell.holdPeakLabel} ({forecast.peak.dateLabel})
              </p>
              <p className="font-mono-num text-[20px] font-semibold mt-0.5" style={{ color: 'var(--fs-success)' }}>
                ₹{peakNet.toLocaleString('en-IN')}
              </p>
              <p
                className="text-[12px] font-semibold"
                style={{ color: extraHoldGain >= 0 ? 'var(--fs-success)' : 'var(--fs-danger)' }}
              >
                {extraHoldGain >= 0 ? '+' : ''}₹{extraHoldGain.toLocaleString('en-IN')}
              </p>
            </div>
          </div>
        </section>
      </div>

      {/* Read-only demo buyers header */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-1">
        <p className="text-[12px] font-semibold" style={{ color: 'var(--fs-text-muted)' }}>
          {t.sell.readOnlyBuyersNote}
        </p>
        <span className="text-[12px]" style={{ color: 'var(--fs-text-muted)' }}>
          {t.demoDataLabel}
        </span>
      </div>

      {/* Desktop Table View (>=768px) */}
      <section className="hidden md:block fs-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-[14px]">
            <thead>
              <tr
                className="border-b text-[12px]"
                style={{
                  backgroundColor: 'var(--fs-card-muted)',
                  borderColor: 'var(--fs-border)',
                  color: 'var(--fs-text-muted)',
                }}
              >
                <th className="text-left p-3 font-semibold">Buyer / Centre</th>
                <th className="text-right p-3 font-semibold">Distance</th>
                <th className="text-right p-3 font-semibold">{t.sell.waitingTime}</th>
                <th className="text-right p-3 font-semibold">Rate / kg</th>
                <th className="text-right p-3 font-semibold">{t.sell.transportCost}</th>
                <th className="text-right p-3 font-semibold">{t.sell.estimatedNetLabel}</th>
                <th className="text-right p-3 font-semibold">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y" style={{ borderColor: 'var(--fs-border)' }}>
              {rankedBuyers.map((buyer, index) => {
                const isBest = index === 0;
                const isSelected = buyer.id === selectedBuyerId;
                return (
                  <tr
                    key={buyer.id}
                    style={{
                      backgroundColor: isBest
                        ? 'var(--fs-success-soft)'
                        : isSelected
                        ? 'var(--fs-primary-soft)'
                        : 'transparent',
                    }}
                  >
                    <td className="p-3">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-semibold">{buyer.name}</span>
                        {isBest && (
                          <span
                            className="text-[12px] font-semibold px-2 py-0.5 rounded-xl"
                            style={{ backgroundColor: 'var(--fs-card)', color: 'var(--fs-success)' }}
                          >
                            {t.sell.bestOptionTag}
                          </span>
                        )}
                        {buyer.verified && (
                          <span
                            className="inline-flex items-center gap-1 text-[12px] font-semibold"
                            style={{ color: 'var(--fs-primary)' }}
                          >
                            <BadgeCheck className="w-3.5 h-3.5" />
                            {t.sell.verifiedTag}
                          </span>
                        )}
                      </div>
                      <p className="text-[12px]" style={{ color: 'var(--fs-text-muted)' }}>
                        {buyer.locationNote} · {buyer.paymentTime}
                      </p>
                    </td>
                    <td className="p-3 text-right font-mono-num">{buyer.distanceKm} km</td>
                    <td className="p-3 text-right font-mono-num">{buyer.waitingMinutes} mins</td>
                    <td className="p-3 text-right font-mono-num">₹{buyer.effectiveRate.toFixed(2)}</td>
                    <td className="p-3 text-right font-mono-num">-₹{buyer.scaledTransport}</td>
                    <td
                      className="p-3 text-right font-mono-num text-[16px] font-semibold"
                      style={{ color: isBest ? 'var(--fs-success)' : 'var(--fs-text)' }}
                    >
                      ₹{buyer.net.toLocaleString('en-IN')}
                    </td>
                    <td className="p-3 text-right">
                      <button
                        type="button"
                        onClick={() => onSelectBuyerAndBook(buyer, buyer.net)}
                        className="fs-tap min-h-[44px] px-3 rounded-xl text-[12px] font-semibold cursor-pointer inline-flex items-center gap-1"
                        style={{
                          backgroundColor: isBest ? 'var(--fs-primary)' : 'var(--fs-card-muted)',
                          color: isBest ? '#ffffff' : 'var(--fs-text)',
                        }}
                      >
                        <span>{t.sell.bookSlotForBuyer}</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Mobile Card List (<768px) */}
      <section className="md:hidden space-y-2">
        {rankedBuyers.map((buyer, index) => {
          const isBest = index === 0;
          const isSelected = buyer.id === selectedBuyerId;

          return (
            <div
              key={buyer.id}
              className="fs-card p-4 space-y-3"
              style={{
                borderColor: isBest ? 'var(--fs-success)' : isSelected ? 'var(--fs-primary)' : 'var(--fs-border)',
              }}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center flex-wrap gap-1.5 mb-1">
                    {isBest && (
                      <span
                        className="inline-flex items-center gap-1 text-[12px] font-semibold px-2 py-0.5 rounded-xl"
                        style={{
                          backgroundColor: 'var(--fs-success-soft)',
                          color: 'var(--fs-success)',
                        }}
                      >
                        <Award className="w-3.5 h-3.5" />
                        {t.sell.bestOptionTag}
                      </span>
                    )}
                    {buyer.verified && (
                      <span
                        className="inline-flex items-center gap-1 text-[12px] font-semibold px-2 py-0.5 rounded-xl"
                        style={{
                          backgroundColor: 'var(--fs-primary-soft)',
                          color: 'var(--fs-primary)',
                        }}
                      >
                        <BadgeCheck className="w-3.5 h-3.5" />
                        {t.sell.verifiedTag}
                      </span>
                    )}
                  </div>
                  <h3 className="text-[16px] font-semibold leading-snug">{buyer.name}</h3>
                  <p className="text-[12px] mt-0.5" style={{ color: 'var(--fs-text-muted)' }}>
                    {buyer.locationNote} · {buyer.distanceKm} km
                  </p>
                </div>

                <div className="text-right shrink-0">
                  <p className="text-[12px]" style={{ color: 'var(--fs-text-muted)' }}>
                    {t.sell.estimatedNetLabel}
                  </p>
                  <p
                    className="font-mono-num text-[20px] font-semibold"
                    style={{ color: isBest ? 'var(--fs-success)' : 'var(--fs-text)' }}
                  >
                    ₹{buyer.net.toLocaleString('en-IN')}
                  </p>
                </div>
              </div>

              <div
                className="grid grid-cols-3 gap-2 pt-2 border-t text-[12px]"
                style={{ borderColor: 'var(--fs-border)' }}
              >
                <div>
                  <p className="flex items-center gap-1" style={{ color: 'var(--fs-text-muted)' }}>
                    <Clock className="w-3.5 h-3.5" />
                    {t.sell.waitingTime}
                  </p>
                  <p className="font-semibold mt-0.5">{buyer.waitingMinutes} mins</p>
                </div>
                <div>
                  <p className="flex items-center gap-1" style={{ color: 'var(--fs-text-muted)' }}>
                    <Truck className="w-3.5 h-3.5" />
                    {t.sell.transportCost}
                  </p>
                  <p className="font-mono-num font-semibold mt-0.5">-₹{buyer.scaledTransport}</p>
                </div>
                <div>
                  <p style={{ color: 'var(--fs-text-muted)' }}>Rate / Pay</p>
                  <p className="font-semibold mt-0.5">
                    ₹{buyer.effectiveRate.toFixed(2)} · {buyer.paymentTime.split(' ')[0]}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => onSelectBuyerAndBook(buyer, buyer.net)}
                className="fs-tap w-full min-h-[48px] rounded-xl font-semibold text-[14px] flex items-center justify-center gap-2 cursor-pointer"
                style={{
                  backgroundColor: isBest ? 'var(--fs-primary)' : 'var(--fs-card-muted)',
                  color: isBest ? '#ffffff' : 'var(--fs-text)',
                }}
              >
                <span>{t.sell.bookSlotForBuyer}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          );
        })}
      </section>

      {/* Transparency & Estimate Disclaimer */}
      <section className="fs-card-muted p-4 space-y-2">
        <p className="text-[12px] flex items-start gap-2" style={{ color: 'var(--fs-text-muted)' }}>
          <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5" style={{ color: 'var(--fs-primary)' }} />
          <span>{t.sell.transparencyNote}</span>
        </p>
        <p className="text-[12px] flex items-start gap-2" style={{ color: 'var(--fs-text-muted)' }}>
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{t.sell.estimateDisclaimer}</span>
        </p>
      </section>
    </div>
  );
};
