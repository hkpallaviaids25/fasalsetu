import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

interface RawGeminiGradePayload {
  grade?: unknown;
  quality_score?: unknown;
  defect_percentage?: unknown;
  size_class?: unknown;
  defects_found?: unknown;
  explanation?: unknown;
  confidence?: unknown;
  is_valid_crop_photo?: unknown;
  photo_quality_note?: unknown;
}

function clampNumber(val: unknown, min: number, max: number, fallback: number): number {
  const num = Number(val);
  if (!Number.isFinite(num)) return fallback;
  return Math.min(max, Math.max(min, num));
}

function validateAndNormalizePayload(rawText: string) {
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

  const rawGrade = String(parsed.grade ?? '').trim().toUpperCase();
  const normalizedGrade = rawGrade === 'A' || rawGrade === 'B' || rawGrade === 'C' ? rawGrade : 'B';

  const qualityScore = Math.round(clampNumber(parsed.quality_score, 0, 100, 75));
  const defectPercentage = Number(clampNumber(parsed.defect_percentage, 0, 100, 8).toFixed(1));
  const confidence = Math.round(clampNumber(parsed.confidence, 0, 100, 80));

  const isValidCropPhoto =
    typeof parsed.is_valid_crop_photo === 'boolean'
      ? parsed.is_valid_crop_photo
      : String(parsed.is_valid_crop_photo).toLowerCase() !== 'false';

  const defectsFound = Array.isArray(parsed.defects_found)
    ? parsed.defects_found.map((d) => String(d).trim()).filter(Boolean).slice(0, 12)
    : [];

  const sizeClass = String(parsed.size_class || 'Medium Uniform').trim() || 'Medium Uniform';
  const explanation =
    String(parsed.explanation || '').trim() ||
    'AI-assisted inspection completed. The procurement officer decides the final grade.';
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
    modelUsed: 'gemini-4-hydrogen',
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
      `You are an experienced agricultural produce quality inspector in an Indian mandi grading ${cropName} (crop id: ${cropId || cropName}).`,
      `1. First check whether the photo actually shows ${cropName}. If the image shows a face, blank wall, text document, indoor room without produce, or a completely different crop (e.g. tomatoes when asked for ${cropName}), set is_valid_crop_photo = false, confidence = 20, and explain clearly in photo_quality_note and explanation.`,
      `2. Check photo clarity: if the photo is blurry, dark, shadowed, or shot too far away to inspect surface defects reliably, set confidence below 60 (for example 35-55) and put a clear, short tip in photo_quality_note asking for a closer, brighter daylight photo. If clear, set photo_quality_note to "".`,
      `3. Focus specifically on these ${cropName} defects: ${defectList}.`,
      `4. Grading criteria: ${rulesSummary}`,
      `5. Return a concise, plain-language explanation in ${targetLang} (for example: "Grade B because about 12% of visible onions have dark patches").`,
      `6. For defects_found, list only visible defects observed, or an empty array if none are visible.`,
    ].join('\n');

    const callModelOnce = async () => {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 18000);

      try {
        const response = await ai.models.generateContent({
          model: 'gemini-4-hydrogen',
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
            abortSignal: controller.signal,
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                grade: {
                  type: Type.STRING,
                  description: 'Assigned quality grade: A, B, or C',
                },
                quality_score: {
                  type: Type.NUMBER,
                  description: 'Overall quality score from 0 to 100',
                },
                defect_percentage: {
                  type: Type.NUMBER,
                  description: 'Estimated percentage of visible produce with defects from 0 to 100',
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
                'grade',
                'quality_score',
                'defect_percentage',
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
        return validateAndNormalizePayload(rawText);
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
          error: 'Photo check timed out after 20 seconds. Try again with a smaller photo or steady network.',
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
        status === 400 ||
        status === 401 ||
        status === 403 ||
        message.includes('API_KEY_INVALID') ||
        message.includes('PERMISSION_DENIED')
      ) {
        res.status(status >= 400 ? status : 401).json({
          code: 'INVALID_KEY',
          error: 'Gemini API key is invalid or lacks permission. Check Settings > Secrets.',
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
