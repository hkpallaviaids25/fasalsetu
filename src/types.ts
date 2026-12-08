export type LanguageCode = 'en' | 'hi' | 'kn' | 'mr';

export type UserRole = 'farmer' | 'officer';

export type TabId =
  | 'home'
  | 'quality'
  | 'prices'
  | 'sell'
  | 'queue'
  | 'track';

export type GradeLetter = 'A' | 'B' | 'C';

export interface AuthUser {
  id: string;
  role: UserRole;
  name: string;
  mobile?: string;
  village?: string;
  district?: string;
  state?: string;
  officerId?: string;
  aadhaarLast4?: string;
  aadhaarHash?: string;
  language: LanguageCode;
  isDemo: boolean;
}

export interface GradingResult {
  grade: GradeLetter;
  quality_score: number;
  defect_percentage: number;
  size_class: string;
  defects_found: string[];
  explanation: string;
  confidence?: number;
  is_valid_crop_photo?: boolean;
  photo_quality_note?: string;
  imagePreview?: string;
  isSample?: boolean;
  modelUsed?: string;
  overriddenByOfficer?: boolean;
  officerName?: string;
  officerNote?: string;
  originalAiGrade?: GradeLetter;
  timestamp?: string;
}

export interface QueueToken {
  tokenNumber: string;
  nowServing: string;
  slotId: string;
  timeRange: string;
  bay: string;
  centreName: string;
  cropId: string;
  quantityKg: number;
  estimatedWaitMins: number;
  positionInQueue: number;
  bookedAt: string;
}

export type BatchStageKey =
  | 'registered'
  | 'quality_assessment'
  | 'grade_assigned'
  | 'price_determined'
  | 'payment_processing'
  | 'payment_completed';

export interface BatchStageEntry {
  key: BatchStageKey;
  completed: boolean;
  timestamp: string | null;
}

export interface BatchRecord {
  batchId: string;
  farmerName: string;
  cropId: string;
  cropName: string;
  origin: string;
  quantityKg: number;
  grade: GradeLetter;
  defectPercentage: number;
  pricePerKg: number;
  gradeFactor: number;
  buyerFactor: number;
  transportCost: number;
  totalAmount: number;
  buyerName: string;
  overriddenByOfficer: boolean;
  officerName?: string;
  officerNote?: string;
  createdDate: string;
  currentStageIndex: number;
  stages: BatchStageEntry[];
}

export interface PriceAlert {
  id: string;
  cropId: string;
  targetPrice: number;
  createdAt: string;
  active: boolean;
}

export interface OfficialPriceOverride {
  cropId: string;
  marketId: string;
  grade: GradeLetter;
  pricePerKg: number;
  effectiveDate: string;
  updatedAt: string;
  updatedByName: string;
  updatedById: string;
  reason: string;
}

export interface PriceAuditEntry {
  id: string;
  actorId: string;
  actorName: string;
  cropId: string;
  cropName: string;
  marketId: string;
  marketName: string;
  grade: GradeLetter;
  oldPrice: number;
  newPrice: number;
  effectiveDate: string;
  changedAt: string;
  reason: string;
}
