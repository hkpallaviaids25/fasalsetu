import React from 'react';
import { ArrowLeft, CheckCircle2 } from 'lucide-react';
import { Logo } from './Logo';
import { useI18n } from '../i18n';
import { getGradeColors } from '../lib/gradeColors';
import { GradeLetter } from '../types';

export interface BatchReportPayload {
  batchId: string;
  cropName: string;
  grade: string;
  quantityKg: number;
  date: string;
  origin: string;
  overriddenByOfficer?: boolean;
  defectPercentage?: number;
  buyerName?: string;
}

interface BatchReportViewProps {
  report: BatchReportPayload;
  onBackToApp: () => void;
}

export const BatchReportView: React.FC<BatchReportViewProps> = ({ report, onBackToApp }) => {
  const { t } = useI18n();
  const reportGrade: GradeLetter =
    report.grade === 'A' || report.grade === 'B' || report.grade === 'C' ? report.grade : 'B';
  const gradeColors = getGradeColors(reportGrade);

  return (
    <div className="min-h-screen flex justify-center p-3 sm:p-6">
      <div className="fs-surface w-full max-w-[520px] rounded-xl border shadow-sm overflow-hidden flex flex-col" style={{ borderColor: 'var(--fs-border)' }}>
        <header
          className="flex items-center justify-between gap-2 px-4 py-3 border-b"
          style={{ borderColor: 'var(--fs-border)' }}
        >
          <div className="flex items-center gap-2.5">
            <Logo size={36} />
            <div>
              <h1 className="text-[16px] font-semibold leading-tight">{t.appName}</h1>
              <p className="text-[12px]" style={{ color: 'var(--fs-text-muted)' }}>
                Read-only Verified Batch Report
              </p>
            </div>
          </div>
          <span
            className="inline-flex items-center gap-1 text-[12px] font-semibold px-2.5 py-1 rounded-xl"
            style={{
              backgroundColor: 'var(--fs-success-soft)',
              color: 'var(--fs-success)',
            }}
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            Verified QR
          </span>
        </header>

        <main className="p-4 space-y-4">
          <div className="fs-card p-4 space-y-3">
            <div className="flex items-center justify-between gap-2 border-b pb-3" style={{ borderColor: 'var(--fs-border)' }}>
              <div>
                <p className="text-[12px]" style={{ color: 'var(--fs-text-muted)' }}>
                  {t.track.batchIdLabel}
                </p>
                <p className="font-mono-num text-[16px] font-semibold">{report.batchId}</p>
              </div>
              <div className="text-right">
                <p className="text-[12px]" style={{ color: 'var(--fs-text-muted)' }}>
                  {t.track.gradeLabel}
                </p>
                <p className="text-[20px] font-semibold" style={{ color: gradeColors.foreground }}>
                  Grade {reportGrade}
                </p>
              </div>
            </div>

            {report.overriddenByOfficer && (
              <div
                className="rounded-xl px-3 py-2 text-[12px] font-semibold"
                style={{
                  backgroundColor: 'var(--fs-warning-soft)',
                  color: 'var(--fs-warning)',
                }}
              >
                {t.quality.overriddenTag}
              </div>
            )}

            <dl className="grid grid-cols-2 gap-3 text-[14px]">
              <div>
                <dt className="text-[12px]" style={{ color: 'var(--fs-text-muted)' }}>
                  {t.track.cropLabel}
                </dt>
                <dd className="font-semibold">{report.cropName}</dd>
              </div>
              <div>
                <dt className="text-[12px]" style={{ color: 'var(--fs-text-muted)' }}>
                  {t.track.quantityLabel}
                </dt>
                <dd className="font-mono-num font-semibold">{report.quantityKg.toLocaleString('en-IN')} kg</dd>
              </div>
              <div>
                <dt className="text-[12px]" style={{ color: 'var(--fs-text-muted)' }}>
                  {t.track.dateLabel}
                </dt>
                <dd className="font-mono-num font-semibold">{report.date}</dd>
              </div>
              <div>
                <dt className="text-[12px]" style={{ color: 'var(--fs-text-muted)' }}>
                  {t.track.originLabel}
                </dt>
                <dd className="font-semibold">{report.origin}</dd>
              </div>
              {typeof report.defectPercentage === 'number' && (
                <div>
                  <dt className="text-[12px]" style={{ color: 'var(--fs-text-muted)' }}>
                    {t.track.defectLabel}
                  </dt>
                  <dd className="font-mono-num font-semibold">{report.defectPercentage}%</dd>
                </div>
              )}
              {report.buyerName && (
                <div>
                  <dt className="text-[12px]" style={{ color: 'var(--fs-text-muted)' }}>
                    Buyer / Centre
                  </dt>
                  <dd className="font-semibold">{report.buyerName}</dd>
                </div>
              )}
            </dl>
          </div>

          <p className="text-[12px] px-1" style={{ color: 'var(--fs-text-muted)' }}>
            This is a read-only produce batch summary generated by FasalSetu. {t.quality.aiEstimateNotice}
          </p>

          <button
            type="button"
            onClick={onBackToApp}
            className="fs-tap w-full min-h-[44px] rounded-xl text-white font-semibold text-[14px] flex items-center justify-center gap-2 cursor-pointer"
            style={{ backgroundColor: 'var(--fs-primary)' }}
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to FasalSetu</span>
          </button>
        </main>
      </div>
    </div>
  );
};
