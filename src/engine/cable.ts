import type {
  CableCalcInput,
  CableCalcResult,
  CableType,
  ComplianceIssue,
  ComplianceStatus,
  CoreConfig,
  PhaseAssignment,
} from '../types/project';
import {
  STANDARD_WIRE_SIZES,
  getAmbientFactorCa,
  getCableAmpacity,
  getCableImpedance,
  getGroundWireSizeEit,
  getGroupingFactorCg,
} from './eitTables';

function worstStatus(issues: ComplianceIssue[]): ComplianceStatus {
  if (issues.some((i) => i.level === 'fail')) return 'fail';
  if (issues.some((i) => i.level === 'warn')) return 'warn';
  return 'pass';
}

function cableShortName(cableType: CableType): string {
  switch (cableType) {
    case 'IEC01_THW':
      return 'IEC 01 (THW)';
    case 'NYY':
      return 'NYY';
    case 'CV_XLPE':
      return 'CV (XLPE)';
  }
}

export function formatCableSpec(params: {
  cableType: CableType;
  coreConfig: CoreConfig;
  sizeMm2: number;
  parallelRuns: number;
  groundSizeMm2: number;
  phase: PhaseAssignment;
  conductorsPerRun?: number;
  customPrefix?: string;
}): string {
  const {
    cableType,
    coreConfig,
    sizeMm2,
    parallelRuns,
    groundSizeMm2,
    phase,
    conductorsPerRun,
    customPrefix,
  } = params;
  const typeLabel = cableShortName(cableType);

  let corePart: string;
  if (customPrefix) {
    corePart = `${customPrefix} ${sizeMm2} mm² ${typeLabel}`;
  } else if (coreConfig === '1C') {
    const conds = conductorsPerRun ?? (phase === '3P' ? 4 : 2);
    corePart = `${conds}-1C x ${sizeMm2} mm² ${typeLabel}`;
  } else {
    corePart = `1-${coreConfig} x ${sizeMm2} mm² ${typeLabel}`;
  }

  const runPart = parallelRuns > 1 ? `${parallelRuns} x (${corePart})` : corePart;
  const groundPart = groundSizeMm2 > 0 ? ` + G ${groundSizeMm2} mm²` : '';
  return `${runPart}${groundPart}`;
}

export function computeVoltageDrop(params: {
  phase: PhaseAssignment;
  loadCurrentA: number;
  lengthM: number;
  rOhmPerKm: number;
  xOhmPerKm: number;
  powerFactor: number;
  parallelRuns: number;
  voltageLL: number;
  voltageLN: number;
  vdFactorOverride?: number;
}): { vdVolts: number; vdPercent: number } {
  const {
    phase,
    loadCurrentA,
    lengthM,
    rOhmPerKm,
    xOhmPerKm,
    powerFactor,
    parallelRuns,
    voltageLL,
    voltageLN,
    vdFactorOverride,
  } = params;

  if (loadCurrentA <= 0 || lengthM <= 0) {
    return { vdVolts: 0, vdPercent: 0 };
  }

  const pf = Math.min(1, Math.max(0.1, powerFactor));
  const sinPhi = Math.sqrt(Math.max(0, 1 - pf * pf));
  const lengthKm = lengthM / 1000;
  const runs = Math.max(1, parallelRuns);

  const factor = vdFactorOverride ?? (phase === '3P' ? Math.sqrt(3) : 2);
  const vBase = phase === '3P' ? voltageLL : voltageLN;
  const vdVolts = (factor * loadCurrentA * lengthKm * (rOhmPerKm * pf + xOhmPerKm * sinPhi)) / runs;
  const vdPercent = vBase > 0 ? (vdVolts / vBase) * 100 : 0;

  return {
    vdVolts: Number(vdVolts.toFixed(2)),
    vdPercent: Number(vdPercent.toFixed(2)),
  };
}

export function calculateCable(input: CableCalcInput): CableCalcResult {
  const issues: ComplianceIssue[] = [];
  const ca = getAmbientFactorCa(input.cableType, input.group, input.ambientC);
  const cg = getGroupingFactorCg(input.groupingCount, input.spacedOnTray ?? false);
  const effectiveCore: CoreConfig =
    input.cableType === 'IEC01_THW' ? '1C' : input.coreConfig;

  // Check if cable type + installation group is permitted by EIT 2564
  const probe = getCableAmpacity(input.cableType, effectiveCore, input.group, 16);
  if (probe.ampacity === null) {
    issues.push({
      id: `${input.scope}-disallowed-cable`,
      level: 'fail',
      scope: input.scope,
      message: probe.disallowedReason ?? 'ชนิดสายไฟไม่รองรับกลุ่มการติดตั้งที่เลือกตามมาตรฐาน วสท. 2564',
      eitRef: probe.eitTableRef,
    });

    const fallbackSize =
      input.sizeOverride?.mode === 'manual' && input.sizeOverride.manualValue
        ? input.sizeOverride.manualValue
        : 16;
    const fallbackRuns =
      input.parallelOverride?.mode === 'manual' && input.parallelOverride.manualValue
        ? Math.max(1, input.parallelOverride.manualValue)
        : 1;
    const fallbackG =
      input.groundOverride?.mode === 'manual' && input.groundOverride.manualValue
        ? input.groundOverride.manualValue
        : getGroundWireSizeEit(input.breakerAT, fallbackSize);
    const imp = getCableImpedance(input.cableType, fallbackSize, false);
    const vd = computeVoltageDrop({
      phase: input.phase,
      loadCurrentA: input.loadCurrentA,
      lengthM: input.lengthM,
      rOhmPerKm: imp.rOhmPerKm,
      xOhmPerKm: imp.xOhmPerKm,
      powerFactor: input.powerFactor,
      parallelRuns: fallbackRuns,
      voltageLL: input.voltageLL,
      voltageLN: input.voltageLN,
      vdFactorOverride: input.vdFactorOverride,
    });

    return {
      sizeMm2: fallbackSize,
      autoSizeMm2: fallbackSize,
      parallelRuns: fallbackRuns,
      autoParallelRuns: 1,
      groundSizeMm2: fallbackG,
      autoGroundSizeMm2: fallbackG,
      baseAmpacityA: 0,
      ca,
      cg,
      effectiveAmpacityA: 0,
      vdVolts: vd.vdVolts,
      vdPercent: vd.vdPercent,
      upsizedForVd: false,
      rOhmPerKm: imp.rOhmPerKm,
      xOhmPerKm: imp.xOhmPerKm,
      cableSpecText: formatCableSpec({
        cableType: input.cableType,
        coreConfig: effectiveCore,
        sizeMm2: fallbackSize,
        parallelRuns: fallbackRuns,
        groundSizeMm2: fallbackG,
        phase: input.phase,
        conductorsPerRun: input.conductorsPerRun,
        customPrefix: input.customPrefix,
      }),
      eitRef: probe.eitTableRef,
      status: 'fail',
      issues,
    };
  }

  // Required ampacity per EIT 2564:
  // Non-motor circuits: Iz_eff >= max(designCurrentA, breakerAT)
  // Motor branch circuits (EIT Ch. 6): Iz_eff >= designCurrentA (which is >= 1.25 * FLA)
  const requiredAmpacityA = input.isMotorBranch
    ? input.designCurrentA
    : Math.max(input.designCurrentA, input.breakerAT);

  // Auto-select parallel runs & size (prefer <= 240 mm2 per run before adding parallel runs)
  const maxSinglePreferredSize = 240;
  let autoParallelRuns = 1;
  let autoAmpacitySize = STANDARD_WIRE_SIZES[0] as number;
  let foundAmpacity = false;

  for (let runs = 1; runs <= 6; runs++) {
    const candidateSizes =
      runs < 6
        ? STANDARD_WIRE_SIZES.filter((s) => s <= maxSinglePreferredSize)
        : [...STANDARD_WIRE_SIZES];

    for (const s of candidateSizes) {
      const base = getCableAmpacity(input.cableType, effectiveCore, input.group, s).ampacity ?? 0;
      const eff = base * runs * ca * cg;
      if (eff >= requiredAmpacityA) {
        autoParallelRuns = runs;
        autoAmpacitySize = s;
        foundAmpacity = true;
        break;
      }
    }
    if (foundAmpacity) break;
  }

  if (!foundAmpacity) {
    autoParallelRuns = 6;
    autoAmpacitySize = 500;
  }

  // Now check Voltage Drop and upsize if needed in Auto mode
  let autoSizeMm2 = autoAmpacitySize;
  let autoRunsFinal = autoParallelRuns;
  let upsizedForVd = false;

  const findVdPassing = (): void => {
    for (let runs = autoParallelRuns; runs <= 6; runs++) {
      const startIdx =
        runs === autoParallelRuns
          ? STANDARD_WIRE_SIZES.indexOf(autoAmpacitySize as (typeof STANDARD_WIRE_SIZES)[number])
          : 0;
      const maxIdx =
        runs < 6
          ? STANDARD_WIRE_SIZES.indexOf(maxSinglePreferredSize)
          : STANDARD_WIRE_SIZES.length - 1;

      for (let i = Math.max(0, startIdx); i <= maxIdx; i++) {
        const s = STANDARD_WIRE_SIZES[i];
        const base = getCableAmpacity(input.cableType, effectiveCore, input.group, s).ampacity ?? 0;
        if (base * runs * ca * cg < requiredAmpacityA) continue;
        const imp = getCableImpedance(input.cableType, s, false);
        const vd = computeVoltageDrop({
          phase: input.phase,
          loadCurrentA: input.loadCurrentA,
          lengthM: input.lengthM,
          rOhmPerKm: imp.rOhmPerKm,
          xOhmPerKm: imp.xOhmPerKm,
          powerFactor: input.powerFactor,
          parallelRuns: runs,
          voltageLL: input.voltageLL,
          voltageLN: input.voltageLN,
          vdFactorOverride: input.vdFactorOverride,
        });
        if (vd.vdPercent <= input.maxVdPercent) {
          autoRunsFinal = runs;
          autoSizeMm2 = s;
          if (runs > autoParallelRuns || s > autoAmpacitySize) {
            upsizedForVd = true;
          }
          return;
        }
      }
    }
    // Could not meet VD even at 6 x 500 mm2
    autoRunsFinal = 6;
    autoSizeMm2 = 500;
    upsizedForVd = true;
  };

  findVdPassing();

  // Apply Auto / Manual overrides
  const parallelRuns =
    input.parallelOverride?.mode === 'manual' && input.parallelOverride.manualValue
      ? Math.max(1, Math.round(input.parallelOverride.manualValue))
      : autoRunsFinal;

  const sizeMm2 =
    input.sizeOverride?.mode === 'manual' && input.sizeOverride.manualValue
      ? input.sizeOverride.manualValue
      : autoSizeMm2;

  const autoGroundSizeMm2 = getGroundWireSizeEit(input.breakerAT, sizeMm2);
  const groundSizeMm2 =
    input.groundOverride?.mode === 'manual' && input.groundOverride.manualValue
      ? input.groundOverride.manualValue
      : autoGroundSizeMm2;

  const ampLookup = getCableAmpacity(input.cableType, effectiveCore, input.group, sizeMm2);
  const baseAmpacityA = ampLookup.ampacity ?? 0;
  const effectiveAmpacityA = Number((baseAmpacityA * parallelRuns * ca * cg).toFixed(1));
  const imp = getCableImpedance(input.cableType, sizeMm2, false);
  const vd = computeVoltageDrop({
    phase: input.phase,
    loadCurrentA: input.loadCurrentA,
    lengthM: input.lengthM,
    rOhmPerKm: imp.rOhmPerKm,
    xOhmPerKm: imp.xOhmPerKm,
    powerFactor: input.powerFactor,
    parallelRuns,
    voltageLL: input.voltageLL,
    voltageLN: input.voltageLN,
    vdFactorOverride: input.vdFactorOverride,
  });

  // Validate EIT 2564 compliance on final selected size (including manual overrides)
  if (effectiveAmpacityA < requiredAmpacityA) {
    issues.push({
      id: `${input.scope}-ampacity-fail`,
      level: 'fail',
      scope: input.scope,
      message: `พิกัดกระแสสายไฟหลังปรับแก้ (${effectiveAmpacityA} A) น้อยกว่ากระแสที่ต้องการ (${requiredAmpacityA.toFixed(1)} A)`,
      eitRef: ampLookup.eitTableRef,
    });
  }

  if (vd.vdPercent > input.maxVdPercent) {
    issues.push({
      id: `${input.scope}-vd-fail`,
      level: 'fail',
      scope: input.scope,
      message: `แรงดันตก ${vd.vdPercent.toFixed(2)}% เกินเกณฑ์ วสท. (${input.maxVdPercent.toFixed(1)}%)`,
      eitRef: 'วสท. 2564 ข้อ 3.2 (แรงดันตก)',
    });
  }

  if (groundSizeMm2 < autoGroundSizeMm2) {
    issues.push({
      id: `${input.scope}-ground-fail`,
      level: 'fail',
      scope: input.scope,
      message: `สายดิน ${groundSizeMm2} mm² เล็กกว่าขนาดขั้นต่ำตาม วสท. ตารางที่ 4-2 (${autoGroundSizeMm2} mm²)`,
      eitRef: 'วสท. 2564 ตารางที่ 4-2',
    });
  }

  const cableSpecText = formatCableSpec({
    cableType: input.cableType,
    coreConfig: effectiveCore,
    sizeMm2,
    parallelRuns,
    groundSizeMm2,
    phase: input.phase,
    conductorsPerRun: input.conductorsPerRun,
    customPrefix: input.customPrefix,
  });

  return {
    sizeMm2,
    autoSizeMm2,
    parallelRuns,
    autoParallelRuns: autoRunsFinal,
    groundSizeMm2,
    autoGroundSizeMm2,
    baseAmpacityA,
    ca,
    cg,
    effectiveAmpacityA,
    vdVolts: vd.vdVolts,
    vdPercent: vd.vdPercent,
    upsizedForVd: input.sizeOverride?.mode === 'manual' ? false : upsizedForVd,
    rOhmPerKm: imp.rOhmPerKm,
    xOhmPerKm: imp.xOhmPerKm,
    cableSpecText,
    eitRef: ampLookup.eitTableRef,
    status: worstStatus(issues),
    issues,
  };
}
