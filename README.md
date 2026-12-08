# FasalSetu — Crop to market, made clear.

FasalSetu is a mobile-first web application for Indian farmers that connects AI-assisted crop quality grading, mandi price analytics and 7-day forecasting, transparent net-return comparison, digital procurement slot booking, and QR-verified batch tracking into one workflow.

**Launch crops:** Onion (deepest end-to-end journey), Tomato, Potato, Wheat.

---

## 1. How to Run

1. **Install dependencies**
   ```bash
   npm install
   ```

2. **Configure environment variables**
   Copy `.env.example` to `.env` and set your Gemini API key:
   ```env
   GEMINI_API_KEY=your_gemini_api_key_here
   ```
   *(In AI Studio, `GEMINI_API_KEY` is injected automatically from Secrets. The key is read strictly on the Express server in `server.ts` and never sent to the browser.)*

3. **Start the development server (port 3000)**
   ```bash
   npm run dev
   ```

4. **Production build & start**
   ```bash
   npm run build
   npm start
   ```

---

## 2. How to Add a New Crop

All crop definitions live in `src/config/crops.js` inside `CROPS_CONFIG`. Adding a new crop requires **only adding one config object**—no screen duplication or JSX edits:

```js
{
  id: 'soybean',
  name: 'Soybean',
  emoji: '🫘',
  varietyNote: 'JS-335 / Yellow',
  originRegion: 'Ujjain, Madhya Pradesh (MP)',
  unit: 'kg',
  defaultQuantityKg: 1500,
  sampleImage: '/src/assets/images/sample_wheat_batch_1794887394558.jpg',
  defectTypes: ['split beans', 'moisture discoloration', 'foreign matter', 'pod husks'],
  sizeClasses: ['Bold Clean', 'Standard FAQ', 'Mixed'],
  gradeRules: {
    A: { label: 'Grade A (Prime FAQ)', maxDefectPct: 4, priceFactor: 1.0 },
    B: { label: 'Grade B (Standard)', maxDefectPct: 12, priceFactor: 0.88 },
    C: { label: 'Grade C (Oil Mill)', maxDefectPct: 100, priceFactor: 0.7 },
  },
  priceSource: {
    label: 'Demo data (Agmarknet-ready: Ujjain & Indore APMC)',
    agmarknetCommodity: 'Soyabean',
    state: 'Madhya Pradesh',
  },
  sampleGradingResult: {
    grade: 'A',
    quality_score: 90,
    defect_percentage: 3.5,
    size_class: 'Bold Clean',
    defects_found: ['minor split beans (~2%)'],
    explanation: 'Grade A assigned: clean uniform beans with under 4% splits and low moisture.',
    isSample: true,
  },
}
```

Optionally add mandi rows in `src/data/demoMarketData.ts` (`DEMO_MARKETS_BY_CROP.soybean`, `DEMO_BUYERS_BY_CROP.soybean`). If omitted, `getMarketsForCrop` and `getBuyersForCrop` fall back gracefully.

---

## 3. How to Swap in a Custom CNN (MobileNet / EfficientNet) Endpoint

Currently, `POST /api/grade-crop` in `server.ts` calls `gemini-4-hydrogen` in structured JSON mode. To route grading to a custom fine-tuned MobileNetV3 / EfficientNet-B0 inference service (e.g. FastAPI / ONNX Runtime / TensorFlow Serving):

1. Deploy your inference endpoint returning:
   ```json
   {
     "grade": "B",
     "quality_score": 82,
     "defect_percentage": 8.4,
     "size_class": "Medium-Large (48-58mm)",
     "defects_found": ["bruising", "damaged skin"],
     "explanation": "Grade reduced from A to B because ~8.4% of visible bulbs show surface bruising."
   }
   ```
2. Update `POST /api/grade-crop` in `server.ts` to forward `{ cropId, imageBase64, mimeType }` to your CNN microservice (`process.env.CROP_CNN_URL`) and return the JSON response directly (optionally using Gemini only to generate localized farmer explanations in Hindi/Kannada/Marathi).

---

## 4. How to Replace & Evaluate the Price Forecast Model

All forecasting logic lives behind a single function:
`getForecast(crop, market)` in **`src/lib/forecast.js`**.

### Current Demo Implementation
- Computes a damped linear trend (`phi = 0.84`) over the last 7 days of demo prices.
- Adds a clearly labelled synthetic weekly-cycle term (`weeklyCycleTerm`) to illustrate day-of-week arrival patterns.
- Computes prediction intervals (`bandLow`, `bandHigh`) widening proportionally to `sqrt(horizon)`.

### Swapping for a Trained Model (Prophet / ARIMA / LSTM)
1. Train a time-series model (Prophet, SARIMAX/ARIMA, or LSTM/Temporal Fusion Transformer) on historical **Agmarknet / data.gov.in** daily modal prices enriched with:
   - Daily arrivals (tonnes)
   - Local rainfall & temperature anomalies
   - Indian festival & harvest calendar flags
2. Serve the 7-day forecast from a backend route (e.g. `GET /api/forecast?crop=onion&market=lasalgaon`) and update `getForecast(crop, market)` in `src/lib/forecast.js` to return the same contract (`combinedSeries`, `peak`, `recommendation`, `expectedChange`).

### Evaluation Protocol (Required Before Production)
- **Temporal hold-out split**: Hold out the **last 30 days** of real Agmarknet series (never random k-fold, to avoid temporal leakage).
- **Naive baseline**: Compare every forecast horizon (`h = 1, 3, 7` days) against a persistence baseline (`"tomorrow = today"`, `y_hat[t+h] = y[t]`).
- **Metrics to report**:
  - **MAE** (`mean(|y - y_hat|)`) in `Rs/kg`
  - **MAPE** (`mean(|y - y_hat| / y) * 100`) in `%`
  - **80% / 90% Interval Coverage** (fraction of true hold-out prices falling inside `[bandLow, bandHigh]`).
  Only promote a model if it beats the persistence baseline on 3-day and 7-day horizons across peak and lean seasons.

---

## 5. Limitations

- **Demo Market & Buyer Data**: Mandi prices, arrivals, seasonal averages, smart alerts, and buyer quotes in `src/data/demoMarketData.ts` are **Demo data** structured for Agmarknet / data.gov.in integration. They are not live market feeds.
- **Unvalidated Demo Forecast**: The default `getForecast()` uses a damped 7-day trend plus a synthetic weekly-cycle term on demo prices. It is not a validated predictive model or financial guarantee.
- **AI Quality Estimate vs Final Decision**: Computer vision grading inspects only visible surface produce in a single photo and cannot measure internal rot, core moisture, or hidden sack layers. The procurement officer always makes the final grading decision.
- **Role Switch & Persistence**: Demo mode runs in memory and resets on demand without touching real local accounts. Local accounts store only a salted SHA-256 hash and the last 4 Aadhaar digits in `localStorage`.
- **Web Speech API**: Voice recognition (`SpeechRecognition`) availability varies by browser and requires microphone permission; quick-tap voice query buttons are provided as a fallback.

---

## 6. Demo Logins & Prototype Credentials

Use **Try Demo** in the top-right corner of the login screen for instant pre-filled access with a built-in **Farmer / Officer** switcher, **or** sign in via the Login screen:

- **Farmer (12-digit Verhoeff-valid test Aadhaar + simulated OTP)**:
  - Test Aadhaar 1: `4991 1866 5246`
  - Test Aadhaar 2: `2341 2341 2346`
  - Simulated 6-digit OTP: `123456` (30-second resend timer, 3-attempt limit)
  - New Aadhaar numbers automatically open the **Create account** form (`name`, `mobile`, `village/district/state`, `language`, `consent`).
- **Procurement Officer (seeded IDs, no self sign-up)**:
  - Officer IDs: `OFF-MH-101` (Suresh Kulkarni, Nashik), `OFF-KA-204` (Lakshmi Narayana, Kolar), or `OFF-UP-309` (Rajeev Tiwari, Agra)
  - Simulated 6-digit OTP: `123456`

---

## 7. Production Requirements (Aadhaar eKYC, Gemini Key & Price Security)

- **Gemini API Key Handling**: `GEMINI_API_KEY` is read strictly on the Express server (`process.env.GEMINI_API_KEY` in `server.ts`) inside `POST /api/grade-crop` and is never exposed in client code or the Vite bundle. Photos are resized on the client (max 1280px longest side, 80% JPEG, EXIF orientation corrected) before upload, with a 20-second timeout, cancel/retry controls, and strict schema validation.
- **Aadhaar Compliance & Legal Review**: This prototype **never** calls any live UIDAI endpoint and stores only a salted SHA-256 hash plus the last 4 digits (`"We store only the last 4 digits of your Aadhaar."`). Any production rollout **must** integrate with a **UIDAI-licensed KUA/ASA eKYC gateway or DigiLocker** and undergo formal **legal and privacy compliance review** under the Aadhaar Act and DPDP Act.
- **Server-Side Security Rules for Official Prices**: Client-side checks (`canEditPrice(role)`) and route guards (`guardTabForRole`) protect the UI and local write layer, **but real security requires server-side enforcement**. Before going live, enforce role claims via **Firebase Security Rules**, **Supabase Row-Level Security (RLS)**, or an authenticated Express/API middleware so only verified `officer` tokens can write official crop/grade/market prices and audit log entries.

---

## 8. Role-Based Walkthrough

1. **Login or Try Demo**: Open the landing page and tap **Try Demo** (top right), or sign in with Aadhaar `4991 1866 5246` + OTP `123456`.
2. **Farmer flow**: Inspect **Home**, run AI grading on **Quality** (take photo, upload JPG/PNG/WEBP/HEIC, drag-and-drop on laptop, or **Load sample result**), check 7-day forecast on **Prices**, compare net returns across the procurement centre and read-only demo buyers on **Sell**, book a procurement slot on **Queue**, and follow the 6-stage QR batch record on **Track**.
3. **Officer flow**: Switch to **Officer** in the demo switcher (or sign in with `OFF-MH-101` + OTP `123456`), confirm or override AI grades on **Quality**/**Track** (*"Overridden by officer"*), advance the procurement queue on **Queue**, and publish official mandi price updates with mandatory reason + audit log on **Prices**.


