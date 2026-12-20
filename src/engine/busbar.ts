import type {
  BusbarSizingResult,
  ComplianceIssue,
  ComplianceStatus,
  OverrideField,
} from '../types/project';
import { COPPER_BUSBAR_CATALOG } from './eitTables';

function worstStatus(issues: ComplianceIssue[]): ComplianceStatus {
  if (issues.some((i) => i.level === 'fail')) return 'fail';
  if (issues.some((i) => i.level === 'warn')) return 'warn';
  return 'pass';
}

export function sizeCopperBusbar(params: {
  scope: string;
  requiredCurrentA: number;
  neutralRatio?: 1.0 | 0.5;
  override?: OverrideField<string>;
}): BusbarSizingResult {
  const issues: ComplianceIssue[] = [];
  const neutralRatio = params.neutralRatio ?? 1.0;

  let autoItem = COPPER_BUSBAR_CATALOG[COPPER_BUSBAR_CATALOG.length - 1];
  for (const item of COPPER_BUSBAR_CATALOG) {
    if (item.ampacityA >= params.requiredCurrentA) {
      autoItem = item;
      break;
    }
  }

  const chosenItem =
    params.override?.mode === 'manual' && params.override.manualValue
      ? COPPER_BUSBAR_CATALOG.find((b) => b.spec === params.override!.manualValue) ?? autoItem
      : autoItem;

  if (chosenItem.ampacityA < params.requiredCurrentA) {
    issues.push({
      id: `${params.scope}-busbar-ampacity-fail`,
      level: 'fail',
      scope: params.scope,
      message: `พิกัดบัสบาร์ทองแดง ${chosenItem.spec} (${chosenItem.ampacityA} A) น้อยกว่าพิกัดเบรกเกอร์/กระแสออกแบบ (${params.requiredCurrentA.toFixed(0)} A)`,
      eitRef: 'วสท. 2564 / DIN 43671 (บัสบาร์ทองแดง 40°C)',
    });
  }

  // Neutral busbar: 100% or >= 50% cross-section
  const targetNeutralArea = chosenItem.areaMm2 * neutralRatio;
  const neutralItem =
    COPPER_BUSBAR_CATALOG.find((b) => b.areaMm2 >= targetNeutralArea) ?? chosenItem;

  // Ground busbar: >= 50% phase cross-section, minimum 25x5 mm (125 mm2) per EIT practice
  const targetGroundArea = Math.max(125, chosenItem.areaMm2 * 0.5);
  const groundItem =
    COPPER_BUSBAR_CATALOG.find((b) => b.areaMm2 >= targetGroundArea) ?? chosenItem;

  return {
    spec: chosenItem.spec,
    autoSpec: autoItem.spec,
    ampacityA: chosenItem.ampacityA,
    phaseBarText: `3P: ${chosenItem.spec} (${chosenItem.ampacityA} A)`,
    neutralBarText: `N: ${neutralItem.spec} (${neutralRatio * 100}%)`,
    groundBarText: `G: ${groundItem.spec}`,
    status: worstStatus(issues),
    issues,
  };
}
