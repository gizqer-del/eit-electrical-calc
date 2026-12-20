import type {
  ComplianceIssue,
  ComplianceStatus,
  SourceConfig,
  SystemConfig,
  TransformerCalcResult,
} from '../types/project';
import { STANDARD_TX_KVA } from './eitTables';

function worstStatus(issues: ComplianceIssue[]): ComplianceStatus {
  if (issues.some((i) => i.level === 'fail')) return 'fail';
  if (issues.some((i) => i.level === 'warn')) return 'warn';
  return 'pass';
}

export interface TransformerCalcInput {
  source: SourceConfig;
  sys: SystemConfig;
  demandKvaBeforeCap: number;
  demandKvaAfterCap?: number;
}

export function calculateSourceAndTransformer(
  input: TransformerCalcInput
): TransformerCalcResult {
  const { source, sys, demandKvaBeforeCap } = input;
  const demandKvaAfterCap = input.demandKvaAfterCap ?? demandKvaBeforeCap;
  const issues: ComplianceIssue[] = [];

  if (source.type === 'DIRECT_LV') {
    return {
      sourceType: 'DIRECT_LV',
      demandKvaBeforeCap: Number(demandKvaBeforeCap.toFixed(2)),
      demandKvaAfterCap: Number(demandKvaAfterCap.toFixed(2)),
      selectedKva: 0,
      autoKva: 0,
      impedancePercent: 0,
      autoImpedancePercent: 0,
      loadingBeforeCapPercent: 0,
      loadingAfterCapPercent: 0,
      reserveKva: 0,
      hvRatedCurrentA: 0,
      lvRatedCurrentA:
        sys.voltageLL > 0
          ? Number(((demandKvaBeforeCap * 1000) / (Math.sqrt(3) * sys.voltageLL)).toFixed(1))
          : 0,
      hvFuseLinkText: 'ไม่มีหม้อแปลงใหม่ (รับไฟแรงต่ำ 400V ตรง)',
      directLvIscKa: Math.max(1, source.directLvIscKa),
      status: 'pass',
      issues,
    };
  }

  // TRANSFORMER Mode:
  // Engineering Call: Size on S_demand (before Cap Bank, before MDB spare%) with %Loading <= maxLoadingPercent (80%)
  const maxLoading = Math.min(100, Math.max(40, source.maxLoadingPercent || 80));
  const minRequiredKva = demandKvaBeforeCap / (maxLoading / 100);

  const autoItem =
    STANDARD_TX_KVA.find((t) => t.kva >= minRequiredKva) ??
    STANDARD_TX_KVA[STANDARD_TX_KVA.length - 1];

  const selectedItem =
    source.txKvaOverride.mode === 'manual' && source.txKvaOverride.manualValue
      ? STANDARD_TX_KVA.find((t) => t.kva === source.txKvaOverride.manualValue) ?? autoItem
      : autoItem;

  const selectedKva = selectedItem.kva;
  const autoImpedancePercent = selectedItem.defaultImpedancePercent;
  const impedancePercent =
    source.txImpedancePercent.mode === 'manual' &&
    source.txImpedancePercent.manualValue &&
    source.txImpedancePercent.manualValue > 0
      ? source.txImpedancePercent.manualValue
      : autoImpedancePercent;

  const loadingBeforeCapPercent =
    selectedKva > 0 ? Number(((demandKvaBeforeCap / selectedKva) * 100).toFixed(1)) : 0;
  const loadingAfterCapPercent =
    selectedKva > 0 ? Number(((demandKvaAfterCap / selectedKva) * 100).toFixed(1)) : 0;
  const reserveKva = Number(Math.max(0, selectedKva - demandKvaBeforeCap).toFixed(1));

  const hvKv = Math.max(3.3, source.utilityHvKv || 22);
  const hvRatedCurrentA = Number((selectedKva / (Math.sqrt(3) * hvKv)).toFixed(2));
  const lvRatedCurrentA =
    sys.voltageLL > 0 ? Number(((selectedKva * 1000) / (Math.sqrt(3) * sys.voltageLL)).toFixed(1)) : 0;
  const hvFuseLinkText = hvKv >= 23 ? selectedItem.hvFuseLink24kV : selectedItem.hvFuseLink22kV;

  if (loadingBeforeCapPercent > 100) {
    issues.push({
      id: 'tx-overload-fail',
      level: 'fail',
      scope: 'หม้อแปลงไฟฟ้า',
      message: `พิกัดหม้อแปลง ${selectedKva} kVA รับโหลด ${loadingBeforeCapPercent}% เกิน 100% (Demand = ${demandKvaBeforeCap.toFixed(1)} kVA)`,
      eitRef: 'มาตรฐานการออกแบบหม้อแปลงไฟฟ้า กฟภ./กฟน./วสท.',
    });
  } else if (loadingBeforeCapPercent > maxLoading) {
    issues.push({
      id: 'tx-high-loading-warn',
      level: 'warn',
      scope: 'หม้อแปลงไฟฟ้า',
      message: `โหลดหม้อแปลง ${loadingBeforeCapPercent}% สูงกว่าเกณฑ์ออกแบบแนะนำ (${maxLoading}%) — ควรพิจารณาเพิ่มขนาดเป็น ${autoItem.kva} kVA`,
      eitRef: 'แนวทางออกแบบหม้อแปลง (Loading ≤ 80%)',
    });
  }

  return {
    sourceType: 'TRANSFORMER',
    demandKvaBeforeCap: Number(demandKvaBeforeCap.toFixed(2)),
    demandKvaAfterCap: Number(demandKvaAfterCap.toFixed(2)),
    selectedKva,
    autoKva: autoItem.kva,
    impedancePercent,
    autoImpedancePercent,
    loadingBeforeCapPercent,
    loadingAfterCapPercent,
    reserveKva,
    hvRatedCurrentA,
    lvRatedCurrentA,
    hvFuseLinkText,
    directLvIscKa: 0,
    status: worstStatus(issues),
    issues,
  };
}
