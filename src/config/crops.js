/**
 * FasalSetu Crop Registry
 * Adding a new crop requires only one entry in CROPS_CONFIG.
 */

export const CROPS_CONFIG = [
  {
    id: 'onion',
    name: 'Onion',
    emoji: '🧅',
    varietyNote: 'Nashik Red / Bhima Super',
    originRegion: 'Niphad, Nashik (MH)',
    unit: 'kg',
    defaultQuantityKg: 1180,
    sampleImage: '/src/assets/images/sample_onion_batch_1794887392948.jpg',
    defectTypes: ['bruising', 'rot', 'sprouting', 'damaged skin', 'neck moisture'],
    sizeClasses: ['Large (>55mm)', 'Medium (45-55mm)', 'Small (<45mm)'],
    gradeRules: {
      A: { label: 'Grade A (Export / Prime)', maxDefectPct: 5, priceFactor: 1.0 },
      B: { label: 'Grade B (Standard Fair)', maxDefectPct: 15, priceFactor: 0.88 },
      C: { label: 'Grade C (Processing / Sort)', maxDefectPct: 100, priceFactor: 0.7 },
    },
    priceSource: {
      label: 'Demo data (Agmarknet format: Nashik & Pune APMC)',
      agmarknetCommodity: 'Onion',
      state: 'Maharashtra',
    },
    sampleGradingResult: {
      grade: 'B',
      quality_score: 82,
      defect_percentage: 8.0,
      size_class: 'Medium-Large (48-58mm)',
      defects_found: ['outer skin peel', 'light bruising on 2 bulbs'],
      explanation:
        'Your onions are Grade B. About 8% show outer skin peel or light bruising, though bulbs are dry and free of rot.',
      confidence: 89,
      is_valid_crop_photo: true,
      photo_quality_note: '',
      isSample: true,
    },
  },
  {
    id: 'tomato',
    name: 'Tomato',
    emoji: '🍅',
    varietyNote: 'Hybrid Desi / Arka Rakshak',
    originRegion: 'Malur, Kolar (KA)',
    unit: 'kg',
    defaultQuantityKg: 840,
    sampleImage: '/src/assets/images/sample_tomato_batch_1794887392104.jpg',
    defectTypes: ['cracks', 'blemishes', 'over-ripeness', 'dark red wrinkled skin', 'sunscald', 'soft spots'],
    sizeClasses: ['Large (>60g)', 'Medium (40-60g)', 'Small (<40g)'],
    gradeRules: {
      A: { label: 'Grade A (Firm Table)', maxDefectPct: 5, priceFactor: 1.0 },
      B: { label: 'Grade B (Market Standard)', maxDefectPct: 15, priceFactor: 0.88 },
      C: { label: 'Grade C (Puree / Processing)', maxDefectPct: 100, priceFactor: 0.7 },
    },
    priceSource: {
      label: 'Demo data (Agmarknet format: Kolar & Madanapalle APMC)',
      agmarknetCommodity: 'Tomato',
      state: 'Karnataka',
    },
    sampleGradingResult: {
      grade: 'B',
      quality_score: 79,
      defect_percentage: 9.5,
      size_class: 'Medium-Large Uniform',
      defects_found: ['dark skin blemishes (2 tomatoes)', 'small skin cracks'],
      explanation:
        'Your tomatoes are Grade B. About 9.5% show small skin cracks or dark surface spots, while the rest are firm.',
      confidence: 86,
      is_valid_crop_photo: true,
      photo_quality_note: '',
      isSample: true,
    },
  },
  {
    id: 'potato',
    name: 'Potato',
    emoji: '🥔',
    varietyNote: 'Kufri Jyoti / Pukhraj',
    originRegion: 'Khandauli, Agra (UP)',
    unit: 'kg',
    defaultQuantityKg: 1460,
    sampleImage: '/src/assets/images/sample_potato_batch_1794887394050.jpg',
    defectTypes: ['greening', 'sprouting', 'cuts', 'scab spots', 'soil clods'],
    sizeClasses: ['Large (>50mm)', 'Medium (35-50mm)', 'Seed / Small (<35mm)'],
    gradeRules: {
      A: { label: 'Grade A (Clean Table)', maxDefectPct: 5, priceFactor: 1.0 },
      B: { label: 'Grade B (Standard Mandi)', maxDefectPct: 15, priceFactor: 0.88 },
      C: { label: 'Grade C (Feed / Starch)', maxDefectPct: 100, priceFactor: 0.7 },
    },
    priceSource: {
      label: 'Demo data (Agmarknet format: Agra & Indore Mandi)',
      agmarknetCommodity: 'Potato',
      state: 'Uttar Pradesh',
    },
    sampleGradingResult: {
      grade: 'B',
      quality_score: 80,
      defect_percentage: 8.5,
      size_class: 'Medium (40-50mm)',
      defects_found: ['green tint on 1 tuber', 'shallow harvest cut'],
      explanation:
        'Your potatoes are Grade B. About 8.5% show mild green patches or a shallow digger nick.',
      confidence: 87,
      is_valid_crop_photo: true,
      photo_quality_note: '',
      isSample: true,
    },
  },
  {
    id: 'wheat',
    name: 'Wheat',
    emoji: '🌾',
    varietyNote: 'Sharbati / HD-2967',
    originRegion: 'Ichhawar, Sehore (MP)',
    unit: 'kg',
    defaultQuantityKg: 2150,
    sampleImage: '/src/assets/images/sample_wheat_batch_1794887394558.jpg',
    defectTypes: ['broken grains', 'moisture signs', 'foreign matter', 'shriveled kernels', 'weevil damage'],
    sizeClasses: ['Bold Lustrous', 'Standard FAQ', 'Shriveled Mixed'],
    gradeRules: {
      A: { label: 'Grade A (FAQ Prime)', maxDefectPct: 4, priceFactor: 1.0 },
      B: { label: 'Grade B (Standard FAQ)', maxDefectPct: 12, priceFactor: 0.88 },
      C: { label: 'Grade C (Feed / Industrial)', maxDefectPct: 100, priceFactor: 0.7 },
    },
    priceSource: {
      label: 'Demo data (Agmarknet format: Sehore & Khanna Mandi)',
      agmarknetCommodity: 'Wheat',
      state: 'Madhya Pradesh',
    },
    sampleGradingResult: {
      grade: 'A',
      quality_score: 92,
      defect_percentage: 3.2,
      size_class: 'Bold Lustrous',
      defects_found: ['about 2% broken grains', 'trace husk specks'],
      explanation:
        'Your wheat is Grade A. Plump dry kernels with under 4% broken grain and no signs of moisture.',
      confidence: 91,
      is_valid_crop_photo: true,
      photo_quality_note: '',
      isSample: true,
    },
  },
];

export const CROPS_BY_ID = Object.fromEntries(CROPS_CONFIG.map((crop) => [crop.id, crop]));

export function getCropConfig(cropId) {
  return CROPS_BY_ID[cropId] || CROPS_CONFIG[0];
}
