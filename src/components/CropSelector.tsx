import React from 'react';
import { CROPS_CONFIG } from '../config/crops.js';
import { useI18n } from '../i18n';
import { AuthUser } from '../types';

interface CropSelectorProps {
  selectedCropId: string;
  onSelectCrop: (cropId: string) => void;
  user: AuthUser;
  pageTitle: string;
}

export const CropSelector: React.FC<CropSelectorProps> = ({
  selectedCropId,
  onSelectCrop,
  user,
  pageTitle,
}) => {
  const { t, getCropName } = useI18n();

  const roleLabel = user.role === 'officer' ? t.roleOfficer : t.roleFarmer;

  return (
    <div
      className="border-b px-4 py-3"
      style={{
        backgroundColor: 'var(--fs-bg)',
        borderColor: 'var(--fs-border)',
      }}
    >
      <div className="max-w-[1200px] mx-auto flex flex-col md:flex-row md:items-center md:justify-between gap-2">
        <div className="hidden md:flex items-center gap-2 min-w-0">
          <h2 className="text-[20px] font-semibold leading-tight truncate">{pageTitle}</h2>
          <span className="text-[12px]" style={{ color: 'var(--fs-text-muted)' }}>
            · {roleLabel}
          </span>
        </div>

        <div
          className="flex items-center gap-2 overflow-x-auto no-scrollbar py-0.5"
          role="tablist"
          aria-label="Select crop"
        >
          {CROPS_CONFIG.map((crop) => {
            const active = crop.id === selectedCropId;
            return (
              <button
                key={crop.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => onSelectCrop(crop.id)}
                className="fs-tap min-h-[44px] px-4 rounded-xl border text-[14px] font-semibold flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
                style={{
                  backgroundColor: active ? 'var(--fs-primary)' : 'var(--fs-card)',
                  borderColor: active ? 'var(--fs-primary)' : 'var(--fs-border)',
                  color: active ? '#ffffff' : 'var(--fs-text)',
                }}
              >
                <span aria-hidden="true">{crop.emoji}</span>
                <span>{getCropName(crop.id, crop.name)}</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
