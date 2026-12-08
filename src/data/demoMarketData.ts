export const DATA_SOURCE_BADGE = 'Demo data · Agmarknet format';

export interface MandiMarket {
  id: string;
  name: string;
  district: string;
  distanceKm: number;
  todayPrice: number; // Rs/kg
  history7d: number[];
  arrivalsTonnes: number;
  volatility: 'Low' | 'Medium' | 'High';
  monthlySeasonal: { month: string; avgPrice: number }[];
  lastUpdated: string;
}

export interface BuyerOption {
  id: string;
  name: string;
  type: 'procurement_centre' | 'verified_buyer';
  distanceKm: number;
  buyerFactor: number;
  transportCostTotal: number;
  waitingMinutes: number;
  verified: boolean;
  paymentTime: string;
  locationNote: string;
}

export interface SmartAlertItem {
  id: string;
  kind: 'price' | 'weather' | 'transport';
  titleKey: string;
  summary: string;
  detail: string;
  tone: 'success' | 'warning' | 'primary';
}

export interface QueueSlot {
  id: string;
  timeRange: string;
  slotsLeft: number;
  totalSlots: number;
  bay: string;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function buildSeasonal(base: number, pattern: number[]): { month: string; avgPrice: number }[] {
  return MONTHS.map((month, i) => ({
    month,
    avgPrice: Math.round(base * pattern[i] * 10) / 10,
  }));
}

export const DEMO_MARKETS_BY_CROP: Record<string, MandiMarket[]> = {
  onion: [
    {
      id: 'lasalgaon',
      name: 'Lasalgaon APMC',
      district: 'Nashik, MH',
      distanceKm: 14,
      todayPrice: 28.65,
      history7d: [25.3, 25.9, 26.25, 26.8, 27.45, 28.1, 28.65],
      arrivalsTonnes: 1385,
      volatility: 'Medium',
      monthlySeasonal: buildSeasonal(26, [0.92, 0.84, 0.78, 0.72, 0.8, 0.95, 1.08, 1.18, 1.24, 1.32, 1.16, 1.0]),
      lastUpdated: 'Today, 08:45 AM',
    },
    {
      id: 'pimpalgaon',
      name: 'Pimpalgaon Baswant',
      district: 'Nashik, MH',
      distanceKm: 22,
      todayPrice: 29.15,
      history7d: [25.95, 26.4, 27.05, 27.6, 28.05, 28.7, 29.15],
      arrivalsTonnes: 1140,
      volatility: 'Medium',
      monthlySeasonal: buildSeasonal(26.5, [0.93, 0.85, 0.79, 0.73, 0.82, 0.96, 1.09, 1.19, 1.25, 1.33, 1.17, 1.01]),
      lastUpdated: 'Today, 08:30 AM',
    },
    {
      id: 'nashik-main',
      name: 'Nashik Main Mandi',
      district: 'Nashik, MH',
      distanceKm: 34,
      todayPrice: 27.4,
      history7d: [24.85, 25.1, 25.55, 26.05, 26.55, 27.0, 27.4],
      arrivalsTonnes: 875,
      volatility: 'Low',
      monthlySeasonal: buildSeasonal(25, [0.9, 0.83, 0.78, 0.74, 0.81, 0.94, 1.05, 1.15, 1.22, 1.28, 1.14, 0.98]),
      lastUpdated: 'Today, 08:20 AM',
    },
    {
      id: 'pune-gultekdi',
      name: 'Pune Gultekdi APMC',
      district: 'Pune, MH',
      distanceKm: 118,
      todayPrice: 30.8,
      history7d: [27.85, 28.35, 28.9, 29.45, 29.95, 30.4, 30.8],
      arrivalsTonnes: 1620,
      volatility: 'Medium',
      monthlySeasonal: buildSeasonal(28.5, [0.94, 0.87, 0.81, 0.76, 0.85, 0.98, 1.1, 1.2, 1.26, 1.34, 1.18, 1.04]),
      lastUpdated: 'Today, 08:15 AM',
    },
    {
      id: 'solapur',
      name: 'Solapur Wholesale Mandi',
      district: 'Solapur, MH',
      distanceKm: 195,
      todayPrice: 26.75,
      history7d: [24.4, 24.85, 25.2, 25.5, 25.95, 26.3, 26.75],
      arrivalsTonnes: 730,
      volatility: 'High',
      monthlySeasonal: buildSeasonal(24.5, [0.91, 0.82, 0.76, 0.7, 0.79, 0.93, 1.06, 1.17, 1.23, 1.29, 1.13, 0.99]),
      lastUpdated: 'Today, 08:00 AM',
    },
  ],
  tomato: [
    {
      id: 'kolar',
      name: 'Kolar APMC Market',
      district: 'Kolar, KA',
      distanceKm: 11,
      todayPrice: 21.8,
      history7d: [23.6, 23.15, 22.85, 22.65, 22.4, 22.05, 21.8],
      arrivalsTonnes: 1915,
      volatility: 'High',
      monthlySeasonal: buildSeasonal(24, [0.85, 0.78, 0.82, 0.95, 1.15, 1.38, 1.45, 1.22, 0.96, 1.05, 1.12, 0.92]),
      lastUpdated: 'Today, 08:35 AM',
    },
    {
      id: 'madanapalle',
      name: 'Madanapalle Tomato Mandi',
      district: 'Annamayya, AP',
      distanceKm: 48,
      todayPrice: 23.4,
      history7d: [25.0, 24.6, 24.35, 24.05, 23.85, 23.65, 23.4],
      arrivalsTonnes: 1560,
      volatility: 'High',
      monthlySeasonal: buildSeasonal(25, [0.86, 0.8, 0.84, 0.97, 1.16, 1.4, 1.48, 1.25, 0.98, 1.06, 1.13, 0.93]),
      lastUpdated: 'Today, 08:25 AM',
    },
    {
      id: 'narayangaon',
      name: 'Narayangaon Market',
      district: 'Pune, MH',
      distanceKm: 74,
      todayPrice: 21.15,
      history7d: [22.45, 22.1, 21.9, 21.7, 21.45, 21.3, 21.15],
      arrivalsTonnes: 970,
      volatility: 'High',
      monthlySeasonal: buildSeasonal(23, [0.84, 0.77, 0.81, 0.94, 1.12, 1.35, 1.42, 1.18, 0.95, 1.04, 1.1, 0.9]),
      lastUpdated: 'Today, 08:15 AM',
    },
    {
      id: 'bengaluru-kr',
      name: 'Bengaluru KR Market Hub',
      district: 'Bengaluru, KA',
      distanceKm: 68,
      todayPrice: 24.65,
      history7d: [25.9, 25.6, 25.35, 25.2, 25.0, 24.85, 24.65],
      arrivalsTonnes: 1305,
      volatility: 'Medium',
      monthlySeasonal: buildSeasonal(26, [0.88, 0.82, 0.86, 0.98, 1.15, 1.36, 1.44, 1.21, 0.99, 1.08, 1.14, 0.95]),
      lastUpdated: 'Today, 08:10 AM',
    },
  ],
  potato: [
    {
      id: 'agra',
      name: 'Agra Sadar Mandi',
      district: 'Agra, UP',
      distanceKm: 16,
      todayPrice: 18.45,
      history7d: [17.15, 17.35, 17.6, 17.85, 18.05, 18.25, 18.45],
      arrivalsTonnes: 2125,
      volatility: 'Low',
      monthlySeasonal: buildSeasonal(18, [0.82, 0.76, 0.74, 0.85, 0.96, 1.04, 1.1, 1.14, 1.18, 1.22, 1.12, 0.94]),
      lastUpdated: 'Today, 08:40 AM',
    },
    {
      id: 'farrukhabad',
      name: 'Farrukhabad Mandi',
      district: 'Farrukhabad, UP',
      distanceKm: 62,
      todayPrice: 17.85,
      history7d: [16.8, 17.0, 17.2, 17.35, 17.5, 17.65, 17.85],
      arrivalsTonnes: 1615,
      volatility: 'Low',
      monthlySeasonal: buildSeasonal(17.5, [0.81, 0.75, 0.73, 0.84, 0.95, 1.03, 1.09, 1.13, 1.17, 1.21, 1.1, 0.93]),
      lastUpdated: 'Today, 08:25 AM',
    },
    {
      id: 'indore',
      name: 'Indore Devi Ahilya Mandi',
      district: 'Indore, MP',
      distanceKm: 92,
      todayPrice: 19.65,
      history7d: [18.2, 18.45, 18.7, 18.95, 19.2, 19.45, 19.65],
      arrivalsTonnes: 1105,
      volatility: 'Medium',
      monthlySeasonal: buildSeasonal(19, [0.85, 0.79, 0.77, 0.88, 0.98, 1.06, 1.12, 1.16, 1.2, 1.24, 1.14, 0.96]),
      lastUpdated: 'Today, 08:15 AM',
    },
    {
      id: 'hassan',
      name: 'Hassan APMC',
      district: 'Hassan, KA',
      distanceKm: 135,
      todayPrice: 20.35,
      history7d: [19.4, 19.55, 19.7, 19.85, 20.05, 20.2, 20.35],
      arrivalsTonnes: 825,
      volatility: 'Low',
      monthlySeasonal: buildSeasonal(20, [0.88, 0.82, 0.8, 0.9, 1.0, 1.08, 1.14, 1.18, 1.21, 1.24, 1.15, 0.98]),
      lastUpdated: 'Today, 08:05 AM',
    },
  ],
  wheat: [
    {
      id: 'sehore',
      name: 'Sehore Krishi Upaj Mandi',
      district: 'Sehore, MP',
      distanceKm: 12,
      todayPrice: 27.65,
      history7d: [27.15, 27.25, 27.3, 27.4, 27.45, 27.55, 27.65],
      arrivalsTonnes: 2450,
      volatility: 'Low',
      monthlySeasonal: buildSeasonal(27, [1.04, 1.02, 0.95, 0.92, 0.94, 0.96, 0.98, 1.0, 1.02, 1.05, 1.07, 1.06]),
      lastUpdated: 'Today, 08:40 AM',
    },
    {
      id: 'khanna',
      name: 'Khanna Grain Mandi',
      district: 'Ludhiana, PB',
      distanceKm: 44,
      todayPrice: 26.85,
      history7d: [26.4, 26.5, 26.55, 26.6, 26.7, 26.75, 26.85],
      arrivalsTonnes: 3080,
      volatility: 'Low',
      monthlySeasonal: buildSeasonal(26.5, [1.03, 1.01, 0.96, 0.93, 0.94, 0.97, 0.99, 1.0, 1.02, 1.04, 1.06, 1.05]),
      lastUpdated: 'Today, 08:25 AM',
    },
    {
      id: 'kota',
      name: 'Kota Bhamashah Mandi',
      district: 'Kota, RJ',
      distanceKm: 85,
      todayPrice: 27.15,
      history7d: [26.7, 26.8, 26.85, 26.9, 27.0, 27.05, 27.15],
      arrivalsTonnes: 1830,
      volatility: 'Low',
      monthlySeasonal: buildSeasonal(26.8, [1.04, 1.02, 0.96, 0.93, 0.95, 0.97, 0.99, 1.01, 1.03, 1.05, 1.06, 1.05]),
      lastUpdated: 'Today, 08:15 AM',
    },
    {
      id: 'karnal',
      name: 'Karnal Anaj Mandi',
      district: 'Karnal, HR',
      distanceKm: 112,
      todayPrice: 28.25,
      history7d: [27.8, 27.85, 27.9, 28.0, 28.05, 28.15, 28.25],
      arrivalsTonnes: 2260,
      volatility: 'Low',
      monthlySeasonal: buildSeasonal(27.8, [1.05, 1.03, 0.97, 0.94, 0.95, 0.98, 1.0, 1.02, 1.04, 1.06, 1.08, 1.07]),
      lastUpdated: 'Today, 08:10 AM',
    },
  ],
};

export const DEMO_BUYERS_BY_CROP: Record<string, BuyerOption[]> = {
  onion: [
    {
      id: 'fs-lasalgaon-centre',
      name: 'FasalSetu Centre, Lasalgaon',
      type: 'procurement_centre',
      distanceKm: 11,
      buyerFactor: 1.04,
      transportCostTotal: 640,
      waitingMinutes: 20,
      verified: true,
      paymentTime: 'Same-day UPI',
      locationNote: 'Gate 2, Lasalgaon Agri Park',
    },
    {
      id: 'sahyadri-fpo',
      name: 'Sahyadri Farms FPO Direct',
      type: 'verified_buyer',
      distanceKm: 28,
      buyerFactor: 1.08,
      transportCostTotal: 1140,
      waitingMinutes: 35,
      verified: true,
      paymentTime: 'Within 24 hrs',
      locationNote: 'Mohadi Hub, Nashik',
    },
    {
      id: 'safal-hub',
      name: 'FreshChain Direct Retail Hub',
      type: 'verified_buyer',
      distanceKm: 19,
      buyerFactor: 1.02,
      transportCostTotal: 840,
      waitingMinutes: 25,
      verified: true,
      paymentTime: 'Within 48 hrs',
      locationNote: 'Pimpalgaon Logistics Yard',
    },
    {
      id: 'traditional-mandi',
      name: 'Open Mandi Auction Yard',
      type: 'verified_buyer',
      distanceKm: 14,
      buyerFactor: 0.94,
      transportCostTotal: 780,
      waitingMinutes: 140,
      verified: false,
      paymentTime: '3-5 days',
      locationNote: 'Lasalgaon APMC Yard',
    },
  ],
  tomato: [
    {
      id: 'fs-kolar-centre',
      name: 'FasalSetu Centre, Kolar',
      type: 'procurement_centre',
      distanceKm: 9,
      buyerFactor: 1.05,
      transportCostTotal: 460,
      waitingMinutes: 15,
      verified: true,
      paymentTime: 'Same-day UPI',
      locationNote: 'NH-75 Cold Dock, Kolar',
    },
    {
      id: 'safal-tomato',
      name: 'Safal Horticulture Direct',
      type: 'verified_buyer',
      distanceKm: 42,
      buyerFactor: 1.09,
      transportCostTotal: 1180,
      waitingMinutes: 30,
      verified: true,
      paymentTime: 'Within 24 hrs',
      locationNote: 'Whitefield Packhouse',
    },
    {
      id: 'kolar-mandi-open',
      name: 'Open Crate Auction Yard',
      type: 'verified_buyer',
      distanceKm: 11,
      buyerFactor: 0.93,
      transportCostTotal: 540,
      waitingMinutes: 110,
      verified: false,
      paymentTime: '2-4 days',
      locationNote: 'Kolar APMC Shed',
    },
  ],
  potato: [
    {
      id: 'fs-agra-centre',
      name: 'FasalSetu Centre, Agra',
      type: 'procurement_centre',
      distanceKm: 12,
      buyerFactor: 1.04,
      transportCostTotal: 710,
      waitingMinutes: 20,
      verified: true,
      paymentTime: 'Same-day UPI',
      locationNote: 'Khandauli Cold Link',
    },
    {
      id: 'chipgrade-buyer',
      name: 'AgriFoods Processing Direct',
      type: 'verified_buyer',
      distanceKm: 31,
      buyerFactor: 1.07,
      transportCostTotal: 1240,
      waitingMinutes: 40,
      verified: true,
      paymentTime: 'Within 24 hrs',
      locationNote: 'Yamuna Expressway Zone',
    },
    {
      id: 'agra-open-mandi',
      name: 'Open Mandi Commission Yard',
      type: 'verified_buyer',
      distanceKm: 16,
      buyerFactor: 0.95,
      transportCostTotal: 840,
      waitingMinutes: 120,
      verified: false,
      paymentTime: '3-4 days',
      locationNote: 'Agra Sadar Yard',
    },
  ],
  wheat: [
    {
      id: 'fs-sehore-centre',
      name: 'FasalSetu Centre, Sehore',
      type: 'procurement_centre',
      distanceKm: 10,
      buyerFactor: 1.03,
      transportCostTotal: 790,
      waitingMinutes: 25,
      verified: true,
      paymentTime: 'Same-day DBT',
      locationNote: 'Ashta Road Silo Point',
    },
    {
      id: 'echoupal-buyer',
      name: 'Sagar Millers Verified Hub',
      type: 'verified_buyer',
      distanceKm: 26,
      buyerFactor: 1.06,
      transportCostTotal: 1280,
      waitingMinutes: 35,
      verified: true,
      paymentTime: 'Within 24 hrs',
      locationNote: 'Sehore Flour Mill Gate',
    },
    {
      id: 'sehore-open-mandi',
      name: 'Open Mandi Trolley Auction',
      type: 'verified_buyer',
      distanceKm: 12,
      buyerFactor: 0.96,
      transportCostTotal: 890,
      waitingMinutes: 150,
      verified: false,
      paymentTime: '3-5 days',
      locationNote: 'Sehore Main Yard',
    },
  ],
};

export const DEMO_ALERTS_BY_CROP: Record<string, SmartAlertItem[]> = {
  onion: [
    {
      id: 'onion-trend',
      kind: 'price',
      titleKey: 'alertPriceTrend',
      summary: 'Lasalgaon arrivals dropped 11% this week. Prices may edge up over 5 days.',
      detail: 'Demo forecast shows about 4.5% upside if dry cured bulbs wait 5 days.',
      tone: 'success',
    },
    {
      id: 'onion-weather',
      kind: 'weather',
      titleKey: 'alertRain',
      summary: 'Light evening showers expected in Nashik in 48 hours. Cover open heaps.',
      detail: 'Wet necks can drop Grade A lots to Grade B.',
      tone: 'warning',
    },
    {
      id: 'onion-transport',
      kind: 'transport',
      titleKey: 'alertTransport',
      summary: 'Two Niphad farmers are sharing a 3-tonne tempo at 9:30 AM. Save about ₹320.',
      detail: 'Drops at Lasalgaon Gate 2.',
      tone: 'primary',
    },
  ],
  tomato: [
    {
      id: 'tomato-trend',
      kind: 'price',
      titleKey: 'alertPriceTrend',
      summary: 'Kolar arrivals are heavy today so prices are softer. Sell ripe crates early.',
      detail: 'Fresh harvest keeps best for 24 to 36 hours without cooling.',
      tone: 'warning',
    },
    {
      id: 'tomato-weather',
      kind: 'weather',
      titleKey: 'alertRain',
      summary: 'Dry morning window tomorrow from 6 AM to 11 AM is good for picking firm crates.',
      detail: 'Avoid wet picking to reduce skin spots.',
      tone: 'success',
    },
    {
      id: 'tomato-transport',
      kind: 'transport',
      titleKey: 'alertTransport',
      summary: 'Shared crate van leaves Malur cross at 7:30 AM. Saves ₹240 per trip.',
      detail: 'Direct drop to Kolar Cold Dock.',
      tone: 'primary',
    },
  ],
  potato: [
    {
      id: 'potato-trend',
      kind: 'price',
      titleKey: 'alertPriceTrend',
      summary: 'Cold-store demand pushed Agra table potato rates up 3.6% this week.',
      detail: 'Well-sorted bags can wait 5 to 6 days in dry storage.',
      tone: 'success',
    },
    {
      id: 'potato-weather',
      kind: 'weather',
      titleKey: 'alertRain',
      summary: 'Keep harvested tubers shaded from afternoon sun to prevent green patches.',
      detail: 'Greening above 5% reduces buyer acceptance to Grade B or C.',
      tone: 'warning',
    },
    {
      id: 'potato-transport',
      kind: 'transport',
      titleKey: 'alertTransport',
      summary: 'Shared trolley from Fatehabad block saves ₹380 for 15-quintal lots.',
      detail: 'Meets at Khandauli Gate.',
      tone: 'primary',
    },
  ],
  wheat: [
    {
      id: 'wheat-trend',
      kind: 'price',
      titleKey: 'alertPriceTrend',
      summary: 'Sharbati and FAQ wheat prices are steady with about 1.4% movement this week.',
      detail: 'Book any convenient slot; little short-term price swing expected.',
      tone: 'primary',
    },
    {
      id: 'wheat-weather',
      kind: 'weather',
      titleKey: 'alertRain',
      summary: 'Dry afternoon air in Sehore keeps grain moisture near 11.5% for Grade A.',
      detail: 'Check sack stitching before loading.',
      tone: 'success',
    },
    {
      id: 'wheat-transport',
      kind: 'transport',
      titleKey: 'alertTransport',
      summary: 'Pool truck from Ichhawar village at 10:00 AM cuts haulage by ₹350.',
      detail: 'Direct unloading at Ashta Road Silo.',
      tone: 'primary',
    },
  ],
};

export const DEFAULT_QUEUE_SLOTS: QueueSlot[] = [
  { id: 'slot-1', timeRange: '08:00 AM - 09:30 AM', slotsLeft: 0, totalSlots: 12, bay: 'Bay A' },
  { id: 'slot-2', timeRange: '09:30 AM - 11:00 AM', slotsLeft: 3, totalSlots: 12, bay: 'Bay A' },
  { id: 'slot-3', timeRange: '11:00 AM - 12:30 PM', slotsLeft: 6, totalSlots: 12, bay: 'Bay B' },
  { id: 'slot-4', timeRange: '02:00 PM - 03:30 PM', slotsLeft: 9, totalSlots: 12, bay: 'Bay B' },
  { id: 'slot-5', timeRange: '03:30 PM - 05:00 PM', slotsLeft: 0, totalSlots: 12, bay: 'Bay C' },
];

export function getMarketsForCrop(cropId: string): MandiMarket[] {
  return (
    DEMO_MARKETS_BY_CROP[cropId] || [
      {
        id: `${cropId}-local`,
        name: 'Local Regional APMC',
        district: 'Regional Hub',
        distanceKm: 15,
        todayPrice: 25.0,
        history7d: [24.0, 24.2, 24.4, 24.5, 24.7, 24.9, 25.0],
        arrivalsTonnes: 650,
        volatility: 'Medium',
        monthlySeasonal: buildSeasonal(25, [0.95, 0.92, 0.9, 0.94, 0.98, 1.02, 1.05, 1.06, 1.04, 1.03, 1.0, 0.97]),
        lastUpdated: 'Today, 08:30 AM',
      },
    ]
  );
}

export function getBuyersForCrop(cropId: string): BuyerOption[] {
  return DEMO_BUYERS_BY_CROP[cropId] || DEMO_BUYERS_BY_CROP.onion;
}

export function getAlertsForCrop(cropId: string): SmartAlertItem[] {
  return DEMO_ALERTS_BY_CROP[cropId] || DEMO_ALERTS_BY_CROP.onion;
}
