import type {
  CableType,
  ConduitType,
  CoreConfig,
  InstallationGroup,
} from '../types/project';

export const STANDARD_WIRE_SIZES = [
  1.5, 2.5, 4, 6, 10, 16, 25, 35, 50, 70, 95, 120, 150, 185, 240, 300, 400, 500,
] as const;

export const STANDARD_BREAKER_AT = [
  16, 20, 25, 32, 40, 50, 63, 80, 100, 125, 160, 200, 250, 320, 400, 500, 630,
  800, 1000, 1250, 1600, 2000, 2500, 3200, 4000,
] as const;

export const STANDARD_BREAKER_IC_KA = [10, 16, 25, 36, 50, 65, 85] as const;

export interface TransformerCatalogItem {
  kva: number;
  defaultImpedancePercent: number;
  xrRatio: number;
  hvFuseLink22kV: string;
  hvFuseLink24kV: string;
}

export const STANDARD_TX_KVA: readonly TransformerCatalogItem[] = [
  { kva: 50, defaultImpedancePercent: 4.0, xrRatio: 2.0, hvFuseLink22kV: 'Drop-Out Fuse 3K', hvFuseLink24kV: 'Drop-Out Fuse 3K' },
  { kva: 100, defaultImpedancePercent: 4.0, xrRatio: 2.5, hvFuseLink22kV: 'Drop-Out Fuse 6K', hvFuseLink24kV: 'Drop-Out Fuse 6K' },
  { kva: 160, defaultImpedancePercent: 4.0, xrRatio: 3.0, hvFuseLink22kV: 'Drop-Out Fuse 8K', hvFuseLink24kV: 'Drop-Out Fuse 8K' },
  { kva: 250, defaultImpedancePercent: 4.0, xrRatio: 3.5, hvFuseLink22kV: 'Drop-Out Fuse 10K', hvFuseLink24kV: 'Drop-Out Fuse 10K' },
  { kva: 315, defaultImpedancePercent: 4.0, xrRatio: 4.0, hvFuseLink22kV: 'Drop-Out Fuse 12K', hvFuseLink24kV: 'Drop-Out Fuse 12K' },
  { kva: 400, defaultImpedancePercent: 4.0, xrRatio: 4.5, hvFuseLink22kV: 'Drop-Out Fuse 15K', hvFuseLink24kV: 'Drop-Out Fuse 15K' },
  { kva: 500, defaultImpedancePercent: 4.0, xrRatio: 5.0, hvFuseLink22kV: 'Drop-Out Fuse 20K', hvFuseLink24kV: 'Drop-Out Fuse 20K' },
  { kva: 630, defaultImpedancePercent: 4.0, xrRatio: 5.5, hvFuseLink22kV: 'Drop-Out Fuse 25K', hvFuseLink24kV: 'Drop-Out Fuse 25K' },
  { kva: 800, defaultImpedancePercent: 5.0, xrRatio: 6.5, hvFuseLink22kV: 'Drop-Out Fuse 30K / LBS', hvFuseLink24kV: 'Drop-Out Fuse 30K / LBS' },
  { kva: 1000, defaultImpedancePercent: 5.0, xrRatio: 7.0, hvFuseLink22kV: 'Drop-Out Fuse 40K / LBS', hvFuseLink24kV: 'Drop-Out Fuse 40K / LBS' },
  { kva: 1250, defaultImpedancePercent: 5.0, xrRatio: 8.0, hvFuseLink22kV: 'LBS + Fuse 50A / VCB', hvFuseLink24kV: 'LBS + Fuse 50A / VCB' },
  { kva: 1600, defaultImpedancePercent: 6.0, xrRatio: 9.0, hvFuseLink22kV: 'LBS + Fuse 63A / VCB', hvFuseLink24kV: 'LBS + Fuse 63A / VCB' },
  { kva: 2000, defaultImpedancePercent: 6.0, xrRatio: 10.0, hvFuseLink22kV: 'VCB / RMU 630A', hvFuseLink24kV: 'VCB / RMU 630A' },
  { kva: 2500, defaultImpedancePercent: 6.0, xrRatio: 11.0, hvFuseLink22kV: 'VCB / RMU 630A', hvFuseLink24kV: 'VCB / RMU 630A' },
];

export interface BusbarCatalogItem {
  spec: string;
  barsPerPhase: number;
  widthMm: number;
  thicknessMm: number;
  areaMm2: number;
  ampacityA: number; // DIN 43671 painted/bare copper at 40C ambient, 75C busbar
}

export const COPPER_BUSBAR_CATALOG: readonly BusbarCatalogItem[] = [
  { spec: '1 x (20x5 mm)', barsPerPhase: 1, widthMm: 20, thicknessMm: 5, areaMm2: 100, ampacityA: 245 },
  { spec: '1 x (25x5 mm)', barsPerPhase: 1, widthMm: 25, thicknessMm: 5, areaMm2: 125, ampacityA: 295 },
  { spec: '1 x (30x5 mm)', barsPerPhase: 1, widthMm: 30, thicknessMm: 5, areaMm2: 150, ampacityA: 345 },
  { spec: '1 x (40x5 mm)', barsPerPhase: 1, widthMm: 40, thicknessMm: 5, areaMm2: 200, ampacityA: 445 },
  { spec: '1 x (50x5 mm)', barsPerPhase: 1, widthMm: 50, thicknessMm: 5, areaMm2: 250, ampacityA: 540 },
  { spec: '1 x (60x5 mm)', barsPerPhase: 1, widthMm: 60, thicknessMm: 5, areaMm2: 300, ampacityA: 635 },
  { spec: '1 x (50x10 mm)', barsPerPhase: 1, widthMm: 50, thicknessMm: 10, areaMm2: 500, ampacityA: 785 },
  { spec: '1 x (60x10 mm)', barsPerPhase: 1, widthMm: 60, thicknessMm: 10, areaMm2: 600, ampacityA: 915 },
  { spec: '1 x (80x10 mm)', barsPerPhase: 1, widthMm: 80, thicknessMm: 10, areaMm2: 800, ampacityA: 1170 },
  { spec: '1 x (100x10 mm)', barsPerPhase: 1, widthMm: 100, thicknessMm: 10, areaMm2: 1000, ampacityA: 1420 },
  { spec: '2 x (60x10 mm)', barsPerPhase: 2, widthMm: 60, thicknessMm: 10, areaMm2: 1200, ampacityA: 1620 },
  { spec: '2 x (80x10 mm)', barsPerPhase: 2, widthMm: 80, thicknessMm: 10, areaMm2: 1600, ampacityA: 2060 },
  { spec: '2 x (100x10 mm)', barsPerPhase: 2, widthMm: 100, thicknessMm: 10, areaMm2: 2000, ampacityA: 2510 },
  { spec: '3 x (80x10 mm)', barsPerPhase: 3, widthMm: 80, thicknessMm: 10, areaMm2: 2400, ampacityA: 2820 },
  { spec: '3 x (100x10 mm)', barsPerPhase: 3, widthMm: 100, thicknessMm: 10, areaMm2: 3000, ampacityA: 3420 },
  { spec: '4 x (100x10 mm)', barsPerPhase: 4, widthMm: 100, thicknessMm: 10, areaMm2: 4000, ampacityA: 4250 },
];

export interface MotorCatalogItem {
  kw: number;
  hp: number;
  typicalEff: number;
  typicalPf: number;
  eit400vFla: number; // EIT 2564 Table 6-1 reference FLA at 400V 3-phase
}

export const MOTOR_KW_CATALOG: readonly MotorCatalogItem[] = [
  { kw: 0.75, hp: 1, typicalEff: 0.80, typicalPf: 0.75, eit400vFla: 1.9 },
  { kw: 1.1, hp: 1.5, typicalEff: 0.82, typicalPf: 0.78, eit400vFla: 2.6 },
  { kw: 1.5, hp: 2, typicalEff: 0.84, typicalPf: 0.79, eit400vFla: 3.4 },
  { kw: 2.2, hp: 3, typicalEff: 0.85, typicalPf: 0.81, eit400vFla: 4.8 },
  { kw: 3.0, hp: 4, typicalEff: 0.86, typicalPf: 0.82, eit400vFla: 6.4 },
  { kw: 4.0, hp: 5.5, typicalEff: 0.87, typicalPf: 0.83, eit400vFla: 8.2 },
  { kw: 5.5, hp: 7.5, typicalEff: 0.88, typicalPf: 0.84, eit400vFla: 11.0 },
  { kw: 7.5, hp: 10, typicalEff: 0.89, typicalPf: 0.85, eit400vFla: 14.5 },
  { kw: 11, hp: 15, typicalEff: 0.90, typicalPf: 0.85, eit400vFla: 21.0 },
  { kw: 15, hp: 20, typicalEff: 0.91, typicalPf: 0.86, eit400vFla: 28.0 },
  { kw: 18.5, hp: 25, typicalEff: 0.91, typicalPf: 0.86, eit400vFla: 34.5 },
  { kw: 22, hp: 30, typicalEff: 0.92, typicalPf: 0.86, eit400vFla: 40.5 },
  { kw: 30, hp: 40, typicalEff: 0.92, typicalPf: 0.87, eit400vFla: 55.0 },
  { kw: 37, hp: 50, typicalEff: 0.93, typicalPf: 0.87, eit400vFla: 67.0 },
  { kw: 45, hp: 60, typicalEff: 0.93, typicalPf: 0.88, eit400vFla: 80.0 },
  { kw: 55, hp: 75, typicalEff: 0.94, typicalPf: 0.88, eit400vFla: 97.0 },
  { kw: 75, hp: 100, typicalEff: 0.94, typicalPf: 0.88, eit400vFla: 132.0 },
  { kw: 90, hp: 125, typicalEff: 0.95, typicalPf: 0.88, eit400vFla: 158.0 },
  { kw: 110, hp: 150, typicalEff: 0.95, typicalPf: 0.89, eit400vFla: 190.0 },
  { kw: 132, hp: 175, typicalEff: 0.95, typicalPf: 0.89, eit400vFla: 228.0 },
  { kw: 160, hp: 215, typicalEff: 0.95, typicalPf: 0.89, eit400vFla: 275.0 },
  { kw: 200, hp: 270, typicalEff: 0.96, typicalPf: 0.89, eit400vFla: 342.0 },
  { kw: 250, hp: 335, typicalEff: 0.96, typicalPf: 0.90, eit400vFla: 422.0 },
  { kw: 315, hp: 420, typicalEff: 0.96, typicalPf: 0.90, eit400vFla: 530.0 },
];

export const STANDARD_CONTACTOR_AC3_A = [
  9, 12, 18, 25, 32, 40, 50, 65, 80, 95, 115, 150, 185, 225, 265, 330, 400, 500, 630, 800,
] as const;

export interface ConduitSizeItem {
  tradeSize: string; // e.g. '3/4" (20mm)'
  nominalMm: number;
  internalAreaMm2: number;
}

export const CONDUIT_CATALOG: Record<ConduitType, readonly ConduitSizeItem[]> = {
  PVC: [
    { tradeSize: '1/2" (15mm)', nominalMm: 15, internalAreaMm2: 196 },
    { tradeSize: '3/4" (20mm)', nominalMm: 20, internalAreaMm2: 324 },
    { tradeSize: '1" (25mm)', nominalMm: 25, internalAreaMm2: 531 },
    { tradeSize: '1-1/4" (32mm)', nominalMm: 32, internalAreaMm2: 881 },
    { tradeSize: '1-1/2" (40mm)', nominalMm: 40, internalAreaMm2: 1225 },
    { tradeSize: '2" (50mm)', nominalMm: 50, internalAreaMm2: 2043 },
    { tradeSize: '2-1/2" (65mm)', nominalMm: 65, internalAreaMm2: 3318 },
    { tradeSize: '3" (80mm)', nominalMm: 80, internalAreaMm2: 4778 },
    { tradeSize: '4" (100mm)', nominalMm: 100, internalAreaMm2: 7854 },
    { tradeSize: '5" (125mm)', nominalMm: 125, internalAreaMm2: 12272 },
    { tradeSize: '6" (150mm)', nominalMm: 150, internalAreaMm2: 17671 },
  ],
  EMT: [
    { tradeSize: '1/2" (15mm)', nominalMm: 15, internalAreaMm2: 196 },
    { tradeSize: '3/4" (20mm)', nominalMm: 20, internalAreaMm2: 343 },
    { tradeSize: '1" (25mm)', nominalMm: 25, internalAreaMm2: 558 },
    { tradeSize: '1-1/4" (32mm)', nominalMm: 32, internalAreaMm2: 966 },
    { tradeSize: '1-1/2" (40mm)', nominalMm: 40, internalAreaMm2: 1314 },
    { tradeSize: '2" (50mm)', nominalMm: 50, internalAreaMm2: 2165 },
    { tradeSize: '2-1/2" (65mm)', nominalMm: 65, internalAreaMm2: 3777 },
    { tradeSize: '3" (80mm)', nominalMm: 80, internalAreaMm2: 5701 },
    { tradeSize: '3-1/2" (90mm)', nominalMm: 90, internalAreaMm2: 7451 },
    { tradeSize: '4" (100mm)', nominalMm: 100, internalAreaMm2: 9521 },
  ],
  IMC: [
    { tradeSize: '1/2" (15mm)', nominalMm: 15, internalAreaMm2: 221 },
    { tradeSize: '3/4" (20mm)', nominalMm: 20, internalAreaMm2: 374 },
    { tradeSize: '1" (25mm)', nominalMm: 25, internalAreaMm2: 618 },
    { tradeSize: '1-1/4" (32mm)', nominalMm: 32, internalAreaMm2: 1063 },
    { tradeSize: '1-1/2" (40mm)', nominalMm: 40, internalAreaMm2: 1439 },
    { tradeSize: '2" (50mm)', nominalMm: 50, internalAreaMm2: 2350 },
    { tradeSize: '2-1/2" (65mm)', nominalMm: 65, internalAreaMm2: 3328 },
    { tradeSize: '3" (80mm)', nominalMm: 80, internalAreaMm2: 5153 },
    { tradeSize: '3-1/2" (90mm)', nominalMm: 90, internalAreaMm2: 6896 },
    { tradeSize: '4" (100mm)', nominalMm: 100, internalAreaMm2: 8825 },
  ],
  RSC: [
    { tradeSize: '1/2" (15mm)', nominalMm: 15, internalAreaMm2: 204 },
    { tradeSize: '3/4" (20mm)', nominalMm: 20, internalAreaMm2: 353 },
    { tradeSize: '1" (25mm)', nominalMm: 25, internalAreaMm2: 573 },
    { tradeSize: '1-1/4" (32mm)', nominalMm: 32, internalAreaMm2: 984 },
    { tradeSize: '1-1/2" (40mm)', nominalMm: 40, internalAreaMm2: 1336 },
    { tradeSize: '2" (50mm)', nominalMm: 50, internalAreaMm2: 2198 },
    { tradeSize: '2-1/2" (65mm)', nominalMm: 65, internalAreaMm2: 3127 },
    { tradeSize: '3" (80mm)', nominalMm: 80, internalAreaMm2: 4827 },
    { tradeSize: '3-1/2" (90mm)', nominalMm: 90, internalAreaMm2: 6447 },
    { tradeSize: '4" (100mm)', nominalMm: 100, internalAreaMm2: 8284 },
    { tradeSize: '5" (125mm)', nominalMm: 125, internalAreaMm2: 12994 },
    { tradeSize: '6" (150mm)', nominalMm: 150, internalAreaMm2: 18723 },
  ],
};

export interface WirewaySizeItem {
  spec: string;
  widthMm: number;
  heightMm: number;
  internalAreaMm2: number;
}

export const WIREWAY_CATALOG: readonly WirewaySizeItem[] = [
  { spec: '50 x 50 mm', widthMm: 50, heightMm: 50, internalAreaMm2: 2500 },
  { spec: '75 x 50 mm', widthMm: 75, heightMm: 50, internalAreaMm2: 3750 },
  { spec: '100 x 50 mm', widthMm: 100, heightMm: 50, internalAreaMm2: 5000 },
  { spec: '100 x 75 mm', widthMm: 100, heightMm: 75, internalAreaMm2: 7500 },
  { spec: '100 x 100 mm', widthMm: 100, heightMm: 100, internalAreaMm2: 10000 },
  { spec: '150 x 100 mm', widthMm: 150, heightMm: 100, internalAreaMm2: 15000 },
  { spec: '200 x 100 mm', widthMm: 200, heightMm: 100, internalAreaMm2: 20000 },
  { spec: '250 x 100 mm', widthMm: 250, heightMm: 100, internalAreaMm2: 25000 },
  { spec: '300 x 100 mm', widthMm: 300, heightMm: 100, internalAreaMm2: 30000 },
];

export const CABLE_TRAY_WIDTHS_MM = [100, 150, 200, 300, 400, 500, 600, 800, 1000] as const;

export interface LightingPreset {
  key: string;
  labelTh: string;
  recommendedLux: number;
  defaultMf: number;
  defaultWorkPlaneM: number;
}

export const LIGHTING_PRESETS: readonly LightingPreset[] = [
  { key: 'PUMP_ROOM', labelTh: 'ห้องเครื่องสูบน้ำ (Pump Room)', recommendedLux: 200, defaultMf: 0.70, defaultWorkPlaneM: 0.85 },
  { key: 'MDB_ROOM', labelTh: 'ห้องไฟฟ้า / ตู้ MDB (Electrical Room)', recommendedLux: 300, defaultMf: 0.80, defaultWorkPlaneM: 0.85 },
  { key: 'CONTROL_ROOM', labelTh: 'ห้องควบคุม (Control Room)', recommendedLux: 500, defaultMf: 0.80, defaultWorkPlaneM: 0.75 },
  { key: 'OFFICE', labelTh: 'สำนักงาน (Office)', recommendedLux: 400, defaultMf: 0.80, defaultWorkPlaneM: 0.75 },
  { key: 'STORAGE', labelTh: 'โกดัง / ห้องเก็บของ (Storage)', recommendedLux: 150, defaultMf: 0.70, defaultWorkPlaneM: 0.85 },
  { key: 'OUTDOOR', labelTh: 'พื้นที่ภายนอก / ลานปั๊ม (Outdoor Yard)', recommendedLux: 50, defaultMf: 0.65, defaultWorkPlaneM: 0.0 },
];

export const INSTALLATION_GROUP_LABELS: Record<InstallationGroup, string> = {
  GROUP_2: 'กลุ่ม 2 — เดินในท่อร้อยสาย (ในอากาศ/เกาะผนัง)',
  GROUP_5: 'กลุ่ม 5 — เดินในท่อฝังดิน (Underground Duct)',
  GROUP_6: 'กลุ่ม 6 — เดินฝังดินโดยตรง (Direct Buried)',
  GROUP_7: 'กลุ่ม 7 — เดินบนรางเคเบิล / เคเบิลแลดเดอร์ (ในอากาศ)',
};

export const CABLE_TYPE_LABELS: Record<CableType, string> = {
  IEC01_THW: 'IEC 01 (THW) 70°C PVC',
  NYY: 'NYY 70°C PVC 0.6/1kV',
  CV_XLPE: 'CV (XLPE) 90°C 0.6/1kV',
};

// ============================================================================
// EIT 2564 (วสท. 2564) Ampacity Tables — 3 Loaded Copper Conductors
// Indexed by STANDARD_WIRE_SIZES (18 entries: 1.5 .. 500 mm2)
// Air tables referenced at 40°C (Thailand EIT 2564 standard); Ground tables at 30°C
// ============================================================================

const AMPACITY_PVC_1C_G2 = [13.5, 18, 24, 31, 44, 59, 77, 96, 117, 149, 180, 208, 239, 273, 322, 371, 444, 511];
const AMPACITY_PVC_MC_G2 = [12, 16, 22, 28, 39, 52, 68, 84, 101, 129, 156, 180, 206, 235, 276, 317, 378, 434];
const AMPACITY_PVC_1C_G5 = [18, 24, 32, 41, 56, 76, 98, 119, 142, 178, 212, 242, 274, 310, 360, 408, 474, 536];
const AMPACITY_PVC_MC_G5 = [16, 22, 29, 37, 50, 66, 85, 103, 123, 153, 182, 208, 235, 266, 308, 349, 405, 458];
const AMPACITY_PVC_1C_G6 = [22, 29, 38, 49, 67, 88, 114, 138, 164, 205, 244, 279, 315, 356, 413, 468, 542, 612];
const AMPACITY_PVC_MC_G6 = [20, 26, 35, 44, 59, 78, 100, 121, 144, 179, 212, 242, 273, 308, 357, 404, 468, 528];
const AMPACITY_PVC_1C_G7 = [17, 24, 32, 41, 57, 76, 101, 125, 151, 192, 232, 269, 309, 353, 415, 477, 571, 656];
const AMPACITY_PVC_MC_G7 = [15, 21, 28, 36, 50, 67, 89, 110, 134, 171, 207, 239, 275, 314, 370, 426, 510, 587];

const AMPACITY_XLPE_1C_G2 = [18, 25, 34, 44, 60, 80, 104, 128, 157, 201, 245, 284, 328, 375, 442, 510, 608, 699];
const AMPACITY_XLPE_MC_G2 = [16, 22, 29, 38, 52, 69, 90, 111, 134, 171, 207, 240, 276, 315, 371, 427, 510, 586];
const AMPACITY_XLPE_1C_G5 = [22, 30, 40, 51, 69, 92, 119, 144, 172, 215, 257, 294, 332, 376, 437, 495, 575, 651];
const AMPACITY_XLPE_MC_G5 = [20, 27, 35, 45, 61, 80, 103, 125, 149, 186, 222, 254, 287, 325, 377, 427, 495, 560];
const AMPACITY_XLPE_1C_G6 = [27, 36, 47, 60, 82, 108, 139, 168, 200, 249, 298, 341, 385, 436, 506, 574, 665, 752];
const AMPACITY_XLPE_MC_G6 = [24, 33, 43, 54, 73, 96, 124, 150, 179, 222, 265, 303, 343, 388, 450, 510, 591, 668];
const AMPACITY_XLPE_1C_G7 = [23, 31, 42, 54, 75, 100, 133, 164, 198, 253, 306, 354, 407, 464, 546, 628, 751, 864];
const AMPACITY_XLPE_MC_G7 = [20, 27, 36, 47, 65, 87, 115, 142, 172, 219, 265, 307, 352, 402, 473, 544, 650, 748];

export function getWireSizeIndex(sizeMm2: number): number {
  return STANDARD_WIRE_SIZES.indexOf(sizeMm2 as (typeof STANDARD_WIRE_SIZES)[number]);
}

export function getCableAmpacity(
  cableType: CableType,
  coreConfig: CoreConfig,
  group: InstallationGroup,
  sizeMm2: number
): { ampacity: number | null; eitTableRef: string; disallowedReason?: string } {
  const idx = getWireSizeIndex(sizeMm2);
  if (idx < 0) {
    return {
      ampacity: null,
      eitTableRef: 'วสท. 2564 บทที่ 5',
      disallowedReason: `ขนาดสาย ${sizeMm2} mm² ไม่อยู่ในขนาดมาตรฐาน IEC`,
    };
  }

  if (cableType === 'IEC01_THW') {
    if (group === 'GROUP_5' || group === 'GROUP_6') {
      return {
        ampacity: null,
        eitTableRef: 'วสท. 2564 บทที่ 5 (ข้อห้ามเดินสายใต้ดิน)',
        disallowedReason:
          'มาตรฐาน วสท. 2564 ห้ามใช้สาย IEC 01 (THW) เดินในท่อฝังดิน (กลุ่ม 5) หรือฝังดินโดยตรง (กลุ่ม 6) — ต้องใช้สาย NYY หรือ CV (XLPE)',
      };
    }
    if (coreConfig !== '1C') {
      return {
        ampacity: null,
        eitTableRef: 'วสท. 2564 ตารางที่ 5-20',
        disallowedReason: 'สาย IEC 01 (THW) เป็นสายแกนเดียว (1C) เท่านั้น',
      };
    }
    if (group === 'GROUP_2') {
      return { ampacity: AMPACITY_PVC_1C_G2[idx], eitTableRef: 'วสท. 2564 ตารางที่ 5-20 (กลุ่ม 2)' };
    }
    return { ampacity: AMPACITY_PVC_1C_G7[idx], eitTableRef: 'วสท. 2564 ตารางที่ 5-22 (กลุ่ม 7)' };
  }

  const isSingle = coreConfig === '1C';
  if (cableType === 'NYY') {
    switch (group) {
      case 'GROUP_2':
        return {
          ampacity: isSingle ? AMPACITY_PVC_1C_G2[idx] : AMPACITY_PVC_MC_G2[idx],
          eitTableRef: isSingle ? 'วสท. 2564 ตารางที่ 5-20 (กลุ่ม 2)' : 'วสท. 2564 ตารางที่ 5-21 (กลุ่ม 2)',
        };
      case 'GROUP_5':
        return {
          ampacity: isSingle ? AMPACITY_PVC_1C_G5[idx] : AMPACITY_PVC_MC_G5[idx],
          eitTableRef: 'วสท. 2564 ตารางที่ 5-23 (กลุ่ม 5)',
        };
      case 'GROUP_6':
        return {
          ampacity: isSingle ? AMPACITY_PVC_1C_G6[idx] : AMPACITY_PVC_MC_G6[idx],
          eitTableRef: 'วสท. 2564 ตารางที่ 5-24 (กลุ่ม 6)',
        };
      case 'GROUP_7':
        return {
          ampacity: isSingle ? AMPACITY_PVC_1C_G7[idx] : AMPACITY_PVC_MC_G7[idx],
          eitTableRef: isSingle ? 'วสท. 2564 ตารางที่ 5-22 (กลุ่ม 7)' : 'วสท. 2564 ตารางที่ 5-25 (กลุ่ม 7)',
        };
    }
  }

  // CV_XLPE 90C
  switch (group) {
    case 'GROUP_2':
      return {
        ampacity: isSingle ? AMPACITY_XLPE_1C_G2[idx] : AMPACITY_XLPE_MC_G2[idx],
        eitTableRef: 'วสท. 2564 ตารางที่ 5-27 (กลุ่ม 2)',
      };
    case 'GROUP_5':
      return {
        ampacity: isSingle ? AMPACITY_XLPE_1C_G5[idx] : AMPACITY_XLPE_MC_G5[idx],
        eitTableRef: 'วสท. 2564 ตารางที่ 5-29 (กลุ่ม 5)',
      };
    case 'GROUP_6':
      return {
        ampacity: isSingle ? AMPACITY_XLPE_1C_G6[idx] : AMPACITY_XLPE_MC_G6[idx],
        eitTableRef: 'วสท. 2564 ตารางที่ 5-30 (กลุ่ม 6)',
      };
    case 'GROUP_7':
      return {
        ampacity: isSingle ? AMPACITY_XLPE_1C_G7[idx] : AMPACITY_XLPE_MC_G7[idx],
        eitTableRef: isSingle ? 'วสท. 2564 ตารางที่ 5-28 (กลุ่ม 7)' : 'วสท. 2564 ตารางที่ 5-31 (กลุ่ม 7)',
      };
  }
}

// ============================================================================
// EIT 2564 Correction Factors Ca (Table 5-43) & Cg (Table 5-44/5-45)
// ============================================================================

function interpolateTable(points: Array<[number, number]>, value: number): number {
  if (value <= points[0][0]) return points[0][1];
  const last = points[points.length - 1];
  if (value >= last[0]) return last[1];
  for (let i = 0; i < points.length - 1; i++) {
    const [x1, y1] = points[i];
    const [x2, y2] = points[i + 1];
    if (value >= x1 && value <= x2) {
      const t = (value - x1) / (x2 - x1);
      return Number((y1 + t * (y2 - y1)).toFixed(3));
    }
  }
  return 1.0;
}

export function getAmbientFactorCa(
  cableType: CableType,
  group: InstallationGroup,
  ambientC: number
): number {
  const isGround = group === 'GROUP_5' || group === 'GROUP_6';
  const isXlpe = cableType === 'CV_XLPE';

  if (isGround) {
    const pts: Array<[number, number]> = isXlpe
      ? [[15, 1.12], [20, 1.08], [25, 1.04], [30, 1.0], [35, 0.96], [40, 0.91], [45, 0.87]]
      : [[15, 1.17], [20, 1.12], [25, 1.06], [30, 1.0], [35, 0.94], [40, 0.87], [45, 0.79]];
    return interpolateTable(pts, ambientC);
  }

  const pts: Array<[number, number]> = isXlpe
    ? [[25, 1.14], [30, 1.10], [35, 1.05], [40, 1.0], [45, 0.95], [50, 0.90], [55, 0.84], [60, 0.77]]
    : [[25, 1.22], [30, 1.15], [35, 1.08], [40, 1.0], [45, 0.91], [50, 0.82], [55, 0.70], [60, 0.58]];
  return interpolateTable(pts, ambientC);
}

const CG_TABLE: Record<number, number> = {
  1: 1.0,
  2: 0.8,
  3: 0.7,
  4: 0.65,
  5: 0.6,
  6: 0.57,
  7: 0.54,
  8: 0.52,
  9: 0.5,
};

export function getGroupingFactorCg(circuitCount: number, spacedOnTray = false): number {
  if (spacedOnTray) return 1.0;
  const n = Math.max(1, Math.round(circuitCount));
  if (n <= 9) return CG_TABLE[n];
  if (n <= 12) return 0.45;
  return 0.41;
}

// ============================================================================
// Cable AC Resistance (R) & Reactance (X) in Ohm/km at Operating Temp (50 Hz)
// Reference: Thai Yazaki / Bangkok Cable / IEC 60228 Copper Conductors
// ============================================================================

const R_PVC_70C = [
  14.48, 8.87, 5.52, 3.69, 2.19, 1.38, 0.87, 0.627, 0.463, 0.321, 0.232,
  0.184, 0.150, 0.121, 0.093, 0.075, 0.060, 0.049,
];
const R_XLPE_90C = [
  15.43, 9.45, 5.88, 3.93, 2.33, 1.47, 0.927, 0.668, 0.494, 0.342, 0.247,
  0.196, 0.160, 0.129, 0.099, 0.080, 0.064, 0.052,
];
const X_NON_MAG = [
  0.115, 0.110, 0.105, 0.100, 0.095, 0.090, 0.086, 0.083, 0.081, 0.079, 0.078,
  0.077, 0.076, 0.076, 0.075, 0.075, 0.074, 0.074,
];

export function getCableImpedance(
  cableType: CableType,
  sizeMm2: number,
  magneticConduit = false
): { rOhmPerKm: number; xOhmPerKm: number } {
  const idx = getWireSizeIndex(sizeMm2);
  const safeIdx = idx >= 0 ? idx : 0;
  const r = cableType === 'CV_XLPE' ? R_XLPE_90C[safeIdx] : R_PVC_70C[safeIdx];
  const xBase = X_NON_MAG[safeIdx];
  const x = magneticConduit ? Number((xBase * 1.25).toFixed(4)) : xBase;
  return { rOhmPerKm: r, xOhmPerKm: x };
}

// ============================================================================
// Cable Outer Diameters (mm) — Reference: Thai Yazaki / Bangkok Cable Catalog
// ============================================================================

const OD_IEC01_1C = [3.1, 3.7, 4.4, 5.0, 6.4, 7.6, 9.6, 10.9, 12.6, 14.5, 16.8, 18.6, 20.6, 22.8, 25.8, 28.6, 32.8, 36.6];
const OD_NYY_1C = [5.8, 6.4, 7.1, 7.7, 9.0, 10.2, 12.2, 13.5, 15.2, 17.2, 19.6, 21.4, 23.6, 26.0, 29.2, 32.2, 36.2, 40.0];
const OD_NYY_3C = [10.5, 11.8, 13.4, 14.8, 17.6, 20.0, 24.4, 27.2, 31.0, 35.5, 40.5, 44.5, 49.0, 54.0, 60.5, 67.0, 75.5, 83.5];
const OD_NYY_4C = [11.5, 13.0, 14.8, 16.4, 19.5, 22.2, 27.2, 30.4, 34.8, 39.8, 45.5, 50.0, 55.2, 60.8, 68.0, 75.5, 85.0, 94.0];
const OD_XLPE_1C = [5.5, 6.1, 6.7, 7.3, 8.5, 9.6, 11.4, 12.7, 14.3, 16.2, 18.4, 20.2, 22.4, 24.8, 27.8, 30.8, 34.6, 38.4];
const OD_XLPE_3C = [9.8, 11.0, 12.4, 13.8, 16.4, 18.8, 22.8, 25.6, 29.2, 33.4, 38.2, 42.0, 46.5, 51.5, 57.5, 64.0, 72.0, 79.5];
const OD_XLPE_4C = [10.8, 12.2, 13.8, 15.4, 18.2, 21.0, 25.4, 28.6, 32.8, 37.5, 43.0, 47.4, 52.5, 58.0, 65.0, 72.0, 81.0, 89.5];

export function getCableOuterDiameter(
  cableType: CableType,
  coreConfig: CoreConfig,
  sizeMm2: number
): number {
  const idx = Math.max(0, getWireSizeIndex(sizeMm2));
  if (cableType === 'IEC01_THW') return OD_IEC01_1C[idx];
  if (cableType === 'NYY') {
    if (coreConfig === '1C') return OD_NYY_1C[idx];
    if (coreConfig === '3C') return OD_NYY_3C[idx];
    return OD_NYY_4C[idx];
  }
  if (coreConfig === '1C') return OD_XLPE_1C[idx];
  if (coreConfig === '3C') return OD_XLPE_3C[idx];
  return OD_XLPE_4C[idx];
}

// ============================================================================
// EIT 2564 Table 4-2 Equipment Grounding Conductor (Copper, mm2)
// ============================================================================

const GROUND_TABLE_EIT_4_2: Array<{ maxAT: number; sizeMm2: number }> = [
  { maxAT: 15, sizeMm2: 1.5 },
  { maxAT: 20, sizeMm2: 2.5 },
  { maxAT: 40, sizeMm2: 4 },
  { maxAT: 60, sizeMm2: 6 },
  { maxAT: 100, sizeMm2: 10 },
  { maxAT: 200, sizeMm2: 16 },
  { maxAT: 300, sizeMm2: 25 },
  { maxAT: 400, sizeMm2: 35 },
  { maxAT: 600, sizeMm2: 50 },
  { maxAT: 800, sizeMm2: 70 },
  { maxAT: 1200, sizeMm2: 95 },
  { maxAT: 1600, sizeMm2: 120 },
  { maxAT: 2000, sizeMm2: 150 },
  { maxAT: 3000, sizeMm2: 185 },
  { maxAT: 4000, sizeMm2: 240 },
];

export function getGroundWireSizeEit(breakerAT: number, phaseSizeMm2: number): number {
  let g = 240;
  for (const row of GROUND_TABLE_EIT_4_2) {
    if (breakerAT <= row.maxAT) {
      g = row.sizeMm2;
      break;
    }
  }
  // Per EIT 2564, equipment grounding conductor need not exceed phase conductor size
  return Math.min(g, phaseSizeMm2);
}

// ============================================================================
// Lighting Utilization Factor (UF) Lookup — Standard Industrial LED Highbay/Batten
// ============================================================================

export function getLightingUF(
  roomIndexK: number,
  reflectance: '70_50_20' | '50_30_10' = '70_50_20'
): number {
  const pts: Array<[number, number]> =
    reflectance === '70_50_20'
      ? [
          [0.6, 0.42],
          [0.8, 0.50],
          [1.0, 0.57],
          [1.25, 0.63],
          [1.5, 0.68],
          [2.0, 0.74],
          [2.5, 0.78],
          [3.0, 0.81],
          [4.0, 0.85],
          [5.0, 0.87],
        ]
      : [
          [0.6, 0.34],
          [0.8, 0.42],
          [1.0, 0.48],
          [1.25, 0.54],
          [1.5, 0.59],
          [2.0, 0.65],
          [2.5, 0.70],
          [3.0, 0.73],
          [4.0, 0.77],
          [5.0, 0.80],
        ];
  return Number(interpolateTable(pts, roomIndexK).toFixed(2));
}

export function selectNextStandardBreakerAT(minAT: number): number {
  for (const at of STANDARD_BREAKER_AT) {
    if (at >= minAT) return at;
  }
  return STANDARD_BREAKER_AT[STANDARD_BREAKER_AT.length - 1];
}

export function selectNextBreakerIcKa(minKa: number): number {
  for (const ic of STANDARD_BREAKER_IC_KA) {
    if (ic >= minKa) return ic;
  }
  return STANDARD_BREAKER_IC_KA[STANDARD_BREAKER_IC_KA.length - 1];
}

export function selectNextContactorAC3(minA: number): number {
  for (const a of STANDARD_CONTACTOR_AC3_A) {
    if (a >= minA) return a;
  }
  return STANDARD_CONTACTOR_AC3_A[STANDARD_CONTACTOR_AC3_A.length - 1];
}

export function getMotorCatalogItem(kw: number): MotorCatalogItem {
  const exact = MOTOR_KW_CATALOG.find((m) => Math.abs(m.kw - kw) < 0.01);
  if (exact) return exact;
  const next = MOTOR_KW_CATALOG.find((m) => m.kw >= kw);
  return next ?? MOTOR_KW_CATALOG[MOTOR_KW_CATALOG.length - 1];
}
