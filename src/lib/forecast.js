/**
 * FasalSetu Price Forecast Engine (src/lib/forecast.js)
 *
 * All forecast logic lives behind one function: getForecast(crop, market).
 *
 * Default demo implementation:
 * - Damped linear trend over the last 7 days of prices
 * - Labelled demo weekly-cycle harmonic term (day-of-week mandi arrival effect)
 * - Prediction interval (low, high) that widens proportionally to sqrt(horizon)
 *
 * Swapping for a production model:
 * Replace the body of getForecast(crop, market) with an async/sync fetch to your
 * trained Prophet / ARIMA / LSTM endpoint trained on Agmarknet history with
 * arrivals, rainfall, and festival calendar features.
 */

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function formatShortDate(date) {
  return `${date.getDate()} ${MONTHS[date.getMonth()]}`;
}

function formatWeekdayDate(date) {
  return `${WEEKDAYS[date.getDay()]}, ${date.getDate()} ${MONTHS[date.getMonth()]}`;
}

function addDays(baseDate, offsetDays) {
  const d = new Date(baseDate.getTime());
  d.setDate(d.getDate() + offsetDays);
  return d;
}

function round1(n) {
  return Math.round(n * 10) / 10;
}

function round2(n) {
  return Math.round(n * 100) / 100;
}

/**
 * Compute 7-day forecast for a given crop config and market object.
 * @param {object} crop - Crop config from src/config/crops.js
 * @param {object} market - Market entry from src/data/demoMarketData.ts
 */
export function getForecast(crop, market) {
  const rawHistory =
    Array.isArray(market?.history7d) && market.history7d.length >= 2
      ? market.history7d.map((v) => Number(v)).filter((v) => Number.isFinite(v) && v > 0)
      : [];
  const history =
    rawHistory.length >= 2 ? rawHistory : [25, 25.2, 25.4, 25.5, 25.7, 25.9, 26];

  const todayPrice = Math.max(1, history[history.length - 1]);
  const n = history.length;

  // Compute simple daily slope across last 7 days
  let sumX = 0;
  let sumY = 0;
  let sumXY = 0;
  let sumXX = 0;
  for (let i = 0; i < n; i++) {
    sumX += i;
    sumY += history[i];
    sumXY += i * history[i];
    sumXX += i * i;
  }
  const denom = n * sumXX - sumX * sumX || 1;
  const rawSlope = (n * sumXY - sumX * sumY) / denom;

  // Residual standard deviation to scale uncertainty band realistically
  let sse = 0;
  const meanX = sumX / n;
  const meanY = sumY / n;
  const intercept = meanY - rawSlope * meanX;
  for (let i = 0; i < n; i++) {
    const fitted = intercept + rawSlope * i;
    sse += (history[i] - fitted) ** 2;
  }
  const residualStd = Math.max(0.35, Math.sqrt(sse / Math.max(1, n - 2)));

  // Damping factor phi (< 1) so trend flattens gracefully over 7 days
  const phi = 0.84;
  // Labelled demo weekly-cycle amplitude (% of price)
  const cropId = crop?.id || 'onion';
  const cycleAmplitude =
    cropId === 'tomato' ? 0.018 : cropId === 'wheat' ? 0.005 : 0.014;

  const baseDate = new Date();
  baseDate.setHours(0, 0, 0, 0);

  const historyPoints = history.map((price, idx) => {
    const offset = idx - (n - 1);
    const d = addDays(baseDate, offset);
    return {
      dayOffset: offset,
      dateLabel: offset === 0 ? 'Today' : formatShortDate(d),
      weekdayDate: formatWeekdayDate(d),
      actualPrice: round2(price),
      forecastPrice: offset === 0 ? round2(price) : null,
      bandLow: offset === 0 ? round2(price) : null,
      bandHigh: offset === 0 ? round2(price) : null,
      bandRange: offset === 0 ? [round2(price), round2(price)] : null,
      isToday: offset === 0,
    };
  });

  const forecastPoints = [];
  let dampedSum = 0;

  for (let h = 1; h <= 7; h++) {
    dampedSum += Math.pow(phi, h);
    const trendComponent = rawSlope * dampedSum;
    // Labelled demo weekly-cycle term peaking mid-week around h=5
    const weeklyCycleTerm =
      todayPrice * cycleAmplitude * Math.sin(((h + 1) / 7) * 2 * Math.PI - 0.5);

    const predicted = Math.max(1, todayPrice + trendComponent + weeklyCycleTerm);

    // Uncertainty widens with sqrt(horizon)
    const sigmaH = Math.max(todayPrice * 0.016, residualStd * 1.45) * Math.sqrt(h);
    const bandLow = Math.max(1, Math.min(predicted, predicted - 1.28 * sigmaH));
    const bandHigh = Math.max(bandLow, predicted + 1.28 * sigmaH);

    const d = addDays(baseDate, h);
    forecastPoints.push({
      dayOffset: h,
      dateLabel: formatShortDate(d),
      weekdayDate: formatWeekdayDate(d),
      actualPrice: null,
      forecastPrice: round2(predicted),
      bandLow: round2(bandLow),
      bandHigh: round2(bandHigh),
      bandRange: [round2(bandLow), round2(bandHigh)],
      isToday: false,
    });
  }

  const combinedSeries = [...historyPoints, ...forecastPoints];

  // Find peak within next 7 days
  let peak = forecastPoints[0];
  for (const pt of forecastPoints) {
    if (pt.forecastPrice > peak.forecastPrice) {
      peak = pt;
    }
  }

  const pctAboveToday = round1(((peak.forecastPrice - todayPrice) / todayPrice) * 100);
  const shouldHold = pctAboveToday >= 3.0;

  const day1 = forecastPoints[0];
  const day3 = forecastPoints[2];
  const day7 = forecastPoints[6];

  const makeDelta = (pt) => {
    const diffRs = round2(pt.forecastPrice - todayPrice);
    const diffPct = round1(((pt.forecastPrice - todayPrice) / todayPrice) * 100);
    return {
      dateLabel: pt.weekdayDate,
      price: pt.forecastPrice,
      diffRs,
      diffPct,
    };
  };

  return {
    modelName: 'Damped 7-day trend + demo weekly cycle (sqrt-horizon band)',
    isDemoEstimate: true,
    disclaimer:
      'Demo estimate using damped 7-day trend + synthetic weekly-cycle term on demo prices. Not a price guarantee or validated Agmarknet forecast.',
    todayPrice: round2(todayPrice),
    combinedSeries,
    forecast7d: forecastPoints,
    peak: {
      dayOffset: peak.dayOffset,
      dateLabel: peak.dateLabel,
      weekdayDate: peak.weekdayDate,
      price: peak.forecastPrice,
      bandLow: peak.bandLow,
      bandHigh: peak.bandHigh,
      pctAboveToday,
    },
    recommendation: {
      action: shouldHold ? 'HOLD' : 'SELL_SOON',
      holdUntilDate: peak.weekdayDate,
      expectedPeakPrice: peak.forecastPrice,
      pctAboveToday,
      likelyRange: [peak.bandLow, peak.bandHigh],
    },
    expectedChange: {
      tomorrow: makeDelta(day1),
      in3Days: makeDelta(day3),
      in7Days: makeDelta(day7),
    },
  };
}
