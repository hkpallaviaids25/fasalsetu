import React from 'react';
import { Printer, Share2, X } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { Logo } from './Logo';
import { useI18n } from '../i18n';
import { getGradeColors } from '../lib/gradeColors';
import { BatchRecord } from '../types';

interface DigitalGradingRecordModalProps {
  open: boolean;
  onClose: () => void;
  batch: BatchRecord;
  reportUrl: string;
}

export const DigitalGradingRecordModal: React.FC<DigitalGradingRecordModalProps> = ({
  open,
  onClose,
  batch,
  reportUrl,
}) => {
  const { t, getCropName } = useI18n();
  const gradeColors = getGradeColors(batch.grade);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-3 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label={t.track.gradingRecordTitle}
    >
      <div className="fs-card w-full max-w-[490px] p-5 shadow-2xl my-auto">
        <div className="flex items-center justify-between gap-2 pb-3 border-b no-print" style={{ borderColor: 'var(--fs-border)' }}>
          <h2 className="text-[16px] font-semibold">{t.track.gradingRecordTitle}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.track.closeBtn}
            className="fs-tap min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border cursor-pointer"
            style={{ borderColor: 'var(--fs-border)' }}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div id="printable-grading-record" className="mt-4 space-y-4">
          <div className="flex items-center justify-between gap-3 pb-3 border-b" style={{ borderColor: 'var(--fs-border)' }}>
            <div className="flex items-center gap-2.5">
              <Logo size={36} />
              <div>
                <p className="text-[14px] font-semibold">{t.appName}</p>
                <p className="text-[12px]" style={{ color: 'var(--fs-text-muted)' }}>
                  {t.track.gradingRecordTitle}
                </p>
              </div>
            </div>
            <div className="text-right">
              <p className="text-[12px]" style={{ color: 'var(--fs-text-muted)' }}>
                {t.track.batchIdLabel}
              </p>
              <p className="font-mono-num text-[12px] font-semibold">{batch.batchId}</p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 text-[14px]">
            <div>
              <p className="text-[12px]" style={{ color: 'var(--fs-text-muted)' }}>
                {t.track.farmerLabel}
              </p>
              <p className="font-semibold">{batch.farmerName}</p>
            </div>
            <div>
              <p className="text-[12px]" style={{ color: 'var(--fs-text-muted)' }}>
                {t.track.cropLabel}
              </p>
              <p className="font-semibold">{getCropName(batch.cropId, batch.cropName)}</p>
            </div>
            <div>
              <p className="text-[12px]" style={{ color: 'var(--fs-text-muted)' }}>
                {t.track.quantityLabel}
              </p>
              <p className="font-mono-num font-semibold">{batch.quantityKg.toLocaleString('en-IN')} kg</p>
            </div>
            <div>
              <p className="text-[12px]" style={{ color: 'var(--fs-text-muted)' }}>
                {t.track.gradeLabel}
              </p>
              <p className="font-semibold" style={{ color: gradeColors.foreground }}>
                Grade {batch.grade} ({batch.gradeFactor.toFixed(2)}x)
                {batch.overriddenByOfficer && (
                  <span
                    className="ml-1.5 text-[12px] font-semibold px-1.5 py-0.5 rounded"
                    style={{
                      backgroundColor: 'var(--fs-warning-soft)',
                      color: 'var(--fs-warning)',
                    }}
                  >
                    {t.quality.overriddenTag}
                  </span>
                )}
              </p>
            </div>
            <div>
              <p className="text-[12px]" style={{ color: 'var(--fs-text-muted)' }}>
                {t.track.defectLabel}
              </p>
              <p className="font-mono-num font-semibold">{batch.defectPercentage}%</p>
            </div>
            <div>
              <p className="text-[12px]" style={{ color: 'var(--fs-text-muted)' }}>
                {t.track.rateLabel}
              </p>
              <p className="font-mono-num font-semibold">₹{batch.pricePerKg.toFixed(2)}/kg</p>
            </div>
            <div>
              <p className="text-[12px]" style={{ color: 'var(--fs-text-muted)' }}>
                {t.track.originLabel}
              </p>
              <p className="font-semibold">{batch.origin}</p>
            </div>
            <div>
              <p className="text-[12px]" style={{ color: 'var(--fs-text-muted)' }}>
                {t.track.dateLabel}
              </p>
              <p className="font-mono-num font-semibold">{batch.createdDate}</p>
            </div>
          </div>

          <div
            className="rounded-xl border p-4 flex items-center justify-between gap-3"
            style={{
              backgroundColor: 'var(--fs-card-muted)',
              borderColor: 'var(--fs-border)',
            }}
          >
            <div>
              <p className="text-[12px]" style={{ color: 'var(--fs-text-muted)' }}>
                {t.track.totalAmountLabel}
              </p>
              <p className="font-mono-num text-[20px] font-semibold" style={{ color: 'var(--fs-success)' }}>
                ₹{Math.round(batch.totalAmount).toLocaleString('en-IN')}
              </p>
              <p className="text-[12px] mt-0.5" style={{ color: 'var(--fs-text-muted)' }}>
                {batch.buyerName} · Transport ₹{batch.transportCost}
              </p>
            </div>
            <div className="bg-white p-1.5 rounded-xl shrink-0">
              <QRCodeSVG value={reportUrl} size={64} />
            </div>
          </div>

          <p className="text-[12px]" style={{ color: 'var(--fs-text-muted)' }}>
            {t.quality.aiEstimateNotice} {t.demoDataLabel}.
          </p>
        </div>

        <div className="mt-5 flex gap-2 no-print">
          <button
            type="button"
            onClick={() => {
              const text = `${getCropName(batch.cropId, batch.cropName)} - Grade ${batch.grade} | ${batch.quantityKg} kg | Batch ${batch.batchId}\n${reportUrl}`;
              window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener,noreferrer');
            }}
            className="fs-tap min-h-[44px] px-4 rounded-xl border text-[14px] font-semibold flex items-center justify-center gap-2 cursor-pointer"
            style={{ borderColor: 'var(--fs-border)' }}
          >
            <Share2 className="w-4 h-4" />
            <span>WhatsApp</span>
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="fs-tap flex-1 min-h-[44px] rounded-xl text-white font-semibold text-[14px] flex items-center justify-center gap-2 cursor-pointer"
            style={{ backgroundColor: 'var(--fs-primary)' }}
          >
            <Printer className="w-4 h-4" />
            <span>{t.track.printNowBtn}</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="fs-tap min-h-[44px] px-4 rounded-xl border text-[14px] font-semibold cursor-pointer"
            style={{ borderColor: 'var(--fs-border)' }}
          >
            {t.track.closeBtn}
          </button>
        </div>
      </div>
    </div>
  );
};
