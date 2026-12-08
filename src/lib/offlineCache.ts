import { BatchRecord, PriceAlert, QueueToken } from '../types';

const KEYS = {
  PRICES_CACHE: 'fasalsetu_cached_prices_v1',
  FORECAST_CACHE: 'fasalsetu_cached_forecast_v1',
  CENTRES_CACHE: 'fasalsetu_cached_centres_v1',
  TOKEN_CACHE: 'fasalsetu_cached_token_v1',
  BATCH_CACHE: 'fasalsetu_cached_batch_v1',
  ALERTS_CACHE: 'fasalsetu_price_alerts_v1',
  LAST_SYNC: 'fasalsetu_last_sync_v1',
  OFFLINE_PREVIEW: 'fasalsetu_offline_preview_v1',
};

function safeWrite(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

function safeRead<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export function cachePricesAndForecast(cropId: string, markets: unknown, forecast: unknown, centres: unknown) {
  const existingPrices = safeRead<Record<string, unknown>>(KEYS.PRICES_CACHE) || {};
  existingPrices[cropId] = markets;
  safeWrite(KEYS.PRICES_CACHE, existingPrices);

  const existingForecast = safeRead<Record<string, unknown>>(KEYS.FORECAST_CACHE) || {};
  existingForecast[cropId] = forecast;
  safeWrite(KEYS.FORECAST_CACHE, existingForecast);

  const existingCentres = safeRead<Record<string, unknown>>(KEYS.CENTRES_CACHE) || {};
  existingCentres[cropId] = centres;
  safeWrite(KEYS.CENTRES_CACHE, existingCentres);

  safeWrite(KEYS.LAST_SYNC, new Date().toISOString());
}

export function getLastSyncTimestamp(): string | null {
  return safeRead<string>(KEYS.LAST_SYNC);
}

export function saveCachedToken(token: QueueToken | null) {
  safeWrite(KEYS.TOKEN_CACHE, token);
}

export function loadCachedToken(): QueueToken | null {
  return safeRead<QueueToken>(KEYS.TOKEN_CACHE);
}

export function saveCachedBatch(batch: BatchRecord | null) {
  safeWrite(KEYS.BATCH_CACHE, batch);
}

export function loadCachedBatch(): BatchRecord | null {
  return safeRead<BatchRecord>(KEYS.BATCH_CACHE);
}

export function savePriceAlerts(alerts: PriceAlert[]) {
  safeWrite(KEYS.ALERTS_CACHE, alerts);
}

export function loadPriceAlerts(): PriceAlert[] {
  return safeRead<PriceAlert[]>(KEYS.ALERTS_CACHE) || [];
}

export function saveOfflinePreviewPref(enabled: boolean) {
  safeWrite(KEYS.OFFLINE_PREVIEW, enabled);
}

export function loadOfflinePreviewPref(): boolean {
  return Boolean(safeRead<boolean>(KEYS.OFFLINE_PREVIEW));
}
