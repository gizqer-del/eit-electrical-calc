import type {
  ComplianceIssue,
  ComplianceStatus,
  ConduitType,
  OverrideField,
  RacewayCalcResult,
  RacewayType,
  WireSpecItem,
} from '../types/project';
import {
  CABLE_TRAY_WIDTHS_MM,
  CONDUIT_CATALOG,
  WIREWAY_CATALOG,
  getCableOuterDiameter,
} from './eitTables';

function worstStatus(issues: ComplianceIssue[]): ComplianceStatus {
  if (issues.some((i) => i.level === 'fail')) return 'fail';
  if (issues.some((i) => i.level === 'warn')) return 'warn';
  return 'pass';
}

function calcTotalWiresStats(wires: WireSpecItem[]): {
  totalWireCount: number;
  totalWireAreaMm2: number;
  totalOdSumMm: number;
} {
  let totalWireCount = 0;
  let totalWireAreaMm2 = 0;
  let totalOdSumMm = 0;

  for (const w of wires) {
    if (w.count <= 0) continue;
    const od = getCableOuterDiameter(w.cableType, w.coreConfig, w.sizeMm2);
    const area = (Math.PI * od * od) / 4;
    totalWireCount += w.count;
    totalWireAreaMm2 += area * w.count;
    totalOdSumMm += od * w.count;
  }

  return {
    totalWireCount,
    totalWireAreaMm2: Number(totalWireAreaMm2.toFixed(1)),
    totalOdSumMm: Number(totalOdSumMm.toFixed(1)),
  };
}

export interface ConduitCalcInput {
  scope: string;
  conduitType: ConduitType;
  wires: WireSpecItem[];
  parallelConduits?: number;
  sizeOverride?: OverrideField<string>;
}

export function calculateConduit(input: ConduitCalcInput): RacewayCalcResult {
  const issues: ComplianceIssue[] = [];
  const catalog = CONDUIT_CATALOG[input.conduitType];
  const { totalWireCount, totalWireAreaMm2 } = calcTotalWiresStats(input.wires);
  const parallelConduits = Math.max(1, Math.round(input.parallelConduits ?? 1));

  const maxAllowedFillPercent =
    totalWireCount <= 1 ? 53 : totalWireCount === 2 ? 31 : 40;

  let autoItem = catalog[catalog.length - 1];
  for (const item of catalog) {
    const fill = item.internalAreaMm2 > 0 ? (totalWireAreaMm2 / item.internalAreaMm2) * 100 : 100;
    if (fill <= maxAllowedFillPercent) {
      autoItem = item;
      break;
    }
  }

  const chosenItem =
    input.sizeOverride?.mode === 'manual' && input.sizeOverride.manualValue
      ? catalog.find((c) => c.tradeSize === input.sizeOverride!.manualValue) ?? autoItem
      : autoItem;

  const fillPercent =
    chosenItem.internalAreaMm2 > 0
      ? Number(((totalWireAreaMm2 / chosenItem.internalAreaMm2) * 100).toFixed(1))
      : 0;

  if (fillPercent > maxAllowedFillPercent) {
    issues.push({
      id: `${input.scope}-conduit-fill-fail`,
      level: 'fail',
      scope: input.scope,
      message: `พื้นที่หน้าตัดสายในท่อ ${input.conduitType} ${chosenItem.tradeSize} = ${fillPercent}% เกินเกณฑ์ วสท. (${maxAllowedFillPercent}%)`,
      eitRef: 'วสท. 2564 บทที่ 5 (อัตราการบรรจุสายในท่อ)',
    });
  }

  const baseLabel = `${input.conduitType} ${chosenItem.tradeSize}`;
  const displayText =
    parallelConduits > 1
      ? `${parallelConduits} x (${baseLabel}) (${fillPercent}%)`
      : `${baseLabel} (${fillPercent}%)`;

  return {
    racewayType: input.conduitType,
    recommendedSize: chosenItem.tradeSize,
    autoSize: autoItem.tradeSize,
    fillPercent,
    maxAllowedFillPercent,
    totalWireAreaMm2,
    internalAreaMm2: chosenItem.internalAreaMm2,
    totalWireCount,
    displayText,
    eitRef:
      parallelConduits > 1
        ? `วสท. 2564 ท่อร้อยสายขนาน ${parallelConduits} ท่อ (สายดินแยกครบทุกท่อ, Fill ≤ ${maxAllowedFillPercent}%)`
        : 'วสท. 2564 ตารางท่อร้อยสาย (Fill ≤ 40%/31%/53%)',
    status: worstStatus(issues),
    issues,
  };
}

export interface WirewayCalcInput {
  scope: string;
  wires: WireSpecItem[];
  sizeOverride?: OverrideField<string>;
}

export function calculateWireway(input: WirewayCalcInput): RacewayCalcResult {
  const issues: ComplianceIssue[] = [];
  const { totalWireCount, totalWireAreaMm2 } = calcTotalWiresStats(input.wires);
  const maxAllowedFillPercent = 20;

  let autoItem = WIREWAY_CATALOG[WIREWAY_CATALOG.length - 1];
  for (const item of WIREWAY_CATALOG) {
    const fill = (totalWireAreaMm2 / item.internalAreaMm2) * 100;
    if (fill <= maxAllowedFillPercent) {
      autoItem = item;
      break;
    }
  }

  const chosenItem =
    input.sizeOverride?.mode === 'manual' && input.sizeOverride.manualValue
      ? WIREWAY_CATALOG.find((w) => w.spec === input.sizeOverride!.manualValue) ?? autoItem
      : autoItem;

  const fillPercent = Number(((totalWireAreaMm2 / chosenItem.internalAreaMm2) * 100).toFixed(1));

  if (fillPercent > maxAllowedFillPercent) {
    issues.push({
      id: `${input.scope}-wireway-fill-fail`,
      level: 'fail',
      scope: input.scope,
      message: `พื้นที่สายใน Wireway ${chosenItem.spec} = ${fillPercent}% เกินเกณฑ์ วสท. (≤ 20%)`,
      eitRef: 'วสท. 2564 บทที่ 5 (รางเดินสาย Wireway)',
    });
  }

  if (totalWireCount > 30) {
    issues.push({
      id: `${input.scope}-wireway-30wires-warn`,
      level: 'warn',
      scope: input.scope,
      message: `จำนวนสายใน Wireway (${totalWireCount} เส้น) เกิน 30 เส้น — ต้องพิจารณาตัวคูณปรับลดกระแส (Cg) ตาม วสท.`,
      eitRef: 'วสท. 2564 บทที่ 5 (Wireway > 30 เส้น)',
    });
  }

  return {
    racewayType: 'WIREWAY',
    recommendedSize: chosenItem.spec,
    autoSize: autoItem.spec,
    fillPercent,
    maxAllowedFillPercent,
    totalWireAreaMm2,
    internalAreaMm2: chosenItem.internalAreaMm2,
    totalWireCount,
    displayText: `Wireway ${chosenItem.spec} (${fillPercent}%)`,
    eitRef: 'วสท. 2564 บทที่ 5 (Wireway ≤ 20%)',
    status: worstStatus(issues),
    issues,
  };
}

export interface CableTrayCalcInput {
  scope: string;
  wires: WireSpecItem[];
  spaced?: boolean;
  sparePercent?: number;
  sizeOverride?: OverrideField<string>;
}

export function calculateCableTray(input: CableTrayCalcInput): RacewayCalcResult {
  const issues: ComplianceIssue[] = [];
  const { totalWireCount, totalWireAreaMm2, totalOdSumMm } = calcTotalWiresStats(input.wires);
  const spaced = input.spaced ?? false;
  const spareFactor = 1 + (input.sparePercent ?? 25) / 100;

  // Single-layer width: touching = sum(OD), spaced = 2 * sum(OD) (1x OD gap between cables)
  const effectiveCableWidthMm = spaced ? totalOdSumMm * 2 : totalOdSumMm;
  const requiredWidthMm = effectiveCableWidthMm * spareFactor;

  let autoWidth: number = CABLE_TRAY_WIDTHS_MM[CABLE_TRAY_WIDTHS_MM.length - 1];
  for (const w of CABLE_TRAY_WIDTHS_MM) {
    if (w >= requiredWidthMm) {
      autoWidth = w;
      break;
    }
  }

  const autoSize = `${autoWidth} mm`;
  const chosenWidth =
    input.sizeOverride?.mode === 'manual' && input.sizeOverride.manualValue
      ? Number(input.sizeOverride.manualValue.replace(/\D/g, '')) || autoWidth
      : autoWidth;
  const chosenSize = `${chosenWidth} mm`;
  const widthUtilizationPercent =
    chosenWidth > 0 ? Number(((effectiveCableWidthMm / chosenWidth) * 100).toFixed(1)) : 0;

  if (effectiveCableWidthMm > chosenWidth) {
    issues.push({
      id: `${input.scope}-tray-width-fail`,
      level: 'fail',
      scope: input.scope,
      message: `ความกว้างรางเคเบิล ${chosenSize} ไม่เพียงพอสำหรับวางสายชั้นเดียว (ต้องการอย่างน้อย ${effectiveCableWidthMm.toFixed(0)} mm)`,
      eitRef: 'วสท. 2564 บทที่ 5 (รางเคเบิล/แลดเดอร์)',
    });
  } else if (widthUtilizationPercent > 85) {
    issues.push({
      id: `${input.scope}-tray-spare-warn`,
      level: 'warn',
      scope: input.scope,
      message: `อัตราการใช้พื้นที่รางเคเบิล ${chosenSize} สูงถึง ${widthUtilizationPercent}% (เหลือพื้นที่เผื่อน้อยกว่า 15%)`,
      eitRef: 'วสท. 2564 บทที่ 5 (รางเคเบิล)',
    });
  }

  return {
    racewayType: 'CABLE_TRAY',
    recommendedSize: chosenSize,
    autoSize,
    fillPercent: widthUtilizationPercent,
    maxAllowedFillPercent: 100,
    totalWireAreaMm2,
    internalAreaMm2: chosenWidth * 100,
    totalWireCount,
    displayText: `Cable Tray W=${chosenSize} (${widthUtilizationPercent}%)`,
    eitRef: 'วสท. 2564 บทที่ 5 (รางเคเบิลวางชั้นเดียว)',
    status: worstStatus(issues),
    issues,
  };
}

export function calculateRaceway(input: {
  scope: string;
  racewayType: RacewayType;
  wires: WireSpecItem[];
  parallelConduits?: number;
  spaced?: boolean;
  sparePercent?: number;
  sizeOverride?: OverrideField<string>;
}): RacewayCalcResult {
  if (input.racewayType === 'WIREWAY') {
    return calculateWireway({
      scope: input.scope,
      wires: input.wires,
      sizeOverride: input.sizeOverride,
    });
  }
  if (input.racewayType === 'CABLE_TRAY') {
    return calculateCableTray({
      scope: input.scope,
      wires: input.wires,
      spaced: input.spaced,
      sparePercent: input.sparePercent,
      sizeOverride: input.sizeOverride,
    });
  }
  return calculateConduit({
    scope: input.scope,
    conduitType: input.racewayType,
    wires: input.wires,
    parallelConduits: input.parallelConduits,
    sizeOverride: input.sizeOverride,
  });
}
