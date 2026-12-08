import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Circle,
  ExternalLink,
  FileText,
  Play,
  QrCode,
  ShieldCheck,
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { useI18n } from '../i18n';
import { BatchRecord, GradeLetter, UserRole } from '../types';
import { DigitalGradingRecordModal } from '../components/DigitalGradingRecordModal';
import { BatchReportPayload } from '../components/BatchReportView';
import { getGradeColors } from '../lib/gradeColors';

interface TrackScreenProps {
  batch: BatchRecord;
  onSimulateNextStage: () => void;
  role: UserRole;
  onOfficerDecision: (grade: GradeLetter, note: string, isOverride: boolean) => void;
  onOpenReport: (payload: BatchReportPayload) => void;
}

export const TrackScreen: React.FC<TrackScreenProps> = ({
  batch,
  onSimulateNextStage,
  role,
  onOfficerDecision,
  onOpenReport,
}) => {
  const { t, getCropName } = useI18n();
  const [showRecordModal, setShowRecordModal] = useState(false);
  const [officerGrade, setOfficerGrade] = useState<GradeLetter>(batch.grade);
  const [officerNote, setOfficerNote] = useState('');

  useEffect(() => {
    setOfficerGrade(batch.grade);
  }, [batch.grade, batch.batchId]);

  const localizedCrop = getCropName(batch.cropId, batch.cropName);
  const allCompleted = batch.currentStageIndex >= batch.stages.length - 1;
  const quintals = (batch.quantityKg / 100).toFixed(2);
  const gradeColors = getGradeColors(batch.grade);
  const wasComplete = useRef(allCompleted);

  useEffect(() => {
    if (!wasComplete.current && allCompleted && typeof navigator !== 'undefined') {
      navigator.vibrate?.(30);
    }
    wasComplete.current = allCompleted;
  }, [allCompleted]);

  const reportPayload: BatchReportPayload = useMemo(
    () => ({
      batchId: batch.batchId,
      cropName: batch.cropName,
      grade: batch.grade,
      quantityKg: batch.quantityKg,
      date: batch.createdDate,
      origin: batch.origin,
      overriddenByOfficer: batch.overriddenByOfficer,
      defectPercentage: batch.defectPercentage,
      buyerName: batch.buyerName,
    }),
    [batch]
  );

  const reportUrl = useMemo(() => {
    try {
      const json = JSON.stringify(reportPayload);
      const bytes = new TextEncoder().encode(json);
      let bin = '';
      bytes.forEach((b) => {
        bin += String.fromCharCode(b);
      });
      const encoded = btoa(bin);
      const base =
        typeof window !== 'undefined' ? window.location.origin : 'https://fasalsetu.app';
      return `${base}/?report=${encodeURIComponent(encoded)}`;
    } catch {
      return `https://fasalsetu.app/?batch=${encodeURIComponent(batch.batchId)}`;
    }
  }, [reportPayload, batch.batchId]);

  return (
    <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-start">
      {/* Left Column: Batch Summary + 6-Stage Tracker */}
      <div className="md:col-span-7 space-y-4">
        <section className="fs-card p-4 space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-[12px]" style={{ color: 'var(--fs-text-muted)' }}>
                {t.track.batchIdLabel}
              </p>
              <h2 className="font-mono-num text-[20px] font-semibold mt-0.5">{batch.batchId}</h2>
              <p className="text-[14px] mt-1" style={{ color: 'var(--fs-text-muted)' }}>
                {localizedCrop} · {batch.quantityKg.toLocaleString('en-IN')} kg ({quintals} qtl) ·{' '}
                {batch.origin}
              </p>
            </div>

            <div className="text-right shrink-0">
              <span
                className="inline-block text-[14px] font-semibold px-3 py-1 rounded-xl"
                style={{
                  backgroundColor: gradeColors.background,
                  color: gradeColors.foreground,
                }}
              >
                Grade {batch.grade}
              </span>
              {batch.overriddenByOfficer && (
                <p
                  className="text-[12px] font-semibold mt-1 px-2 py-0.5 rounded-xl"
                  style={{
                    backgroundColor: 'var(--fs-warning-soft)',
                    color: 'var(--fs-warning)',
                  }}
                >
                  {t.quality.overriddenTag}
                </p>
              )}
            </div>
          </div>

          <div
            className="pt-3 border-t flex items-center justify-between gap-2 text-[14px]"
            style={{ borderColor: 'var(--fs-border)' }}
          >
            <span style={{ color: 'var(--fs-text-muted)' }}>
              {batch.buyerName} · ₹{batch.pricePerKg.toFixed(2)}/kg
            </span>
            <span className="font-mono-num text-[16px] font-semibold" style={{ color: 'var(--fs-success)' }}>
              ₹{Math.round(batch.totalAmount).toLocaleString('en-IN')}
            </span>
          </div>
        </section>

        <section className="fs-card p-4 space-y-4">
          <ol className="space-y-3">
            {batch.stages.map((st, idx) => {
              const isDone = st.completed;
              const isCurrent = idx === batch.currentStageIndex;

              return (
                <li key={st.key} className="flex items-start gap-3">
                  <div className="mt-0.5 shrink-0">
                    {isDone ? (
                      <CheckCircle2 className="w-5 h-5" style={{ color: 'var(--fs-success)' }} />
                    ) : (
                      <Circle
                        className="w-5 h-5"
                        style={{ color: isCurrent ? 'var(--fs-primary)' : 'var(--fs-text-muted)' }}
                      />
                    )}
                  </div>
                  <div
                    className="flex-1 min-w-0 flex items-center justify-between gap-2 pb-2 border-b last:border-b-0"
                    style={{ borderColor: 'var(--fs-border)' }}
                  >
                    <p
                      className="text-[14px] font-semibold"
                      style={{
                        color: isDone ? 'var(--fs-text)' : 'var(--fs-text-muted)',
                      }}
                    >
                      {idx + 1}. {t.track.stages[st.key]}
                    </p>
                    <span
                      className="font-mono-num text-[12px] shrink-0"
                      style={{ color: 'var(--fs-text-muted)' }}
                    >
                      {st.timestamp || 'Pending'}
                    </span>
                  </div>
                </li>
              );
            })}
          </ol>

          <button
            type="button"
            disabled={allCompleted}
            onClick={onSimulateNextStage}
            className={`fs-tap w-full min-h-[48px] rounded-xl text-white font-semibold text-[16px] flex items-center justify-center gap-2 cursor-pointer disabled:opacity-55 disabled:cursor-not-allowed ${allCompleted ? 'fs-pop' : ''}`}
            style={{
              backgroundColor: allCompleted ? 'var(--fs-success)' : 'var(--fs-primary)',
            }}
          >
            {allCompleted ? (
              <CheckCircle2 className="w-5 h-5 fs-pop" />
            ) : (
              <Play className="w-4 h-4" />
            )}
            <span>{allCompleted ? t.track.allStagesDone : t.track.simulateNextStage}</span>
          </button>
        </section>
      </div>

      {/* Right Column: QR Code, Digital Record & Officer Override */}
      <div className="md:col-span-5 space-y-4">
        <section className="fs-card p-4 space-y-3">
          <div className="flex items-center gap-2">
            <QrCode className="w-5 h-5" style={{ color: 'var(--fs-primary)' }} />
            <div>
              <h3 className="text-[16px] font-semibold">{t.track.qrTitle}</h3>
              <p className="text-[12px]" style={{ color: 'var(--fs-text-muted)' }}>
                {t.track.qrDesc}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-4 pt-1">
            <div
              className="bg-white p-2 rounded-xl border shrink-0"
              style={{ borderColor: 'var(--fs-border)' }}
            >
              <QRCodeSVG value={reportUrl} size={104} />
            </div>
            <div className="flex-1 space-y-2">
              <button
                type="button"
                onClick={() => onOpenReport(reportPayload)}
                className="fs-tap w-full min-h-[44px] px-3 rounded-xl border text-[14px] font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                style={{
                  backgroundColor: 'var(--fs-card-muted)',
                  borderColor: 'var(--fs-border)',
                }}
              >
                <ExternalLink className="w-4 h-4" />
                <span>{t.track.openReportBtn}</span>
              </button>

              <button
                type="button"
                onClick={() => setShowRecordModal(true)}
                className="fs-tap w-full min-h-[48px] px-3 rounded-xl text-white text-[14px] font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                style={{ backgroundColor: 'var(--fs-primary)' }}
              >
                <FileText className="w-4 h-4" />
                <span>{t.track.printRecordBtn}</span>
              </button>
            </div>
          </div>
        </section>

        {role === 'officer' && (
          <section className="fs-card p-4 space-y-3" style={{ borderColor: 'var(--fs-primary)' }}>
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-5 h-5" style={{ color: 'var(--fs-primary)' }} />
              <h3 className="text-[16px] font-semibold">{t.quality.officerPanelTitle}</h3>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {(['A', 'B', 'C'] as GradeLetter[]).map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => setOfficerGrade(g)}
                  className="fs-tap min-h-[44px] rounded-xl border text-[14px] font-semibold cursor-pointer"
                  style={{
                    backgroundColor: officerGrade === g ? 'var(--fs-primary)' : 'var(--fs-card-muted)',
                    borderColor: officerGrade === g ? 'var(--fs-primary)' : 'var(--fs-border)',
                    color: officerGrade === g ? '#ffffff' : 'var(--fs-text)',
                  }}
                >
                  Grade {g}
                </button>
              ))}
            </div>
            <input
              type="text"
              value={officerNote}
              onChange={(e) => setOfficerNote(e.target.value)}
              placeholder={t.quality.officerNotePlaceholder}
              className="w-full min-h-[44px] rounded-xl border px-3 text-[14px]"
              style={{
                backgroundColor: 'var(--fs-card)',
                borderColor: 'var(--fs-border)',
                color: 'var(--fs-text)',
              }}
            />
            <button
              type="button"
              onClick={() =>
                onOfficerDecision(
                  officerGrade,
                  officerNote || `Officer assigned Grade ${officerGrade}`,
                  officerGrade !== batch.grade || batch.overriddenByOfficer
                )
              }
              className="fs-tap w-full min-h-[44px] rounded-xl font-semibold text-[14px] text-white cursor-pointer"
              style={{ backgroundColor: 'var(--fs-warning)' }}
            >
              {t.quality.applyOverride}
            </button>
          </section>
        )}
      </div>

      <DigitalGradingRecordModal
        open={showRecordModal}
        onClose={() => setShowRecordModal(false)}
        batch={batch}
        reportUrl={reportUrl}
      />
    </div>
  );
};
