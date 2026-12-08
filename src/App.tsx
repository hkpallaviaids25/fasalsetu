import React, { useEffect, useMemo, useState } from 'react';
import { AlertCircle, CheckCircle2, WifiOff, X } from 'lucide-react';
import { CROPS_CONFIG, getCropConfig } from './config/crops.js';
import {
  getAlertsForCrop,
  getBuyersForCrop,
  getMarketsForCrop,
} from './data/demoMarketData';
import { getForecast } from './lib/forecast.js';
import {
  cachePricesAndForecast,
  getLastSyncTimestamp,
  loadCachedBatch,
  loadCachedToken,
  loadOfflinePreviewPref,
  loadPriceAlerts,
  saveCachedBatch,
  saveCachedToken,
  saveOfflinePreviewPref,
  savePriceAlerts,
} from './lib/offlineCache';
import {
  createDemoUser,
  loadSessionUser,
  saveSessionUser,
} from './lib/auth';
import {
  getAllowedTabs,
  getDefaultTab,
  guardTabForRole,
} from './lib/permissions';
import {
  getEffectiveMarketGradePrice,
  getLatestOfficerUpdateForMarket,
  getSeededDemoAuditLog,
  getSeededDemoPriceOverrides,
  loadRealAuditLog,
  loadRealPriceOverrides,
  saveRealAuditLog,
  saveRealPriceOverrides,
  updateOfficialPrice,
} from './lib/priceStore';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import { I18nProvider, useI18n } from './i18n';
import { Header } from './components/Header';
import { SidebarNav } from './components/SidebarNav';
import { CropSelector } from './components/CropSelector';
import { JourneyBar } from './components/JourneyBar';
import { BottomNav } from './components/BottomNav';
import { VoiceAssistantModal } from './components/VoiceAssistantModal';
import { BatchReportPayload, BatchReportView } from './components/BatchReportView';
import { LoginScreen } from './screens/LoginScreen';
import { LandingScreen } from './screens/LandingScreen';
import { HomeScreen } from './screens/HomeScreen';
import { QualityScreen } from './screens/QualityScreen';
import { PricesScreen } from './screens/PricesScreen';
import { SellScreen } from './screens/SellScreen';
import { QueueScreen } from './screens/QueueScreen';
import { TrackScreen } from './screens/TrackScreen';
import {
  AuthUser,
  BatchRecord,
  BatchStageKey,
  GradeLetter,
  GradingResult,
  OfficialPriceOverride,
  PriceAlert,
  PriceAuditEntry,
  QueueToken,
  TabId,
  UserRole,
} from './types';

const STAGE_ORDER: BatchStageKey[] = [
  'registered',
  'quality_assessment',
  'grade_assigned',
  'price_determined',
  'payment_processing',
  'payment_completed',
];

function formatBatchId(date: Date, seq = '4821'): string {
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  return `FS-${yyyy}-${mm}${dd}-${seq}`;
}

function formatShortTime(d = new Date()): string {
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function createInitialBatch(
  cropId: string,
  farmerName: string,
  origin: string,
  quantityKg: number,
  pricePerKg: number,
  buyerName: string,
  buyerFactor: number,
  transportCost: number,
  grade: GradeLetter = 'B',
  defectPct = 8.0
): BatchRecord {
  const crop = getCropConfig(cropId);
  const now = new Date();
  const gradeFactor = crop.gradeRules[grade]?.priceFactor ?? 1.0;
  const totalAmount = Math.max(
    0,
    Math.round(quantityKg * pricePerKg * gradeFactor * buyerFactor - transportCost)
  );
  const nowStr = formatShortTime(now);

  return {
    batchId: formatBatchId(now, '4821'),
    farmerName,
    cropId: crop.id,
    cropName: crop.name,
    origin,
    quantityKg,
    grade,
    defectPercentage: defectPct,
    pricePerKg,
    gradeFactor,
    buyerFactor,
    transportCost,
    totalAmount,
    buyerName,
    overriddenByOfficer: false,
    createdDate: now.toISOString().slice(0, 10),
    currentStageIndex: 1,
    stages: STAGE_ORDER.map((key, idx) => ({
      key,
      completed: idx <= 1,
      timestamp: idx <= 1 ? nowStr : null,
    })),
  };
}

function parseReportFromUrl(): BatchReportPayload | null {
  try {
    const params = new URLSearchParams(window.location.search);
    const raw = params.get('report');
    if (!raw) return null;
    const bin = atob(decodeURIComponent(raw));
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) {
      bytes[i] = bin.charCodeAt(i);
    }
    const json = new TextDecoder().decode(bytes);
    return JSON.parse(json) as BatchReportPayload;
  } catch {
    return null;
  }
}

function buildDemoToken(cropId: string): QueueToken {
  const buyers = getBuyersForCrop(cropId);
  const centre = buyers[0];
  return {
    tokenNumber: 'FS-104',
    nowServing: 'FS-101',
    slotId: 'slot-2',
    timeRange: '09:30 AM - 11:00 AM',
    bay: 'Bay 2',
    centreName: centre.name,
    cropId,
    quantityKg: getCropConfig(cropId).defaultQuantityKg,
    estimatedWaitMins: 16,
    positionInQueue: 3,
    bookedAt: '09:20 AM',
  };
}

const FasalSetuShell: React.FC = () => {
  const { lang, setLang, t } = useI18n();
  const { isOnline, justSynced } = useOnlineStatus();

  const [reportViewPayload, setReportViewPayload] = useState<BatchReportPayload | null>(() =>
    parseReportFromUrl()
  );

  const [user, setUser] = useState<AuthUser | null>(() => loadSessionUser());
  const [showLanding, setShowLanding] = useState(true);
  const [activeTab, setActiveTab] = useState<TabId>(() => {
    const saved = loadSessionUser();
    return saved ? getDefaultTab(saved.role) : 'home';
  });
  const [routeNotice, setRouteNotice] = useState<string | null>(null);
  const [selectedCropId, setSelectedCropId] = useState<string>(CROPS_CONFIG[0].id);
  const [voiceOpen, setVoiceOpen] = useState(false);

  const crop = useMemo(() => getCropConfig(selectedCropId), [selectedCropId]);
  const markets = useMemo(() => getMarketsForCrop(selectedCropId), [selectedCropId]);
  const buyers = useMemo(() => getBuyersForCrop(selectedCropId), [selectedCropId]);
  const alerts = useMemo(() => getAlertsForCrop(selectedCropId), [selectedCropId]);

  const [selectedMarketId, setSelectedMarketId] = useState<string>(markets[0].id);
  const [quantityKg, setQuantityKg] = useState<number>(crop.defaultQuantityKg);
  const [selectedBuyerId, setSelectedBuyerId] = useState<string>(buyers[0].id);
  const [gradingResult, setGradingResult] = useState<GradingResult | null>(null);

  const [offlinePreview, setOfflinePreview] = useState<boolean>(() => loadOfflinePreviewPref());
  const [lastSyncTime, setLastSyncTime] = useState<string | null>(() => getLastSyncTimestamp());

  const [priceOverrides, setPriceOverrides] = useState<Record<string, OfficialPriceOverride>>(() =>
    loadRealPriceOverrides()
  );
  const [auditLog, setAuditLog] = useState<PriceAuditEntry[]>(() => loadRealAuditLog());

  const [priceAlerts, setPriceAlerts] = useState<PriceAlert[]>(() => loadPriceAlerts());
  const [activeToken, setActiveToken] = useState<QueueToken | null>(() => loadCachedToken());
  const [batch, setBatch] = useState<BatchRecord>(() => {
    const saved = loadCachedBatch();
    if (saved) return saved;
    return createInitialBatch(
      CROPS_CONFIG[0].id,
      'Ramesh Shinde',
      CROPS_CONFIG[0].originRegion,
      CROPS_CONFIG[0].defaultQuantityKg,
      markets[0].todayPrice,
      buyers[0].name,
      buyers[0].buyerFactor,
      buyers[0].transportCostTotal,
      'B',
      8.0
    );
  });

  const selectedMarket = useMemo(
    () => markets.find((m) => m.id === selectedMarketId) || markets[0],
    [markets, selectedMarketId]
  );

  // Enforce role-based route guard if state ever becomes out of sync
  useEffect(() => {
    if (!user) return;
    if (!getAllowedTabs(user.role).includes(activeTab)) {
      const guard = guardTabForRole(user.role, activeTab);
      setActiveTab(guard.tab);
      if (guard.redirected) {
        setRouteNotice(
          `That page belongs to another role. Returned you to your ${user.role} home screen.`
        );
      }
    }
  }, [user, activeTab]);

  // Compute best market using effective Grade A official price (including Officer overrides)
  const { bestMarket, effectiveBestPrice, bestMarketOfficerUpdate } = useMemo(() => {
    const ranked = [...markets].sort((a, b) => {
      const pA = getEffectiveMarketGradePrice(
        a.todayPrice,
        1.0,
        priceOverrides,
        crop.id,
        a.id,
        'A'
      ).pricePerKg;
      const pB = getEffectiveMarketGradePrice(
        b.todayPrice,
        1.0,
        priceOverrides,
        crop.id,
        b.id,
        'A'
      ).pricePerKg;
      return pB - pA;
    });
    const top = ranked[0] || markets[0];
    const eff = getEffectiveMarketGradePrice(
      top.todayPrice,
      1.0,
      priceOverrides,
      crop.id,
      top.id,
      'A'
    );
    const latest = getLatestOfficerUpdateForMarket(priceOverrides, crop.id, top.id);
    return {
      bestMarket: top,
      effectiveBestPrice: eff.pricePerKg,
      bestMarketOfficerUpdate: eff.override || latest,
    };
  }, [markets, priceOverrides, crop.id]);

  const effectiveSelectedMarket = useMemo(() => {
    const eff = getEffectiveMarketGradePrice(
      selectedMarket.todayPrice,
      1.0,
      priceOverrides,
      crop.id,
      selectedMarket.id,
      'A'
    );
    if (!eff.override) return selectedMarket;
    const nextHist = [...selectedMarket.history7d];
    nextHist[nextHist.length - 1] = eff.pricePerKg;
    return {
      ...selectedMarket,
      todayPrice: eff.pricePerKg,
      history7d: nextHist,
    };
  }, [selectedMarket, priceOverrides, crop.id]);

  const forecast = useMemo(
    () => getForecast(crop, effectiveSelectedMarket),
    [crop, effectiveSelectedMarket]
  );

  // Cache latest prices, forecast, centres offline whenever crop/market changes
  useEffect(() => {
    cachePricesAndForecast(crop.id, markets, forecast, buyers);
    setLastSyncTime(new Date().toISOString());
  }, [crop.id, markets, forecast, buyers]);

  // Persist real (non-demo) state only
  useEffect(() => {
    if (user?.isDemo) return;
    saveCachedToken(activeToken);
  }, [activeToken, user?.isDemo]);

  useEffect(() => {
    if (user?.isDemo) return;
    saveCachedBatch(batch);
  }, [batch, user?.isDemo]);

  useEffect(() => {
    if (user?.isDemo) return;
    savePriceAlerts(priceAlerts);
  }, [priceAlerts, user?.isDemo]);

  useEffect(() => {
    if (user?.isDemo) return;
    saveRealPriceOverrides(priceOverrides);
    saveRealAuditLog(auditLog);
  }, [priceOverrides, auditLog, user?.isDemo]);

  // Keep active batch rate & net total aligned with effective official price when market/grade/overrides update
  useEffect(() => {
    if (batch.cropId !== crop.id) return;
    const gFactor = crop.gradeRules[batch.grade]?.priceFactor ?? 1.0;
    const buyer = buyers.find((b) => b.id === selectedBuyerId) || buyers[0];
    const effBase = getEffectiveMarketGradePrice(
      selectedMarket.todayPrice,
      1.0,
      priceOverrides,
      crop.id,
      selectedMarket.id,
      'A'
    ).pricePerKg;
    const effGrade = getEffectiveMarketGradePrice(
      selectedMarket.todayPrice,
      gFactor,
      priceOverrides,
      crop.id,
      selectedMarket.id,
      batch.grade
    );
    const ratePerKg = effGrade.override ? effGrade.pricePerKg / gFactor : effBase;
    const scaledTransport = Math.round(buyer.transportCostTotal * Math.max(0.6, quantityKg / 1200));
    const totalAmount = Math.max(
      0,
      Math.round(quantityKg * effGrade.pricePerKg * buyer.buyerFactor - scaledTransport)
    );

    if (
      Math.abs(batch.pricePerKg - ratePerKg) > 0.01 ||
      batch.totalAmount !== totalAmount ||
      batch.quantityKg !== quantityKg
    ) {
      setBatch((prev) => ({
        ...prev,
        quantityKg,
        pricePerKg: Math.round(ratePerKg * 100) / 100,
        gradeFactor: gFactor,
        transportCost: scaledTransport,
        totalAmount,
      }));
    }
  }, [
    priceOverrides,
    selectedMarket,
    crop.id,
    crop.gradeRules,
    buyers,
    selectedBuyerId,
    quantityKg,
    batch.cropId,
    batch.grade,
    batch.pricePerKg,
    batch.totalAmount,
    batch.quantityKg,
  ]);

  const seedDemoWorkspace = (roleToStart: UserRole) => {
    const onion = getCropConfig('onion');
    const onionMarkets = getMarketsForCrop('onion');
    const onionBuyers = getBuyersForCrop('onion');
    const demoFarmerName = 'Ramesh Shinde';

    setSelectedCropId('onion');
    setSelectedMarketId(onionMarkets[0].id);
    setSelectedBuyerId(onionBuyers[0].id);
    setQuantityKg(onion.defaultQuantityKg);
    setGradingResult({
      grade: 'B',
      quality_score: 79,
      defect_percentage: 8.4,
      size_class: 'Medium (45-55 mm)',
      defects_found: ['Surface bruising', 'Minor outer skin scuffing'],
      explanation:
        'Grade reduced from A to B because about 8.4% of visible produce shows minor outer skin scuffing.',
      isSample: true,
      overriddenByOfficer: false,
    });
    setPriceOverrides(getSeededDemoPriceOverrides());
    setAuditLog(getSeededDemoAuditLog());
    setActiveToken(buildDemoToken('onion'));
    setBatch(
      createInitialBatch(
        'onion',
        demoFarmerName,
        'Niphad, Nashik, MH',
        onion.defaultQuantityKg,
        onionMarkets[0].todayPrice,
        onionBuyers[0].name,
        onionBuyers[0].buyerFactor,
        onionBuyers[0].transportCostTotal,
        'B',
        8.4
      )
    );
    setActiveTab(getDefaultTab(roleToStart));
    setRouteNotice(null);
  };

  const handleLoginSuccess = (authedUser: AuthUser) => {
    saveSessionUser(authedUser);
    setLang(authedUser.language);
    setUser(authedUser);
    setPriceOverrides(loadRealPriceOverrides());
    setAuditLog(loadRealAuditLog());
    setActiveTab(getDefaultTab(authedUser.role));
    setRouteNotice(null);

    if (authedUser.role === 'farmer') {
      const originLabel = [authedUser.village, authedUser.district]
        .filter(Boolean)
        .join(', ');
      setBatch((prev) => ({
        ...prev,
        farmerName: authedUser.name,
        origin: originLabel || prev.origin,
      }));
    }
  };

  const handleStartDemo = () => {
    const demoUser = createDemoUser('farmer', lang);
    setUser(demoUser);
    seedDemoWorkspace('farmer');
  };

  const handleSwitchDemoRole = (nextRole: UserRole) => {
    if (!user?.isDemo) return;
    const updatedUser = createDemoUser(nextRole, lang);
    setUser(updatedUser);
    const guard = guardTabForRole(nextRole, activeTab);
    setActiveTab(guard.tab);
    if (guard.redirected) {
      setRouteNotice(
        `Switched to ${nextRole} workspace. Opened your permitted default screen.`
      );
    } else {
      setRouteNotice(null);
    }
  };

  const handleResetDemo = () => {
    if (!user?.isDemo) return;
    const currentRole = user.role;
    setUser(createDemoUser(currentRole, lang));
    seedDemoWorkspace(currentRole);
  };

  const handleExitDemoOrSignOut = () => {
    if (!user?.isDemo) {
      saveSessionUser(null);
    } else {
      setPriceOverrides(loadRealPriceOverrides());
      setAuditLog(loadRealAuditLog());
    }
    setUser(null);
    setRouteNotice(null);
    setActiveTab('home');
    setShowLanding(true);
  };

  const handleSelectTab = (requestedTab: TabId) => {
    if (!user) return;
    const guard = guardTabForRole(user.role, requestedTab);
    setActiveTab(guard.tab);
    if (guard.redirected) {
      setRouteNotice(
        `That page belongs to another role. Returned you to your ${user.role} home screen.`
      );
    } else {
      setRouteNotice(null);
    }
  };

  // Changing crop updates prices, charts, forecast, grading prompt, net-return & clears previous grading result
  const handleSelectCrop = (nextCropId: string) => {
    if (nextCropId === selectedCropId) return;
    const nextCrop = getCropConfig(nextCropId);
    const nextMarkets = getMarketsForCrop(nextCropId);
    const nextBuyers = getBuyersForCrop(nextCropId);
    const farmerName =
      user?.role === 'farmer' ? user.name : batch.farmerName || 'Ramesh Shinde';
    const origin =
      user?.role === 'farmer' && (user.village || user.district)
        ? [user.village, user.district].filter(Boolean).join(', ')
        : nextCrop.originRegion;

    setSelectedCropId(nextCropId);
    setSelectedMarketId(nextMarkets[0].id);
    setSelectedBuyerId(nextBuyers[0].id);
    setQuantityKg(nextCrop.defaultQuantityKg);
    setGradingResult(null);

    setBatch(
      createInitialBatch(
        nextCropId,
        farmerName,
        origin,
        nextCrop.defaultQuantityKg,
        nextMarkets[0].todayPrice,
        nextBuyers[0].name,
        nextBuyers[0].buyerFactor,
        nextBuyers[0].transportCostTotal,
        'B',
        8.0
      )
    );
  };

  // Keep batch synced with new valid grading result
  const handleSetGradingResult = (res: GradingResult | null) => {
    setGradingResult(res);
    if (!res || res.is_valid_crop_photo === false) return;
    const gFactor = crop.gradeRules[res.grade]?.priceFactor ?? 1.0;
    const buyer = buyers.find((b) => b.id === selectedBuyerId) || buyers[0];
    const effGrade = getEffectiveMarketGradePrice(
      selectedMarket.todayPrice,
      gFactor,
      priceOverrides,
      crop.id,
      selectedMarket.id,
      res.grade
    );
    const scaledTransport = Math.round(buyer.transportCostTotal * Math.max(0.6, quantityKg / 1200));
    const totalAmount = Math.max(
      0,
      Math.round(quantityKg * effGrade.pricePerKg * buyer.buyerFactor - scaledTransport)
    );

    setBatch((prev) => {
      const nowStr = formatShortTime();
      const nextIndex = Math.max(prev.currentStageIndex, 2);
      return {
        ...prev,
        cropId: crop.id,
        cropName: crop.name,
        origin: prev.origin || crop.originRegion,
        quantityKg,
        grade: res.grade,
        defectPercentage: res.defect_percentage,
        pricePerKg: Math.round((effGrade.pricePerKg / gFactor) * 100) / 100,
        gradeFactor: gFactor,
        buyerFactor: buyer.buyerFactor,
        transportCost: scaledTransport,
        totalAmount,
        buyerName: buyer.name,
        overriddenByOfficer: Boolean(res.overriddenByOfficer),
        officerName: res.officerName,
        officerNote: res.officerNote,
        currentStageIndex: nextIndex,
        stages: prev.stages.map((s, idx) =>
          idx <= nextIndex ? { ...s, completed: true, timestamp: s.timestamp || nowStr } : s
        ),
      };
    });
  };

  // Officer confirms or overrides AI grade -> updates grading result, batch record & verified listing
  const handleOfficerDecision = (grade: GradeLetter, note: string, isOverride: boolean) => {
    if (!user || user.role !== 'officer') return;
    const officerLabel = `${user.name} (${user.officerId || 'Officer'})`;
    const gFactor = crop.gradeRules[grade]?.priceFactor ?? 1.0;
    const buyer = buyers.find((b) => b.id === selectedBuyerId) || buyers[0];
    const effGrade = getEffectiveMarketGradePrice(
      selectedMarket.todayPrice,
      gFactor,
      priceOverrides,
      crop.id,
      selectedMarket.id,
      grade
    );
    const scaledTransport = Math.round(buyer.transportCostTotal * Math.max(0.6, quantityKg / 1200));
    const totalAmount = Math.max(
      0,
      Math.round(quantityKg * effGrade.pricePerKg * buyer.buyerFactor - scaledTransport)
    );

    setGradingResult((prev) =>
      prev
        ? {
            ...prev,
            originalAiGrade: prev.originalAiGrade || prev.grade,
            grade,
            overriddenByOfficer: isOverride,
            officerName: officerLabel,
            officerNote: note,
          }
        : null
    );

    setBatch((prev) => {
      const nowStr = formatShortTime();
      const nextIndex = Math.max(prev.currentStageIndex, 3);
      return {
        ...prev,
        grade,
        gradeFactor: gFactor,
        pricePerKg: Math.round((effGrade.pricePerKg / gFactor) * 100) / 100,
        totalAmount,
        overriddenByOfficer: isOverride,
        officerName: officerLabel,
        officerNote: note,
        currentStageIndex: nextIndex,
        stages: prev.stages.map((s, idx) =>
          idx <= nextIndex ? { ...s, completed: true, timestamp: s.timestamp || nowStr } : s
        ),
      };
    });
  };

  const handlePublishOfficialPrice = (payload: {
    cropId: string;
    cropName: string;
    marketId: string;
    marketName: string;
    grade: GradeLetter;
    oldPrice: number;
    newPrice: number;
    baselineMarketPrice: number;
    effectiveDate: string;
    reason: string;
  }) => {
    if (!user) return;
    const result = updateOfficialPrice({
      actorRole: user.role,
      actorId: user.officerId || user.id,
      actorName: user.name,
      ...payload,
      currentOverrides: priceOverrides,
      currentAuditLog: auditLog,
    });
    setPriceOverrides(result.overrides);
    setAuditLog(result.auditLog);
  };

  const handleSelectBuyerAndBook = (buyer: (typeof buyers)[0], estimatedNet: number) => {
    setSelectedBuyerId(buyer.id);
    const activeGrade = gradingResult?.grade || batch.grade;
    const gFactor = crop.gradeRules[activeGrade]?.priceFactor ?? 1.0;
    const scaledTransport =
      quantityKg > 0 ? Math.round(buyer.transportCostTotal * Math.max(0.6, quantityKg / 1200)) : 0;
    setBatch((prev) => ({
      ...prev,
      quantityKg,
      buyerName: buyer.name,
      buyerFactor: buyer.buyerFactor,
      transportCost: scaledTransport,
      gradeFactor: gFactor,
      totalAmount: estimatedNet,
    }));
    handleSelectTab('queue');
  };

  const handleAdvanceQueueToken = () => {
    if (!user || user.role !== 'officer') return;
    setActiveToken((prev) => {
      if (!prev) return null;
      const numMatch = prev.nowServing.match(/(\d+)$/);
      const currentNum = numMatch ? Number(numMatch[1]) : 101;
      const prefix = prev.nowServing.replace(/\d+$/, '');
      const nextPos = Math.max(0, prev.positionInQueue - 1);
      return {
        ...prev,
        nowServing: `${prefix}${currentNum + 1}`,
        positionInQueue: nextPos,
        estimatedWaitMins: Math.max(0, nextPos * 5),
      };
    });
  };

  const handleSimulateNextStage = () => {
    setBatch((prev) => {
      if (prev.currentStageIndex >= prev.stages.length - 1) return prev;
      const nextIdx = prev.currentStageIndex + 1;
      const nowStr = formatShortTime();
      return {
        ...prev,
        currentStageIndex: nextIdx,
        stages: prev.stages.map((s, idx) =>
          idx <= nextIdx ? { ...s, completed: true, timestamp: s.timestamp || nowStr } : s
        ),
      };
    });
  };

  const handleToggleOfflinePreview = () => {
    const next = !offlinePreview;
    setOfflinePreview(next);
    saveOfflinePreviewPref(next);
  };

  if (reportViewPayload) {
    return (
      <BatchReportView
        report={reportViewPayload}
        onBackToApp={() => {
          setReportViewPayload(null);
          if (window.location.search.includes('report=')) {
            window.history.replaceState({}, '', window.location.pathname);
          }
        }}
      />
    );
  }

  if (!user) {
    if (showLanding) {
      return (
        <LandingScreen
          onGetStarted={() => setShowLanding(false)}
          onStartDemo={handleStartDemo}
        />
      );
    }
    return (
      <LoginScreen
        onLoginSuccess={handleLoginSuccess}
        onStartDemo={handleStartDemo}
      />
    );
  }

  const showOfflineBanner = !isOnline || offlinePreview;
  const pageTitle = t.tabs[activeTab] || t.appName;

  return (
    <div className="min-h-screen flex fs-surface">
      <SidebarNav
        user={user}
        activeTab={activeTab}
        onSelectTab={handleSelectTab}
        onSwitchDemoRole={handleSwitchDemoRole}
        onResetDemo={handleResetDemo}
        onExitDemoOrSignOut={handleExitDemoOrSignOut}
        onOpenVoice={() => setVoiceOpen(true)}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        <Header
          user={user}
          activeTab={activeTab}
          onOpenVoice={() => setVoiceOpen(true)}
          onSwitchDemoRole={handleSwitchDemoRole}
          onResetDemo={handleResetDemo}
          onExitDemoOrSignOut={handleExitDemoOrSignOut}
        />

        {showOfflineBanner && (
          <div
            role="status"
            className="px-4 py-2 text-[12px] font-semibold flex items-center gap-2 border-b"
            style={{
              backgroundColor: 'var(--fs-warning-soft)',
              borderColor: 'var(--fs-warning)',
              color: 'var(--fs-warning)',
            }}
          >
            <WifiOff className="w-4 h-4 shrink-0" />
            <span>{t.offlineBanner}</span>
          </div>
        )}

        {!showOfflineBanner && justSynced && (
          <div
            role="status"
            className="px-4 py-2 text-[12px] font-semibold flex items-center gap-2 border-b"
            style={{
              backgroundColor: 'var(--fs-success-soft)',
              borderColor: 'var(--fs-success)',
              color: 'var(--fs-success)',
            }}
          >
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{t.syncedBanner}</span>
          </div>
        )}

        {routeNotice && (
          <div
            role="status"
            className="px-4 py-2 text-[12px] font-semibold flex items-center justify-between gap-2 border-b"
            style={{
              backgroundColor: 'var(--fs-primary-soft)',
              borderColor: 'var(--fs-border)',
              color: 'var(--fs-primary)',
            }}
          >
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{routeNotice}</span>
            </div>
            <button
              type="button"
              onClick={() => setRouteNotice(null)}
              aria-label={t.track.closeBtn}
              className="p-1 rounded cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        <CropSelector
          selectedCropId={selectedCropId}
          onSelectCrop={handleSelectCrop}
          user={user}
          pageTitle={pageTitle}
        />

        {user.role === 'farmer' && activeTab !== 'home' && (
          <div className="w-full max-w-[1200px] mx-auto px-4">
            <JourneyBar activeTab={activeTab} onSelect={handleSelectTab} />
          </div>
        )}

        <main className="flex-1 w-full max-w-[1200px] mx-auto p-4 pb-24 md:pb-8">
          {activeTab === 'home' && user.role === 'farmer' && (
            <HomeScreen
              crop={crop}
              bestMarket={bestMarket}
              effectiveBestPrice={effectiveBestPrice}
              priceRecommendation={{
                action:
                  forecast.recommendation.action === 'HOLD'
                    ? 'HOLD'
                    : 'SELL_SOON',
                holdUntilDate: forecast.recommendation.holdUntilDate,
                pctAboveToday: forecast.recommendation.pctAboveToday,
              }}
              officerUpdate={bestMarketOfficerUpdate}
              alerts={alerts}
              offlinePreview={offlinePreview}
              onToggleOfflinePreview={handleToggleOfflinePreview}
              lastSyncTime={lastSyncTime}
              onNavigate={handleSelectTab}
              onOpenVoice={() => setVoiceOpen(true)}
            />
          )}

          {activeTab === 'quality' && (user.role === 'farmer' || user.role === 'officer') && (
            <QualityScreen
              crop={crop}
              gradingResult={gradingResult}
              onSetGradingResult={handleSetGradingResult}
              role={user.role}
              isOffline={showOfflineBanner}
              onOfficerDecision={handleOfficerDecision}
              onProceedToSell={() => handleSelectTab('sell')}
            />
          )}

          {activeTab === 'prices' && (
            <PricesScreen
              crop={crop}
              role={user.role}
              markets={markets}
              selectedMarketId={selectedMarket.id}
              onSelectMarket={setSelectedMarketId}
              priceOverrides={priceOverrides}
              auditLog={auditLog}
              onPublishOfficialPrice={handlePublishOfficialPrice}
              alerts={priceAlerts}
              onAddAlert={(targetPrice) =>
                setPriceAlerts((prev) => [
                  {
                    id: `${crop.id}-${Date.now()}`,
                    cropId: crop.id,
                    targetPrice,
                    createdAt: new Date().toISOString(),
                    active: true,
                  },
                  ...prev,
                ])
              }
              onRemoveAlert={(id) =>
                setPriceAlerts((prev) => prev.filter((a) => a.id !== id))
              }
            />
          )}

          {activeTab === 'sell' && user.role === 'farmer' && (
            <SellScreen
              crop={crop}
              market={selectedMarket}
              priceOverrides={priceOverrides}
              buyers={buyers}
              quantityKg={quantityKg}
              onChangeQuantityKg={setQuantityKg}
              gradingResult={gradingResult}
              defaultGrade={batch.grade}
              selectedBuyerId={selectedBuyerId}
              onSelectBuyerAndBook={handleSelectBuyerAndBook}
            />
          )}

          {activeTab === 'queue' && (user.role === 'farmer' || user.role === 'officer') && (
            <QueueScreen
              crop={crop}
              role={user.role}
              centres={buyers}
              selectedCentreName={
                buyers.find((b) => b.id === selectedBuyerId)?.name || buyers[0].name
              }
              quantityKg={quantityKg}
              activeToken={activeToken}
              onConfirmToken={setActiveToken}
              onAdvanceQueueToken={handleAdvanceQueueToken}
              onClearToken={() => setActiveToken(null)}
              onGoToTrack={() => handleSelectTab('track')}
            />
          )}

          {activeTab === 'track' && (user.role === 'farmer' || user.role === 'officer') && (
            <TrackScreen
              batch={batch}
              onSimulateNextStage={handleSimulateNextStage}
              role={user.role}
              onOfficerDecision={handleOfficerDecision}
              onOpenReport={(payload) => setReportViewPayload(payload)}
            />
          )}
        </main>

        <BottomNav role={user.role} activeTab={activeTab} onSelectTab={handleSelectTab} />

        <VoiceAssistantModal
          open={voiceOpen}
          onClose={() => setVoiceOpen(false)}
          cropId={crop.id}
          cropName={crop.name}
          bestMarket={{ ...bestMarket, todayPrice: effectiveBestPrice }}
          forecast={forecast}
        />
      </div>
    </div>
  );
};

class AppErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): { hasError: boolean } {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          className="min-h-screen flex items-center justify-center p-4"
          style={{ backgroundColor: 'var(--fs-bg)', color: 'var(--fs-text)' }}
        >
          <div className="fs-card max-w-md w-full p-6 space-y-3 text-center">
            <h1 className="text-[20px] font-semibold">FasalSetu</h1>
            <p className="text-[14px]" style={{ color: 'var(--fs-text-muted)' }}>
              Something went wrong while loading this screen. Your saved data is safe.
            </p>
            <button
              type="button"
              onClick={() => this.setState({ hasError: false })}
              className="fs-tap min-h-[44px] px-5 rounded-xl text-white text-[14px] font-semibold cursor-pointer"
              style={{ backgroundColor: 'var(--fs-primary)' }}
            >
              Reload view
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export default function App() {
  return (
    <I18nProvider>
      <AppErrorBoundary>
        <FasalSetuShell />
      </AppErrorBoundary>
    </I18nProvider>
  );
}
