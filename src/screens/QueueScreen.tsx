import React, { useEffect, useState } from 'react';
import { ArrowRight, CheckCircle2, Clock, MapPin, ShieldCheck, Ticket, WifiOff } from 'lucide-react';
import { useI18n } from '../i18n';
import { BuyerOption, DEFAULT_QUEUE_SLOTS, QueueSlot } from '../data/demoMarketData';
import { QueueToken, UserRole } from '../types';

interface QueueScreenProps {
  crop: { id: string; name: string };
  role: UserRole;
  centres: BuyerOption[];
  selectedCentreName: string;
  quantityKg: number;
  activeToken: QueueToken | null;
  onConfirmToken: (token: QueueToken) => void;
  onAdvanceQueueToken: () => void;
  onClearToken: () => void;
  onGoToTrack: () => void;
}

export const QueueScreen: React.FC<QueueScreenProps> = ({
  crop,
  role,
  centres,
  selectedCentreName,
  quantityKg,
  activeToken,
  onConfirmToken,
  onAdvanceQueueToken,
  onClearToken,
  onGoToTrack,
}) => {
  const { t, getCropName } = useI18n();
  const localizedCrop = getCropName(crop.id, crop.name);

  const verifiedCentres = centres.filter((c) => c.verified);
  const [centreId, setCentreId] = useState<string>(() => {
    const match = verifiedCentres.find((c) => c.name === selectedCentreName);
    return match?.id || verifiedCentres[0]?.id || centres[0]?.id;
  });

  useEffect(() => {
    const match = verifiedCentres.find((c) => c.name === selectedCentreName);
    if (match) {
      setCentreId(match.id);
    } else if (verifiedCentres[0]) {
      setCentreId(verifiedCentres[0].id);
    }
  }, [selectedCentreName, crop.id]);

  const [slots, setSlots] = useState<QueueSlot[]>(DEFAULT_QUEUE_SLOTS);
  const [selectedSlotId, setSelectedSlotId] = useState<string>(() => {
    const open = DEFAULT_QUEUE_SLOTS.find((s) => s.slotsLeft > 0);
    return open ? open.id : DEFAULT_QUEUE_SLOTS[0].id;
  });

  const chosenCentre =
    verifiedCentres.find((c) => c.id === centreId) || verifiedCentres[0] || centres[0];

  const handleConfirmSlot = () => {
    if (role === 'farmer' && activeToken) return;
    const slot = slots.find((s) => s.id === selectedSlotId);
    if (!slot || slot.slotsLeft <= 0 || !chosenCentre) return;

    const tokenNum = 40 + (slot.totalSlots - slot.slotsLeft) + 1;
    const nowServingNum = Math.max(35, tokenNum - 3);
    const pos = tokenNum - nowServingNum;

    const nextToken: QueueToken = {
      tokenNumber: `FS-T${tokenNum}`,
      nowServing: `FS-T${nowServingNum}`,
      slotId: slot.id,
      timeRange: slot.timeRange,
      bay: slot.bay,
      centreName: chosenCentre.name,
      cropId: crop.id,
      quantityKg,
      estimatedWaitMins: pos * 7,
      positionInQueue: pos,
      bookedAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    setSlots((prev) => {
      const updated = prev.map((s) =>
        s.id === slot.id ? { ...s, slotsLeft: Math.max(0, s.slotsLeft - 1) } : s
      );
      const currentAfter = updated.find((s) => s.id === slot.id);
      if (currentAfter && currentAfter.slotsLeft === 0) {
        const nextOpen = updated.find((s) => s.slotsLeft > 0);
        if (nextOpen) setSelectedSlotId(nextOpen.id);
      }
      return updated;
    });
    onConfirmToken(nextToken);
    if (typeof navigator !== 'undefined') navigator.vibrate?.(30);
  };

  const tokenCard = activeToken ? (
    <section className="fs-card p-6 space-y-4 fs-pop">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Ticket className="w-5 h-5" style={{ color: 'var(--fs-primary)' }} />
          <h2 className="text-[16px] font-semibold">{t.queue.tokenTitle}</h2>
        </div>
        <span
          className="text-[12px] font-semibold px-2.5 py-1 rounded-xl flex items-center gap-1"
          style={{
            backgroundColor: 'var(--fs-success-soft)',
            color: 'var(--fs-success)',
          }}
        >
          <CheckCircle2 className="w-3.5 h-3.5" />
          Confirmed
        </span>
      </div>

      <div
        className="rounded-xl border p-4 text-center"
        style={{
          backgroundColor: 'var(--fs-primary-soft)',
          borderColor: 'var(--fs-primary)',
        }}
      >
        <p className="text-[12px] font-semibold" style={{ color: 'var(--fs-primary)' }}>
          {t.queue.tokenNumber}
        </p>
        <p
          className="font-mono-num text-[28px] font-semibold mt-1"
          style={{ color: 'var(--fs-primary)' }}
        >
          {activeToken.tokenNumber}
        </p>
        <p className="text-[12px] mt-1 font-semibold">
          {activeToken.timeRange} · {activeToken.bay}
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="fs-card-muted p-3">
          <p className="text-[12px]" style={{ color: 'var(--fs-text-muted)' }}>
            {t.queue.nowServing}
          </p>
          <p className="font-mono-num text-[20px] font-semibold mt-0.5">{activeToken.nowServing}</p>
        </div>
        <div className="fs-card-muted p-3">
          <p className="text-[12px]" style={{ color: 'var(--fs-text-muted)' }}>
            {t.queue.estimatedWait}
          </p>
          <p className="font-mono-num text-[20px] font-semibold mt-0.5">
            {activeToken.estimatedWaitMins === 0
              ? 'Your turn'
              : `~${activeToken.estimatedWaitMins} ${t.queue.minutesUnit}`}
          </p>
        </div>
      </div>

      <div className="space-y-2">
        <div className="flex items-center justify-between text-[12px]">
          <span className="font-semibold">{t.queue.queueProgress}</span>
          <span className="font-mono-num" style={{ color: 'var(--fs-text-muted)' }}>
            {activeToken.positionInQueue === 0 ? 'At gate' : `#${activeToken.positionInQueue} in line`}
          </span>
        </div>
        <div
          className="w-full h-3 rounded-xl overflow-hidden"
          style={{ backgroundColor: 'var(--fs-card-muted)' }}
        >
          <div
            className="fs-progress-bar h-full rounded-xl transition-all duration-300"
            style={{
              width: `${Math.min(100, Math.max(25, Math.round((1 - activeToken.positionInQueue / 6) * 100)))}%`,
              backgroundColor: 'var(--fs-primary)',
            }}
          />
        </div>
      </div>

      <div className="text-[12px] space-y-1 pt-2 border-t" style={{ borderColor: 'var(--fs-border)' }}>
        <p className="font-semibold">{activeToken.centreName}</p>
        <p style={{ color: 'var(--fs-text-muted)' }}>
          {localizedCrop} · {activeToken.quantityKg.toLocaleString('en-IN')} kg · Booked at{' '}
          {activeToken.bookedAt}
        </p>
      </div>

      <div
        className="rounded-xl px-3 py-2 flex items-center gap-2 text-[12px]"
        style={{
          backgroundColor: 'var(--fs-card-muted)',
          color: 'var(--fs-text-muted)',
        }}
      >
        <WifiOff className="w-4 h-4 shrink-0" />
        <span>{t.queue.cachedOfflineHint}</span>
      </div>

      <div className="flex flex-wrap gap-2 pt-1">
        {role === 'officer' && (
          <button
            type="button"
            onClick={onAdvanceQueueToken}
            className="fs-tap w-full min-h-[44px] px-4 rounded-xl text-white text-[14px] font-semibold flex items-center justify-center gap-2 cursor-pointer"
            style={{ backgroundColor: 'var(--fs-success)' }}
          >
            <ShieldCheck className="w-4 h-4" />
            <span>{t.queue.callNextToken}</span>
          </button>
        )}
        <button
          type="button"
          onClick={onClearToken}
          className="fs-tap min-h-[44px] px-4 rounded-xl border text-[14px] font-semibold cursor-pointer"
          style={{ borderColor: 'var(--fs-border)' }}
        >
          {t.queue.bookAnotherSlot}
        </button>
        <button
          type="button"
          onClick={onGoToTrack}
          className="fs-tap flex-1 min-h-[48px] px-4 rounded-xl text-white text-[16px] font-semibold flex items-center justify-center gap-2 cursor-pointer"
          style={{ backgroundColor: 'var(--fs-primary)' }}
        >
          <span>{t.queue.viewBatchTracker}</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    </section>
  ) : null;

  if (activeToken && role !== 'officer') {
    return <div className="max-w-xl mx-auto">{tokenCard}</div>;
  }

  return (
    <div className="space-y-4">
      {role === 'officer' && (
        <section className="fs-card p-4 flex flex-col md:flex-row md:items-center md:justify-between gap-3" style={{ borderColor: 'var(--fs-primary)' }}>
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-5 h-5" style={{ color: 'var(--fs-primary)' }} />
            <div>
              <h2 className="text-[16px] font-semibold">{t.queue.officerQueueTitle}</h2>
              <p className="text-[12px]" style={{ color: 'var(--fs-text-muted)' }}>
                Manage bay slots and call the next farmer token to the weighing dock.
              </p>
            </div>
          </div>
          {activeToken && (
            <button
              type="button"
              onClick={onAdvanceQueueToken}
              className="fs-tap min-h-[44px] px-4 rounded-xl text-white text-[14px] font-semibold cursor-pointer shrink-0"
              style={{ backgroundColor: 'var(--fs-primary)' }}
            >
              {t.queue.callNextToken} ({activeToken.nowServing})
            </button>
          )}
        </section>
      )}

      <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-start">
        {/* Centre Selector */}
        <section className="md:col-span-5 fs-card p-4 space-y-3">
          <h2 className="text-[16px] font-semibold flex items-center gap-2">
            <MapPin className="w-4 h-4" style={{ color: 'var(--fs-primary)' }} />
            <span>{t.queue.selectCentre}</span>
          </h2>

          <div className="space-y-2">
            {verifiedCentres.map((centre) => {
              const active = centre.id === chosenCentre?.id;
              return (
                <button
                  key={centre.id}
                  type="button"
                  onClick={() => setCentreId(centre.id)}
                  className="fs-tap w-full min-h-[56px] px-3 py-2.5 rounded-xl border text-left flex items-center justify-between gap-2 cursor-pointer"
                  style={{
                    backgroundColor: active ? 'var(--fs-primary-soft)' : 'var(--fs-card-muted)',
                    borderColor: active ? 'var(--fs-primary)' : 'var(--fs-border)',
                  }}
                >
                  <div className="min-w-0">
                    <p className="text-[14px] font-semibold truncate">{centre.name}</p>
                    <p className="text-[12px] truncate" style={{ color: 'var(--fs-text-muted)' }}>
                      {centre.locationNote} · {centre.distanceKm} km
                    </p>
                  </div>
                  <span className="text-[12px] font-mono-num font-semibold shrink-0">
                    ~{centre.waitingMinutes}m
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Time Slot Grid */}
        <section className="md:col-span-7 fs-card p-4 space-y-4">
          <h2 className="text-[16px] font-semibold flex items-center gap-2">
            <Clock className="w-4 h-4" style={{ color: 'var(--fs-primary)' }} />
            <span>{t.queue.selectSlot}</span>
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
            {slots.map((slot) => {
              const isFull = slot.slotsLeft === 0;
              const selected = slot.id === selectedSlotId && !isFull;

              return (
                <button
                  key={slot.id}
                  type="button"
                  disabled={isFull}
                  onClick={() => setSelectedSlotId(slot.id)}
                  className="fs-tap min-h-[76px] p-3 rounded-xl border flex flex-col justify-between gap-2 text-left cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                  style={{
                    backgroundColor: selected ? 'var(--fs-primary-soft)' : 'var(--fs-card-muted)',
                    borderColor: selected ? 'var(--fs-primary)' : 'var(--fs-border)',
                  }}
                >
                  <div>
                    <p className="text-[14px] font-semibold leading-snug">{slot.timeRange}</p>
                    <p className="text-[12px]" style={{ color: 'var(--fs-text-muted)' }}>
                      {slot.bay}
                    </p>
                  </div>
                  {isFull ? (
                    <span
                      className="self-start text-[12px] font-semibold px-2 py-0.5 rounded-xl"
                      style={{
                        backgroundColor: 'var(--fs-danger-soft)',
                        color: 'var(--fs-danger)',
                      }}
                    >
                      {t.queue.fullLabel}
                    </span>
                  ) : (
                    <span
                      className="self-start text-[12px] font-semibold px-2 py-0.5 rounded-xl"
                      style={{
                        backgroundColor: 'var(--fs-success-soft)',
                        color: 'var(--fs-success)',
                      }}
                    >
                      {slot.slotsLeft} {t.queue.slotsLeft}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            disabled={!slots.some((s) => s.id === selectedSlotId && s.slotsLeft > 0)}
            onClick={handleConfirmSlot}
            className="fs-tap w-full min-h-[48px] rounded-xl text-white font-semibold text-[16px] flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            style={{ backgroundColor: 'var(--fs-primary)' }}
          >
            <span>{t.queue.confirmSlotBtn}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </section>
      </div>

      {activeToken && role === 'officer' && <div className="max-w-xl">{tokenCard}</div>}
    </div>
  );
};
