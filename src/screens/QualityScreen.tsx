import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Camera,
  CheckCircle2,
  Image as ImageIcon,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { GradeRing } from '../components/GradeRing';
import { ScanOverlay } from '../components/ScanOverlay';
import { useI18n } from '../i18n';
import { GradeLetter, GradingResult, UserRole } from '../types';

interface QualityScreenProps {
  crop: {
    id: string;
    name: string;
    emoji: string;
    sampleImage: string;
    defectTypes: string[];
    gradeRules: Record<string, { label: string; maxDefectPct: number; priceFactor: number }>;
    sampleGradingResult: {
      grade: string;
      quality_score: number;
      defect_percentage: number;
      size_class: string;
      defects_found: string[];
      explanation: string;
      confidence?: number;
      is_valid_crop_photo?: boolean;
      photo_quality_note?: string;
      isSample?: boolean;
    };
  };
  gradingResult: GradingResult | null;
  onSetGradingResult: (result: GradingResult | null) => void;
  role: UserRole;
  isOffline?: boolean;
  onOfficerDecision: (grade: GradeLetter, note: string, isOverride: boolean) => void;
  onProceedToSell: () => void;
}

const MAX_FILE_BYTES = 10 * 1024 * 1024; // 10 MB
const MAX_DIMENSION_PX = 1600;
const JPEG_QUALITY = 0.85;
const CLIENT_TIMEOUT_MS = 30000;

const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/heic',
  'image/heif',
]);

const ALLOWED_EXTENSIONS = ['.jpg', '.jpeg', '.png', '.webp', '.heic', '.heif'];

function getFileExtension(name: string): string {
  const dot = name.lastIndexOf('.');
  return dot >= 0 ? name.slice(dot).toLowerCase() : '';
}

function isHeicFile(file: File): boolean {
  const ext = getFileExtension(file.name);
  const mime = (file.type || '').toLowerCase();
  return mime === 'image/heic' || mime === 'image/heif' || ext === '.heic' || ext === '.heif';
}

function isSupportedImageFile(file: File): boolean {
  const mime = (file.type || '').toLowerCase();
  const ext = getFileExtension(file.name);
  if (mime && ALLOWED_MIME_TYPES.has(mime)) return true;
  if (!mime && ALLOWED_EXTENSIONS.includes(ext)) return true;
  if (mime.startsWith('image/') && ALLOWED_EXTENSIONS.includes(ext)) return true;
  return false;
}

/**
 * Minimal EXIF orientation parser for JPEG fallback when createImageBitmap is unavailable.
 */
async function readJpegExifOrientation(file: File): Promise<number> {
  try {
    const slice = file.slice(0, 128 * 1024);
    const buffer = await slice.arrayBuffer();
    const view = new DataView(buffer);
    if (view.byteLength < 12 || view.getUint16(0, false) !== 0xffd8) return 1;

    let offset = 2;
    while (offset + 4 < view.byteLength) {
      const marker = view.getUint16(offset, false);
      offset += 2;
      if (marker === 0xffe1) {
        if (offset + 10 >= view.byteLength) return 1;
        // "Exif\0\0"
        if (view.getUint32(offset + 2, false) !== 0x45786966) return 1;
        const tiffStart = offset + 8;
        const little = view.getUint16(tiffStart, false) === 0x4949;
        const firstIfdOffset = view.getUint32(tiffStart + 4, little);
        const ifdStart = tiffStart + firstIfdOffset;
        if (ifdStart + 2 > view.byteLength) return 1;
        const entries = view.getUint16(ifdStart, little);
        for (let i = 0; i < entries; i++) {
          const entryOffset = ifdStart + 2 + i * 12;
          if (entryOffset + 12 > view.byteLength) break;
          if (view.getUint16(entryOffset, little) === 0x0112) {
            return view.getUint16(entryOffset + 8, little);
          }
        }
        return 1;
      }
      if ((marker & 0xff00) !== 0xff00) break;
      const segLength = view.getUint16(offset, false);
      if (segLength < 2) break;
      offset += segLength;
    }
  } catch {
    return 1;
  }
  return 1;
}

function drawOrientedToJpeg(
  source: CanvasImageSource,
  srcWidth: number,
  srcHeight: number,
  orientation = 1
): string {
  const swapAxes = orientation >= 5 && orientation <= 8;
  const orientedW = swapAxes ? srcHeight : srcWidth;
  const orientedH = swapAxes ? srcWidth : srcHeight;

  const scale = Math.min(1, MAX_DIMENSION_PX / Math.max(orientedW, orientedH));
  const targetW = Math.max(1, Math.round(orientedW * scale));
  const targetH = Math.max(1, Math.round(orientedH * scale));

  const canvas = document.createElement('canvas');
  canvas.width = targetW;
  canvas.height = targetH;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('CANVAS_UNAVAILABLE');
  }

  // White background avoids dark artifacts when converting transparent PNG/WEBP to JPEG
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, targetW, targetH);

  ctx.save();
  switch (orientation) {
    case 2:
      ctx.translate(targetW, 0);
      ctx.scale(-1, 1);
      break;
    case 3:
      ctx.translate(targetW, targetH);
      ctx.rotate(Math.PI);
      break;
    case 4:
      ctx.translate(0, targetH);
      ctx.scale(1, -1);
      break;
    case 5:
      ctx.rotate(0.5 * Math.PI);
      ctx.scale(1, -1);
      break;
    case 6:
      ctx.translate(targetW, 0);
      ctx.rotate(0.5 * Math.PI);
      break;
    case 7:
      ctx.translate(targetW, targetH);
      ctx.rotate(0.5 * Math.PI);
      ctx.scale(-1, 1);
      break;
    case 8:
      ctx.translate(0, targetH);
      ctx.rotate(-0.5 * Math.PI);
      break;
    default:
      break;
  }

  const drawW = swapAxes ? targetH : targetW;
  const drawH = swapAxes ? targetW : targetH;
  ctx.drawImage(source, 0, 0, drawW, drawH);
  ctx.restore();

  return canvas.toDataURL('image/jpeg', JPEG_QUALITY);
}

async function processImageFile(
  file: File
): Promise<{ base64: string; mimeType: 'image/jpeg' }> {
  // 1. Prefer createImageBitmap with EXIF orientation support in modern browsers
  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(file, {
        imageOrientation: 'from-image',
      } as ImageBitmapOptions);
      try {
        const base64 = drawOrientedToJpeg(bitmap, bitmap.width, bitmap.height, 1);
        return { base64, mimeType: 'image/jpeg' };
      } finally {
        bitmap.close();
      }
    } catch {
      // Fall through to HTMLImageElement + manual EXIF orientation fallback
    }
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () =>
        reject(new Error(isHeicFile(file) ? 'HEIC_UNSUPPORTED' : 'IMAGE_DECODE_FAILED'));
      el.src = objectUrl;
    });

    const orientation =
      (file.type || '').toLowerCase().includes('jpeg') ||
      getFileExtension(file.name) === '.jpg' ||
      getFileExtension(file.name) === '.jpeg'
        ? await readJpegExifOrientation(file)
        : 1;

    const base64 = drawOrientedToJpeg(
      img,
      img.naturalWidth || img.width,
      img.naturalHeight || img.height,
      orientation
    );
    return { base64, mimeType: 'image/jpeg' };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

async function urlToCompressedBase64(
  imageUrl: string
): Promise<{ base64: string; mimeType: 'image/jpeg' }> {
  const res = await fetch(imageUrl);
  if (!res.ok) {
    throw new Error('Could not load sample photo.');
  }
  const blob = await res.blob();
  const sampleFile = new File([blob], 'sample.jpg', { type: blob.type || 'image/jpeg' });
  return processImageFile(sampleFile);
}

export const QualityScreen: React.FC<QualityScreenProps> = ({
  crop,
  gradingResult,
  onSetGradingResult,
  role,
  isOffline = false,
  onOfficerDecision,
  onProceedToSell,
}) => {
  const { lang, t, getCropName } = useI18n();
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const uploadInputRef = useRef<HTMLInputElement>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const cancelRequestedRef = useRef(false);
  const lastPreparedImageRef = useRef<{ base64: string; mimeType: string } | null>(null);

  const [loading, setLoading] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(gradingResult?.imagePreview || null);
  const [officerGrade, setOfficerGrade] = useState<GradeLetter>(gradingResult?.grade || 'B');
  const [officerNote, setOfficerNote] = useState<string>('');

  const localizedCrop = getCropName(crop.id, crop.name);

  // Clear local preview, errors, and in-flight requests whenever crop changes
  useEffect(() => {
    cancelRequestedRef.current = true;
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    lastPreparedImageRef.current = null;
    setLoading(false);
    setErrorMsg(null);
    setDragOver(false);
    setOfficerNote('');
    setPreviewUrl(null);
    setOfficerGrade('B');
  }, [crop.id]);

  // Keep local state in sync when parent gradingResult updates externally (e.g. demo reset)
  useEffect(() => {
    if (gradingResult) {
      if (gradingResult.imagePreview) {
        setPreviewUrl(gradingResult.imagePreview);
      }
      setOfficerGrade(gradingResult.grade);
    } else if (!loading) {
      setOfficerGrade('B');
    }
  }, [gradingResult, loading]);

  useEffect(() => {
    return () => {
      cancelRequestedRef.current = true;
      abortControllerRef.current?.abort();
    };
  }, []);

  const mapApiError = (status: number, code?: string, serverError?: string): string => {
    if (code === 'QUOTA_EXCEEDED' || status === 429) return t.quality.quotaError;
    if (
      code === 'MISSING_KEY' ||
      code === 'INVALID_KEY' ||
      status === 401 ||
      status === 403 ||
      status === 503
    ) {
      return t.quality.keyError;
    }
    if (code === 'TIMEOUT' || status === 504) return t.quality.timeoutError;
    if (code === 'UNSUPPORTED_MIME') return t.quality.invalidFileType;
    if (serverError) return serverError;
    return t.quality.photoErrorFallback;
  };

  const runGeminiGrading = async (base64DataUrl: string, mimeType: string) => {
    lastPreparedImageRef.current = { base64: base64DataUrl, mimeType };
    setPreviewUrl(base64DataUrl);
    setErrorMsg(null);

    const browserOffline =
      typeof navigator !== 'undefined' && navigator.onLine === false;
    if (isOffline || browserOffline) {
      setLoading(false);
      setErrorMsg(t.quality.offlinePhotoError);
      return;
    }

    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;
    cancelRequestedRef.current = false;

    let timedOut = false;
    const timeoutId = window.setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, CLIENT_TIMEOUT_MS);

    setLoading(true);

    try {
      const res = await fetch('/api/grade-crop', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          cropId: crop.id,
          cropName: crop.name,
          defectTypes: crop.defectTypes,
          gradeRules: crop.gradeRules,
          imageBase64: base64DataUrl,
          mimeType,
          language: lang,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(mapApiError(res.status, data?.code, data?.error));
      }

      const result: GradingResult = {
        grade: data.grade,
        quality_score: data.quality_score,
        defect_percentage: data.defect_percentage,
        size_class: data.size_class,
        defects_found: Array.isArray(data.defects_found) ? data.defects_found : [],
        explanation: data.explanation,
        confidence: typeof data.confidence === 'number' ? data.confidence : 80,
        is_valid_crop_photo: data.is_valid_crop_photo !== false,
        photo_quality_note:
          typeof data.photo_quality_note === 'string' ? data.photo_quality_note : '',
        imagePreview: base64DataUrl,
        isSample: false,
        modelUsed: data.modelUsed,
        timestamp: new Date().toISOString(),
      };

      onSetGradingResult(result);
      setOfficerGrade(result.grade);
      if (typeof navigator !== 'undefined') navigator.vibrate?.(30);
    } catch (err: unknown) {
      if (cancelRequestedRef.current) {
        return;
      }
      if (timedOut || (err instanceof DOMException && err.name === 'AbortError')) {
        setErrorMsg(t.quality.timeoutError);
      } else if (
        err instanceof TypeError ||
        (typeof navigator !== 'undefined' && navigator.onLine === false)
      ) {
        setErrorMsg(t.quality.offlinePhotoError);
      } else {
        const msg = err instanceof Error ? err.message : '';
        setErrorMsg(msg || t.quality.photoErrorFallback);
      }
    } finally {
      window.clearTimeout(timeoutId);
      if (abortControllerRef.current === controller) {
        abortControllerRef.current = null;
      }
      setLoading(false);
    }
  };

  const handleSelectedFile = async (file: File) => {
    setErrorMsg(null);

    if (!isSupportedImageFile(file)) {
      setErrorMsg(t.quality.invalidFileType);
      return;
    }

    if (file.size > MAX_FILE_BYTES) {
      setErrorMsg(t.quality.fileTooLarge);
      return;
    }

    try {
      const processed = await processImageFile(file);
      // Instant preview immediately before/during upload
      setPreviewUrl(processed.base64);
      onSetGradingResult(null);
      await runGeminiGrading(processed.base64, processed.mimeType);
    } catch (err: unknown) {
      if (err instanceof Error && err.message === 'HEIC_UNSUPPORTED') {
        setErrorMsg(t.quality.heicUnsupported);
      } else {
        setErrorMsg(t.quality.photoErrorFallback);
      }
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    await handleSelectedFile(file);
  };

  const handleDrop = async (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setDragOver(false);
    if (loading) return;
    const file = e.dataTransfer.files?.[0];
    if (!file) return;
    await handleSelectedFile(file);
  };

  const handleCancelRequest = () => {
    cancelRequestedRef.current = true;
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    setLoading(false);
  };

  const handleRetryLast = async () => {
    if (!lastPreparedImageRef.current) return;
    await runGeminiGrading(
      lastPreparedImageRef.current.base64,
      lastPreparedImageRef.current.mimeType
    );
  };

  const handleAnalyzeSamplePhoto = async () => {
    try {
      setErrorMsg(null);
      const { base64, mimeType } = await urlToCompressedBase64(crop.sampleImage);
      onSetGradingResult(null);
      await runGeminiGrading(base64, mimeType);
    } catch {
      setLoading(false);
      setErrorMsg(t.quality.photoErrorFallback);
    }
  };

  const handleUseSampleResult = () => {
    setErrorMsg(null);
    setPreviewUrl(crop.sampleImage);
    lastPreparedImageRef.current = null;
    const normalizedGrade: GradeLetter =
      crop.sampleGradingResult.grade === 'A' ||
      crop.sampleGradingResult.grade === 'B' ||
      crop.sampleGradingResult.grade === 'C'
        ? crop.sampleGradingResult.grade
        : 'B';
    const sample: GradingResult = {
      ...crop.sampleGradingResult,
      grade: normalizedGrade,
      confidence: crop.sampleGradingResult.confidence ?? 88,
      is_valid_crop_photo: true,
      photo_quality_note: crop.sampleGradingResult.photo_quality_note || '',
      imagePreview: crop.sampleImage,
      isSample: true,
      timestamp: new Date().toISOString(),
    };
    onSetGradingResult(sample);
    setOfficerGrade(sample.grade);
  };

  const handleClear = () => {
    cancelRequestedRef.current = true;
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    lastPreparedImageRef.current = null;
    setLoading(false);
    setPreviewUrl(null);
    setErrorMsg(null);
    onSetGradingResult(null);
  };

  const activeGrade = gradingResult?.grade || 'B';
  const gradeRule = crop.gradeRules[activeGrade] || crop.gradeRules.B;

  const invalidCropDetected = Boolean(
    gradingResult && gradingResult.is_valid_crop_photo === false
  );
  const lowConfidence = Boolean(
    gradingResult &&
      gradingResult.is_valid_crop_photo !== false &&
      typeof gradingResult.confidence === 'number' &&
      gradingResult.confidence < 60
  );

  const displayedPreview = previewUrl || gradingResult?.imagePreview || null;
  const photoGuideLabel =
    lang === 'hi'
      ? 'दिन की रोशनी · एक परत · 30–40 सेमी'
      : lang === 'kn'
        ? 'ಹಗಲು ಬೆಳಕು · ಒಂದೇ ಪದರ · 30–40 ಸೆಂ.ಮೀ'
        : lang === 'mr'
          ? 'दिवसाचा प्रकाश · एक थर · 30–40 सेंमी'
          : 'Daylight · One layer · 30–40 cm';

  return (
    <>
    <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-start">
      {/* Left Column: Capture / Upload / Drag-and-Drop */}
      <section
        className="md:col-span-5 fs-card p-4 space-y-4 transition-colors"
        onDragOver={(e) => {
          e.preventDefault();
          if (!loading) setDragOver(true);
        }}
        onDragLeave={(e) => {
          e.preventDefault();
          setDragOver(false);
        }}
        onDrop={handleDrop}
        style={{
          borderColor: dragOver ? 'var(--fs-primary)' : 'var(--fs-border)',
          backgroundColor: dragOver ? 'var(--fs-primary-soft)' : 'var(--fs-card)',
        }}
      >
        <div>
          <h2 className="text-[20px] font-semibold">
            {t.quality.uploadTitle} · {localizedCrop}
          </h2>
          <p className="text-[14px] mt-1" style={{ color: 'var(--fs-text-muted)' }}>
            {t.quality.uploadHint}
          </p>
          <p className="text-[12px] mt-2 rounded-lg px-3 py-2" style={{ backgroundColor: 'var(--fs-card-muted)', color: 'var(--fs-text-muted)' }}>
            {lang === 'hi'
              ? 'उपज को सफ़ेद कपड़े पर एक परत में फैलाएं, दिन की रोशनी में 30-40 सेमी दूर से फ़ोटो लें।'
              : lang === 'kn'
                ? 'ಬೆಳೆಯನ್ನು ಒಂದು ಬಿಳಿ ಬಟ್ಟೆಯ ಮೇಲೆ ಒಂದೇ ಹಂತದಲ್ಲಿ ಹರಡಿ, ಹಗಲು ಬೆಳಕಿನಲ್ಲಿ 30-40 ಸೆಂ.ಮೀ ದೂರದಿಂದ ಚಿತ್ರ ತೆಗೆಯಿರಿ.'
                : lang === 'mr'
                  ? 'उत्पादन पांढऱ्या कापडावर एक थरात पसरवा; दिवसा उजेडात 30-40 सेंमी अंतरावरून फोटो काढा.'
                  : 'Spread produce in one layer on a plain cloth, photograph in daylight from 30-40 cm away.'}
          </p>
        </div>

        <div
          className="relative h-36 rounded-2xl border-2 border-dashed flex items-center justify-center"
          style={{
            borderColor: 'var(--fs-primary)',
            backgroundColor: 'var(--fs-primary-soft)',
          }}
        >
          <div className="text-center space-y-1 px-8">
            <span className="text-[40px]" aria-hidden="true">{crop.emoji}</span>
            <p className="text-[13px] font-semibold">{photoGuideLabel}</p>
          </div>
          {[
            'top-2 left-2 border-t-4 border-l-4',
            'top-2 right-2 border-t-4 border-r-4',
            'bottom-2 left-2 border-b-4 border-l-4',
            'bottom-2 right-2 border-b-4 border-r-4',
          ].map((corner) => (
            <span
              key={corner}
              className={`absolute w-6 h-6 rounded-sm ${corner}`}
              style={{ borderColor: 'var(--fs-primary)' }}
              aria-hidden="true"
            />
          ))}
        </div>

        <input
          ref={cameraInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          onChange={handleFileChange}
          className="hidden"
        />
        <input
          ref={uploadInputRef}
          type="file"
          accept="image/jpeg,image/jpg,image/png,image/webp,image/heic,image/heif,.heic,.heif,.jpg,.jpeg,.png,.webp"
          onChange={handleFileChange}
          className="hidden"
        />

        <div className="space-y-2">
          <button
            type="button"
            disabled={loading}
            onClick={() => cameraInputRef.current?.click()}
            className="fs-tap w-full min-h-[48px] rounded-xl text-white font-semibold text-[16px] flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
            style={{ backgroundColor: 'var(--fs-primary)' }}
          >
            <Camera className="w-5 h-5" />
            <span>{t.quality.takePhotoBtn}</span>
          </button>

          <button
            type="button"
            disabled={loading}
            onClick={() => uploadInputRef.current?.click()}
            className="fs-tap w-full min-h-[44px] rounded-xl border font-semibold text-[14px] flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
            style={{
              backgroundColor: 'var(--fs-card-muted)',
              borderColor: 'var(--fs-border)',
            }}
          >
            <Upload className="w-4 h-4" />
            <span>{t.quality.uploadPhotoBtn}</span>
          </button>
        </div>

        {/* Laptop drag-and-drop cue & supported format info */}
        <div
          className="rounded-xl border border-dashed p-3 text-center space-y-1"
          style={{
            borderColor: dragOver ? 'var(--fs-primary)' : 'var(--fs-border)',
            backgroundColor: 'var(--fs-card-muted)',
          }}
        >
          <p className="text-[12px] font-semibold hidden md:block">
            {t.quality.dropHint}
          </p>
          <p className="text-[12px]" style={{ color: 'var(--fs-text-muted)' }}>
            {t.quality.acceptedFormatsHint}
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2 pt-2 border-t" style={{ borderColor: 'var(--fs-border)' }}>
          <button
            type="button"
            disabled={loading}
            onClick={handleAnalyzeSamplePhoto}
            className="fs-tap min-h-[44px] px-2 rounded-xl border text-[12px] font-semibold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
            style={{
              borderColor: 'var(--fs-border)',
              color: 'var(--fs-primary)',
            }}
          >
            <Sparkles className="w-4 h-4 shrink-0" />
            <span className="truncate">{t.quality.useSamplePhotoBtn}</span>
          </button>

          <button
            type="button"
            disabled={loading}
            onClick={handleUseSampleResult}
            className="fs-tap min-h-[44px] px-2 rounded-xl border text-[12px] font-semibold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
            style={{
              borderColor: 'var(--fs-border)',
              color: 'var(--fs-text)',
            }}
          >
            <ImageIcon className="w-4 h-4 shrink-0" />
            <span className="truncate">{t.quality.useSampleResultBtn}</span>
          </button>
        </div>
      </section>

      {/* Right Column: Instant Preview / Loading / Error / Validation / Result */}
      <div className="md:col-span-7 space-y-4">
        {/* Instant Preview Card whenever a photo is selected and not yet showing the full graded card */}
        {displayedPreview && (!gradingResult || invalidCropDetected) && !loading && (
          <section className="fs-card p-4 space-y-3">
            <div className="overflow-hidden rounded-xl border" style={{ borderColor: 'var(--fs-border)' }}>
              <img
                src={displayedPreview}
                alt={`${localizedCrop} preview`}
                referrerPolicy="no-referrer"
                className="w-full h-52 object-cover"
              />
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => cameraInputRef.current?.click()}
                className="fs-tap min-h-[44px] px-4 rounded-xl border text-[14px] font-semibold flex items-center gap-1.5 cursor-pointer"
                style={{
                  backgroundColor: 'var(--fs-card-muted)',
                  borderColor: 'var(--fs-border)',
                }}
              >
                <Camera className="w-4 h-4" />
                <span>{t.quality.retakeBtn}</span>
              </button>
              <button
                type="button"
                onClick={handleClear}
                className="fs-tap min-h-[44px] px-4 rounded-xl border text-[14px] font-semibold flex items-center gap-1.5 cursor-pointer"
                style={{
                  borderColor: 'var(--fs-border)',
                  color: 'var(--fs-danger)',
                }}
              >
                <Trash2 className="w-4 h-4" />
                <span>{t.quality.removeBtn}</span>
              </button>
            </div>
          </section>
        )}

        {errorMsg && (
          <section
            role="alert"
            className="fs-card p-4 flex items-start gap-3"
            style={{
              backgroundColor: 'var(--fs-danger-soft)',
              borderColor: 'var(--fs-danger)',
            }}
          >
            <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" style={{ color: 'var(--fs-danger)' }} />
            <div className="min-w-0 flex-1 space-y-3">
              <p className="text-[14px] font-semibold" style={{ color: 'var(--fs-danger)' }}>
                {errorMsg}
              </p>
              <div className="flex flex-wrap gap-2">
                {lastPreparedImageRef.current && (
                  <button
                    type="button"
                    onClick={handleRetryLast}
                    className="fs-tap min-h-[44px] px-4 rounded-xl text-white text-[12px] font-semibold flex items-center gap-1.5 cursor-pointer"
                    style={{ backgroundColor: 'var(--fs-primary)' }}
                  >
                    <RotateCcw className="w-4 h-4" />
                    <span>{t.quality.tryAgainBtn}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleUseSampleResult}
                  className="fs-tap min-h-[44px] px-4 rounded-xl border text-[12px] font-semibold cursor-pointer"
                  style={{
                    backgroundColor: 'var(--fs-card)',
                    borderColor: 'var(--fs-border)',
                  }}
                >
                  {t.quality.useSampleResultBtn}
                </button>
              </div>
            </div>
          </section>
        )}

        {loading && (
          <section className="fs-card p-4 space-y-4" aria-busy="true">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[14px] font-semibold" style={{ color: 'var(--fs-primary)' }}>
                {t.quality.analyzingText}
              </p>
              <button
                type="button"
                onClick={handleCancelRequest}
                className="fs-tap min-h-[44px] px-3 rounded-xl border text-[12px] font-semibold flex items-center gap-1.5 cursor-pointer"
                style={{
                  backgroundColor: 'var(--fs-card-muted)',
                  borderColor: 'var(--fs-border)',
                }}
              >
                <X className="w-4 h-4" />
                <span>{t.quality.cancelBtn}</span>
              </button>
            </div>
            {displayedPreview && (
              <ScanOverlay
                src={displayedPreview}
                alt={`${localizedCrop} batch preview`}
                analyzing
                label={t.quality.analyzingText}
              />
            )}
            <div className="grid grid-cols-3 gap-2">
              <div className="fs-skeleton h-16 rounded-xl" />
              <div className="fs-skeleton h-16 rounded-xl" />
              <div className="fs-skeleton h-16 rounded-xl" />
            </div>
            <div className="fs-skeleton h-20 rounded-xl" />
          </section>
        )}

        {!loading && !gradingResult && !errorMsg && !displayedPreview && (
          <section className="fs-card-muted p-6 text-center space-y-2">
            <div
              className="w-12 h-12 rounded-xl mx-auto flex items-center justify-center"
              style={{
                backgroundColor: 'var(--fs-primary-soft)',
                color: 'var(--fs-primary)',
              }}
            >
              <Camera className="w-6 h-6" />
            </div>
            <h3 className="text-[16px] font-semibold">{t.quality.emptyStateTitle}</h3>
            <p className="text-[14px] max-w-sm mx-auto" style={{ color: 'var(--fs-text-muted)' }}>
              {t.quality.emptyStateDesc}
            </p>
          </section>
        )}

        {/* Invalid / non-crop photo rejection view (never assigns a grade) */}
        {!loading && invalidCropDetected && gradingResult && (
          <section
            role="alert"
            className="fs-card p-4 space-y-3"
            style={{
              backgroundColor: 'var(--fs-warning-soft)',
              borderColor: 'var(--fs-warning)',
            }}
          >
            <div className="flex items-start gap-3">
              <AlertTriangle
                className="w-5 h-5 shrink-0 mt-0.5"
                style={{ color: 'var(--fs-warning)' }}
              />
              <div className="space-y-1">
                <p className="text-[14px] font-semibold" style={{ color: 'var(--fs-text)' }}>
                  {t.quality.invalidCropPhotoMsg.replace('{crop}', localizedCrop)}
                </p>
                {gradingResult.photo_quality_note && (
                  <p className="text-[12px]" style={{ color: 'var(--fs-text-muted)' }}>
                    {gradingResult.photo_quality_note}
                  </p>
                )}
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => uploadInputRef.current?.click()}
                className="fs-tap min-h-[44px] px-4 rounded-xl text-white text-[12px] font-semibold cursor-pointer"
                style={{ backgroundColor: 'var(--fs-primary)' }}
              >
                {t.quality.uploadPhotoBtn}
              </button>
              <button
                type="button"
                onClick={handleUseSampleResult}
                className="fs-tap min-h-[44px] px-4 rounded-xl border text-[12px] font-semibold cursor-pointer"
                style={{
                  backgroundColor: 'var(--fs-card)',
                  borderColor: 'var(--fs-border)',
                }}
              >
                {t.quality.useSampleResultBtn}
              </button>
            </div>
          </section>
        )}

        {/* Valid grading result */}
        {!loading && gradingResult && !invalidCropDetected && (
          <>
            <section className="fs-card p-4 space-y-4 fs-pop">
              {displayedPreview && (
                <div className="space-y-2">
                  <div className="overflow-hidden rounded-xl border" style={{ borderColor: 'var(--fs-border)' }}>
                    <img
                      src={displayedPreview}
                      alt={`${localizedCrop} graded batch`}
                      referrerPolicy="no-referrer"
                      className="w-full h-52 object-cover"
                    />
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => cameraInputRef.current?.click()}
                      className="fs-tap min-h-[44px] px-3 rounded-xl border text-[12px] font-semibold flex items-center gap-1.5 cursor-pointer"
                      style={{
                        backgroundColor: 'var(--fs-card-muted)',
                        borderColor: 'var(--fs-border)',
                      }}
                    >
                      <Camera className="w-4 h-4" />
                      <span>{t.quality.retakeBtn}</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleClear}
                      className="fs-tap min-h-[44px] px-3 rounded-xl border text-[12px] font-semibold flex items-center gap-1.5 cursor-pointer"
                      style={{
                        borderColor: 'var(--fs-border)',
                        color: 'var(--fs-danger)',
                      }}
                    >
                      <Trash2 className="w-4 h-4" />
                      <span>{t.quality.removeBtn}</span>
                    </button>
                  </div>
                </div>
              )}

              {(lowConfidence || gradingResult.photo_quality_note) && (
                <div
                  className="rounded-xl border p-3 flex items-start gap-2.5 text-[12px]"
                  style={{
                    backgroundColor: 'var(--fs-warning-soft)',
                    borderColor: 'var(--fs-warning)',
                  }}
                >
                  <AlertTriangle
                    className="w-4 h-4 shrink-0 mt-0.5"
                    style={{ color: 'var(--fs-warning)' }}
                  />
                  <div className="space-y-0.5">
                    {lowConfidence && (
                      <p className="font-semibold" style={{ color: 'var(--fs-warning)' }}>
                        {t.quality.lowConfidenceWarning}
                      </p>
                    )}
                    {gradingResult.photo_quality_note && (
                      <p style={{ color: 'var(--fs-text)' }}>{gradingResult.photo_quality_note}</p>
                    )}
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-3">
                  <GradeRing
                    grade={gradingResult.grade}
                    score={gradingResult.quality_score}
                    ariaLabel={`${t.track.gradeLabel} ${gradingResult.grade}, ${t.quality.qualityScore} ${gradingResult.quality_score}/100`}
                  />
                  <div>
                    <p className="text-[16px] font-semibold">{gradeRule.label}</p>
                    <p className="text-[12px]" style={{ color: 'var(--fs-text-muted)' }}>
                      {t.quality.sizeClass}: {gradingResult.size_class}
                      {typeof gradingResult.confidence === 'number'
                        ? ` · ${t.quality.confidenceLabel}: ${gradingResult.confidence}%`
                        : ''}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {gradingResult.isSample && (
                    <span
                      className="text-[12px] font-semibold px-2.5 py-1 rounded-xl"
                      style={{
                        backgroundColor: 'var(--fs-card-muted)',
                        color: 'var(--fs-text-muted)',
                      }}
                    >
                      {t.quality.sampleBadge}
                    </span>
                  )}
                  {gradingResult.overriddenByOfficer ? (
                    <span
                      className="text-[12px] font-semibold px-2.5 py-1 rounded-xl"
                      style={{
                        backgroundColor: 'var(--fs-warning-soft)',
                        color: 'var(--fs-warning)',
                      }}
                    >
                      {t.quality.overriddenTag}
                    </span>
                  ) : gradingResult.officerName ? (
                    <span
                      className="text-[12px] font-semibold px-2.5 py-1 rounded-xl"
                      style={{
                        backgroundColor: 'var(--fs-success-soft)',
                        color: 'var(--fs-success)',
                      }}
                    >
                      {t.quality.confirmedTag}
                    </span>
                  ) : null}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div className="fs-card-muted p-3">
                  <p className="text-[12px]" style={{ color: 'var(--fs-text-muted)' }}>
                    {t.quality.defectPct}
                  </p>
                  <p className="font-mono-num text-[20px] font-semibold mt-0.5">
                    {gradingResult.defect_percentage}%
                  </p>
                </div>
                <div className="fs-card-muted p-3">
                  <p className="text-[12px]" style={{ color: 'var(--fs-text-muted)' }}>
                    {t.quality.priceFactor}
                  </p>
                  <p className="font-mono-num text-[20px] font-semibold mt-0.5" style={{ color: 'var(--fs-primary)' }}>
                    {gradeRule.priceFactor.toFixed(2)}x
                  </p>
                </div>
              </div>

              <div
                className="rounded-xl border p-4 space-y-2"
                style={{
                  backgroundColor: 'var(--fs-primary-soft)',
                  borderColor: 'var(--fs-border)',
                }}
              >
                <p className="text-[12px] font-semibold" style={{ color: 'var(--fs-primary)' }}>
                  {t.quality.whyThisGrade}
                </p>
                <p className="text-[14px]">{gradingResult.explanation}</p>

                <div className="pt-1">
                  <p className="text-[12px] font-semibold" style={{ color: 'var(--fs-text-muted)' }}>
                    {t.quality.defectsFound}:
                  </p>
                  {gradingResult.defects_found.length > 0 ? (
                    <p className="text-[12px] mt-0.5 font-semibold">
                      {gradingResult.defects_found.join(' · ')}
                    </p>
                  ) : (
                    <p className="text-[12px] mt-0.5" style={{ color: 'var(--fs-success)' }}>
                      {t.quality.noDefectsFound}
                    </p>
                  )}
                </div>
              </div>

              {gradingResult.officerNote && (
                <p className="text-[12px]" style={{ color: 'var(--fs-text-muted)' }}>
                  Officer note: {gradingResult.officerNote}
                </p>
              )}

              <p className="text-[12px] flex items-start gap-2" style={{ color: 'var(--fs-text-muted)' }}>
                <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5" style={{ color: 'var(--fs-primary)' }} />
                <span>{t.quality.aiEstimateNotice}</span>
              </p>

              <div className="flex gap-2 pt-1">
                <button
                  type="button"
                  onClick={handleClear}
                  className="fs-tap min-h-[44px] px-4 rounded-xl border text-[14px] font-semibold flex items-center gap-1.5 cursor-pointer"
                  style={{ borderColor: 'var(--fs-border)' }}
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>{t.quality.clearResult}</span>
                </button>
                {role === 'farmer' && (
                  <button
                    type="button"
                    onClick={onProceedToSell}
                    className="fs-tap hidden md:flex flex-1 min-h-[48px] px-4 rounded-xl text-white text-[16px] font-semibold items-center justify-center gap-2 cursor-pointer"
                    style={{ backgroundColor: 'var(--fs-primary)' }}
                  >
                    <span>{t.quality.proceedToSell}</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                )}
              </div>
            </section>

            {/* Officer Verification Panel */}
            {role === 'officer' && (
              <section className="fs-card p-4 space-y-3" style={{ borderColor: 'var(--fs-primary)' }}>
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-5 h-5" style={{ color: 'var(--fs-primary)' }} />
                  <div>
                    <h3 className="text-[16px] font-semibold">{t.quality.officerPanelTitle}</h3>
                    <p className="text-[12px]" style={{ color: 'var(--fs-text-muted)' }}>
                      {t.quality.officerPanelDesc}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    onOfficerDecision(
                      gradingResult.grade,
                      officerNote || 'AI grade verified at procurement gate',
                      false
                    )
                  }
                  className="fs-tap w-full min-h-[48px] rounded-xl text-white font-semibold text-[16px] flex items-center justify-center gap-2 cursor-pointer"
                  style={{ backgroundColor: 'var(--fs-success)' }}
                >
                  <CheckCircle2 className="w-5 h-5" />
                  <span>
                    {t.quality.confirmAiGrade} (Grade {gradingResult.grade})
                  </span>
                </button>

                <div className="pt-3 border-t space-y-2" style={{ borderColor: 'var(--fs-border)' }}>
                  <p className="text-[12px] font-semibold">{t.quality.overrideGradeLabel}</p>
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
                        Grade {g} ({crop.gradeRules[g].priceFactor.toFixed(2)}x)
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
                        officerNote || `Updated to Grade ${officerGrade} after physical inspection`,
                        true
                      )
                    }
                    className="fs-tap w-full min-h-[44px] rounded-xl font-semibold text-[14px] text-white cursor-pointer"
                    style={{ backgroundColor: 'var(--fs-warning)' }}
                  >
                    {t.quality.applyOverride}
                  </button>
                </div>
              </section>
            )}
          </>
        )}
      </div>
    </div>
    {role === 'farmer' && gradingResult && !invalidCropDetected && (
      <div
        className="fixed inset-x-0 z-30 px-4 py-2 md:hidden border-t backdrop-blur"
        style={{
          bottom: 'calc(60px + env(safe-area-inset-bottom))',
          backgroundColor: 'color-mix(in srgb, var(--fs-bg) 92%, transparent)',
          borderColor: 'var(--fs-border)',
        }}
      >
        <button
          type="button"
          onClick={onProceedToSell}
          className="fs-tap w-full min-h-[48px] rounded-xl text-white text-[16px] font-semibold flex items-center justify-center gap-2 cursor-pointer shadow-lg"
          style={{ backgroundColor: 'var(--fs-primary)' }}
        >
          <span>{t.quality.proceedToSell}</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    )}
    </>
  );
};
