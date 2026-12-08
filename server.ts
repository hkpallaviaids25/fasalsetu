import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const GRADING_MODEL = process.env.GEMINI_MODEL || 'gemini-3.6-flash';

interface RawGeminiGradePayload {
  total_items_visible?: unknown;
  defective_items_count?: unknown;
  size_class?: unknown;
  defects_found?: unknown;
  explanation?: unknown;
  confidence?: unknown;
  is_valid_crop_photo?: unknown;
  photo_quality_note?: unknown;
}

interface GradeRules {
  A?: { maxDefectPct?: number };
  B?: { maxDefectPct?: number };
}

function readCount(value: unknown): number {
  const count = Number(value);
  if (!Number.isFinite(count) || count < 0 || count > 5000) {
    throw new Error('INVALID_JSON_OBJECT');
  }
  return Math.round(count);
}

function gradeFromRules(defectPct: number, rules: GradeRules): 'A' | 'B' | 'C' {
  const aMax = Number(rules?.A?.maxDefectPct ?? 5);
  const bMax = Number(rules?.B?.maxDefectPct ?? 15);
  return defectPct <= aMax ? 'A' : defectPct <= bMax ? 'B' : 'C';
}

function clampNumber(val: unknown, min: number, max: number, fallback: number): number {
  const num = Number(val);
  if (!Number.isFinite(num)) return fallback;
  return Math.min(max, Math.max(min, num));
}

function validateAndNormalizePayload(rawText: string, gradeRules: GradeRules) {
  const cleaned = rawText
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```\s*$/i, '')
    .trim();

  if (!cleaned) {
    throw new Error('EMPTY_MODEL_RESPONSE');
  }

  const parsed = JSON.parse(cleaned) as RawGeminiGradePayload;
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('INVALID_JSON_OBJECT');
  }

  const isValidCropPhoto = parsed.is_valid_crop_photo === true;
  if (!isValidCropPhoto) {
    return {
      grade: 'C' as const,
      quality_score: 0,
      defect_percentage: 0,
      size_class: 'Unknown',
      defects_found: [],
      explanation: String(parsed.explanation || 'The photo does not clearly show the requested crop.').trim(),
      confidence: 20,
      is_valid_crop_photo: false,
      photo_quality_note: String(parsed.photo_quality_note || 'Retake a clear photo of the requested produce.').trim(),
      modelUsed: GRADING_MODEL,
    };
  }

  const total = readCount(parsed.total_items_visible);
  const bad = readCount(parsed.defective_items_count);
  if (total < 1) throw new Error('INVALID_JSON_OBJECT');
  if (bad > total) throw new Error('INVALID_JSON_OBJECT');

  const defectPercentage = Number(Math.min(100, (bad / total) * 100).toFixed(1));
  const normalizedGrade = gradeFromRules(defectPercentage, gradeRules);
  let confidence = Math.round(clampNumber(parsed.confidence, 0, 100, 50));
  if (total < 5) confidence = Math.min(confidence, 55);
  const qualityScore = Math.round(clampNumber(100 - defectPercentage * 1.5, 0, 100, 70));

  const defectsFound = Array.isArray(parsed.defects_found)
    ? parsed.defects_found.map((d) => String(d).trim()).filter(Boolean).slice(0, 12)
    : [];

  const sizeClass = String(parsed.size_class || 'Mixed').trim() || 'Mixed';
  const explanation =
    String(parsed.explanation || '').trim() ||
    `Inspection counted ${bad} of ${total} visible items. The procurement officer decides the final grade.`;
  const photoQualityNote = String(parsed.photo_quality_note || '').trim();

  return {
    grade: normalizedGrade,
    quality_score: qualityScore,
    defect_percentage: defectPercentage,
    size_class: sizeClass,
    defects_found: defectsFound,
    explanation,
    confidence,
    is_valid_crop_photo: isValidCropPhoto,
    photo_quality_note: photoQualityNote,
    modelUsed: GRADING_MODEL,
  };
}

async function createServer() {
  const app = express();
  app.use(express.json({ limit: '15mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'fasalsetu-api' });
  });

  app.post('/api/grade-crop', async (req, res) => {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      res.status(503).json({
        code: 'MISSING_KEY',
        error: 'Gemini API key is not configured on the server. Check Settings > Secrets.',
      });
      return;
    }

    const { cropId, cropName, defectTypes, gradeRules, imageBase64, mimeType, language } = req.body ?? {};
    if (!cropName || !imageBase64 || !mimeType) {
      res.status(400).json({
        code: 'BAD_REQUEST',
        error: 'Missing cropName, imageBase64, or mimeType.',
      });
      return;
    }

    const allowedMimes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/heic', 'image/heif'];
    const cleanMime = String(mimeType).toLowerCase().split(';')[0].trim();
    if (!allowedMimes.includes(cleanMime)) {
      res.status(400).json({
        code: 'UNSUPPORTED_MIME',
        error: 'Unsupported file format. Please upload a JPG, PNG, WEBP, or HEIC photo.',
      });
      return;
    }

    const cleanBase64 = String(imageBase64).includes(',')
      ? String(imageBase64).split(',')[1]
      : String(imageBase64);

    if (!cleanBase64 || cleanBase64.length < 32) {
      res.status(400).json({
        code: 'EMPTY_IMAGE',
        error: 'Selected image data is empty or unreadable.',
      });
      return;
    }

    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });

    const defectList = Array.isArray(defectTypes)
      ? defectTypes.join(', ')
      : 'surface damage, rot, discoloration';
    const rulesSummary = gradeRules
      ? `Grade A (price factor ${gradeRules.A?.priceFactor ?? 1.0}): <= ${gradeRules.A?.maxDefectPct ?? 5}% defects; Grade B (price factor ${gradeRules.B?.priceFactor ?? 0.88}): <= ${gradeRules.B?.maxDefectPct ?? 15}% defects; Grade C (price factor ${gradeRules.C?.priceFactor ?? 0.7}): > ${gradeRules.B?.maxDefectPct ?? 15}% defects.`
      : 'Grade A: <=5% defects; Grade B: 6-15% defects; Grade C: >15% defects.';

    const targetLang =
      language === 'hi'
        ? 'Hindi'
        : language === 'kn'
        ? 'Kannada'
        : language === 'mr'
        ? 'Marathi'
        : 'English';

    const prompt = [
      `You are a strict agricultural produce quality inspector in an Indian mandi grading ${cropName} (crop id: ${cropId || cropName}).`,
      `STEP 1 - VALIDITY: Set is_valid_crop_photo=false, confidence=20, and explain in photo_quality_note if the photo does not clearly show ${cropName}. Faces, rooms, documents, or another crop are invalid.`,
      `STEP 2 - PHOTO QUALITY: If blurry, dark, glare-heavy, too far away, or items overlap so they cannot be judged, set confidence 35-55 and give a short retake tip in photo_quality_note. Otherwise set photo_quality_note to "".`,
      `STEP 3 - COUNT: Count only distinct ${cropName} items that are clearly visible and countable (total_items_visible). Then count how many show at least one of these defects: ${defectList} (defective_items_count). Do not guess hidden items or items outside the frame. If the items cannot be counted reliably, set confidence below 60 and explain the limitation.`,
      `STEP 4 - DEFECTS: Report only defects you can actually see in defects_found. Ignore soil, shadows, and reflections.`,
      `Grade bands for reference: ${rulesSummary}`,
      `STEP 5 - EXPLANATION: Return 1-2 plain sentences in ${targetLang} that mention the counts, for example "5 of 40 onions show dark patches".`,
    ].join('\n');

    const callModelOnce = async () => {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 25000);

      try {
        const response = await ai.models.generateContent({
          model: GRADING_MODEL,
          contents: {
            parts: [
              {
                inlineData: {
                  mimeType: cleanMime === 'image/jpg' ? 'image/jpeg' : cleanMime,
                  data: cleanBase64,
                },
              },
              {
                text: prompt,
              },
            ],
          },
          config: {
            temperature: 0.1,
            abortSignal: controller.signal,
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                total_items_visible: {
                  type: Type.NUMBER,
                  description: 'Count of individual produce items clearly visible and countable',
                },
                defective_items_count: {
                  type: Type.NUMBER,
                  description: 'Count of visible items with at least one listed defect',
                },
                size_class: {
                  type: Type.STRING,
                  description: 'Size uniformity class such as Large, Medium Mixed, Small, or Bold Grain',
                },
                defects_found: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                  description: 'List of crop-specific defects observed in the photo',
                },
                explanation: {
                  type: Type.STRING,
                  description: 'Plain-language 1-2 sentence explanation of why this grade was assigned',
                },
                confidence: {
                  type: Type.NUMBER,
                  description: 'Model inspection confidence from 0 to 100 based on photo clarity and crop visibility',
                },
                is_valid_crop_photo: {
                  type: Type.BOOLEAN,
                  description: 'True only if the photo visibly shows the requested crop; false for non-crop objects, faces, blank walls, or wrong crops',
                },
                photo_quality_note: {
                  type: Type.STRING,
                  description: 'Short note if photo is blurry, dark, or too far away; empty string if photo is clear',
                },
              },
              required: [
                'total_items_visible',
                'defective_items_count',
                'size_class',
                'defects_found',
                'explanation',
                'confidence',
                'is_valid_crop_photo',
                'photo_quality_note',
              ],
            },
          },
        });

        const finishReason = response.candidates?.[0]?.finishReason;
        if (finishReason && String(finishReason).toUpperCase().includes('SAFETY')) {
          throw new Error('BLOCKED_RESPONSE');
        }

        const rawText = (response.text ?? '').trim();
        return validateAndNormalizePayload(rawText, gradeRules);
      } finally {
        clearTimeout(timer);
      }
    };

    try {
      let result;
      try {
        result = await callModelOnce();
      } catch (firstErr: unknown) {
        const msg = firstErr instanceof Error ? firstErr.message : '';
        const shouldRetryOnce =
          msg === 'EMPTY_MODEL_RESPONSE' ||
          msg === 'INVALID_JSON_OBJECT' ||
          firstErr instanceof SyntaxError;
        if (!shouldRetryOnce) {
          throw firstErr;
        }
        // Retry once on malformed or empty JSON
        result = await callModelOnce();
      }

      res.json(result);
    } catch (error: unknown) {
      const errObj = error as { status?: number; code?: string; name?: string; message?: string };
      const message = errObj?.message || '';
      const status = typeof errObj?.status === 'number' ? errObj.status : 0;

      console.error('Gemini crop grading error:', message || error);

      if (errObj?.name === 'AbortError' || message.toLowerCase().includes('abort')) {
        res.status(504).json({
          code: 'TIMEOUT',
          error: 'Photo check timed out after 25 seconds. Try again with a smaller photo or steady network.',
        });
        return;
      }

      if (status === 429 || message.includes('RESOURCE_EXHAUSTED') || message.toLowerCase().includes('quota')) {
        res.status(429).json({
          code: 'QUOTA_EXCEEDED',
          error: 'Daily AI grading quota or rate limit reached. Please wait a minute or use "Load sample result".',
        });
        return;
      }

      if (
        status === 401 ||
        status === 403 ||
        message.includes('API_KEY_INVALID') ||
        message.includes('PERMISSION_DENIED')
      ) {
        res.status(status || 401).json({
          code: 'INVALID_KEY',
          error: 'Gemini API key is invalid or lacks permission. Check Settings > Secrets.',
        });
        return;
      }

      if (status === 404 || /model.+(not found|not supported|does not exist)/i.test(message)) {
        res.status(502).json({
          code: 'MODEL_UNAVAILABLE',
          error: `The configured Gemini model "${GRADING_MODEL}" is unavailable. Set GEMINI_MODEL to a vision-capable model enabled for your API key, then restart the server.`,
        });
        return;
      }

      if (status === 400) {
        res.status(422).json({
          code: 'MODEL_REQUEST_INVALID',
          error: 'Gemini rejected this grading request. Check that the selected model supports image input and structured JSON output, then try again.',
        });
        return;
      }

      if (
        message === 'BLOCKED_RESPONSE' ||
        message === 'EMPTY_MODEL_RESPONSE' ||
        message === 'INVALID_JSON_OBJECT' ||
        error instanceof SyntaxError
      ) {
        res.status(422).json({
          code: 'BLOCKED_OR_EMPTY',
          error: 'Could not read a valid grading response for this photo. Please try a clearer daylight photo.',
        });
        return;
      }

      res.status(status >= 400 ? status : 500).json({
        code: 'SERVER_ERROR',
        error: message || 'Unable to grade crop image right now. Please try again.',
      });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`FasalSetu server listening on http://0.0.0.0:${PORT}`);
  });
}

createServer().catch((err) => {
  console.error('Failed to start FasalSetu server:', err);
  process.exit(1);
});
