import type {
  ComplianceIssue,
  ComplianceStatus,
  HydraulicPumpInput,
  HydraulicPumpResult,
  PumpCalcResult,
  PumpInput,
  StarterBomResult,
  StarterType,
  SystemConfig,
  UpstreamImpedanceContext,
  WireSpecItem,
} from '../types/project';
import {
  MOTOR_KW_CATALOG,
  STANDARD_WIRE_SIZES,
  getCableAmpacity,
  getMotorCatalogItem,
  selectNextContactorAC3,
  selectNextStandardBreakerAT,
} from './eitTables';
import { calculateCable } from './cable';
import { calculateRaceway } from './conduit';

function worstStatus(issues: ComplianceIssue[]): ComplianceStatus {
  if (issues.some((i) => i.level === 'fail')) return 'fail';
  if (issues.some((i) => i.level === 'warn')) return 'warn';
  return 'pass';
}

export const STARTER_LABELS_TH: Record<StarterType, string> = {
  DOL: 'DOL (สตาร์ทโดยตรง)',
  STAR_DELTA: 'Star-Delta (Y-Δ)',
  SOFT_STARTER: 'Soft Starter',
  VFD_VSD: 'VFD / VSD (อินเวอร์เตอร์)',
};

export function estimateHydraulicPump(input: HydraulicPumpInput): HydraulicPumpResult {
  const flowM3h = input.flowUnit === 'ls' ? input.flowValue * 3.6 : input.flowValue;
  const flowM3s = Math.max(0, flowM3h) / 3600;
  const eff = Math.min(0.95, Math.max(0.15, input.pumpEfficiency));
  const sg = Math.max(0.5, input.fluidSg);
  const head = Math.max(0, input.headM);
  const margin = Math.max(0, input.safetyMarginPercent) / 100;

  // P_hyd (kW) = rho * g * Q(m3/s) * H / 1000 = 9.81 * SG * Q(m3/s) * H
  const hydraulicKw = 9.81 * sg * flowM3s * head;
  const shaftKw = hydraulicKw / eff;
  const requiredMotorKw = shaftKw * (1 + margin);

  const recommendedItem =
    MOTOR_KW_CATALOG.find((m) => m.kw >= requiredMotorKw) ??
    MOTOR_KW_CATALOG[MOTOR_KW_CATALOG.length - 1];

  return {
    flowM3h: Number(flowM3h.toFixed(2)),
    hydraulicKw: Number(hydraulicKw.toFixed(2)),
    shaftKw: Number(shaftKw.toFixed(2)),
    requiredMotorKw: Number(requiredMotorKw.toFixed(2)),
    recommendedStandardKw: recommendedItem.kw,
  };
}

function sizeInternalPanelWireMm2(requiredA: number): number {
  // Internal MCP wiring uses IEC 01 / THW or XLPE single-core in duct/panel at 40C (Group 2 conservative)
  for (const s of STANDARD_WIRE_SIZES) {
    const res = getCableAmpacity('CV_XLPE', '1C', 'GROUP_2', s);
    if ((res.ampacity ?? 0) >= requiredA) return s;
  }
  return 500;
}

export function calculatePumpMotor(
  pump: PumpInput,
  sys: SystemConfig,
  upstreamImp?: UpstreamImpedanceContext
): PumpCalcResult {
  const issues: ComplianceIssue[] = [];
  const scope = `${pump.tag} (${pump.name})`;
  const catalogMotor = getMotorCatalogItem(pump.ratedKw);
  const eff = Math.min(0.98, Math.max(0.4, pump.efficiency || catalogMotor.typicalEff));
  const motorPf = Math.min(0.99, Math.max(0.4, pump.powerFactor || catalogMotor.typicalPf));

  const calculatedFla =
    pump.ratedKw > 0 && sys.voltageLL > 0
      ? (pump.ratedKw * 1000) / (Math.sqrt(3) * sys.voltageLL * eff * motorPf)
      : 0;
  const eitTableFlaA = catalogMotor.eit400vFla * (400 / sys.voltageLL);

  let flaA = calculatedFla;
  if (pump.flaSource === 'eit_table') {
    flaA = eitTableFlaA;
  } else if (pump.flaSource === 'manual' && pump.manualFlaA && pump.manualFlaA > 0) {
    flaA = pump.manualFlaA;
  }
  flaA = Number(flaA.toFixed(2));

  const totalQty = Math.max(1, Math.round(pump.totalQty));
  const dutyQty = Math.min(totalQty, Math.max(0, Math.round(pump.dutyQty)));
  const standbyQty = Math.max(0, totalQty - dutyQty);

  const isVfd = pump.starterType === 'VFD_VSD';
  const isStarDelta = pump.starterType === 'STAR_DELTA';

  // Engineering Call: VFD line-side displacement PF (~0.95) & harmonic RMS input current (~1.08 * FLA)
  // Real power for VFD is shaft kW / (motorEff * vfdEff) so harmonic distortion doesn't inflate kW.
  const effectiveLinePf = isVfd ? 0.95 : motorPf;
  const lineInputCurrentA = Number((isVfd ? flaA * 1.08 : flaA).toFixed(2));

  let unitInputKw: number;
  let unitInputKvar: number;
  let unitInputKva: number;
  if (isVfd) {
    const vfdEff = 0.97;
    unitInputKw = Number((pump.ratedKw > 0 ? pump.ratedKw / (eff * vfdEff) : 0).toFixed(2));
    unitInputKvar = Number((unitInputKw * Math.tan(Math.acos(effectiveLinePf))).toFixed(2));
    unitInputKva = Number(Math.sqrt(unitInputKw * unitInputKw + unitInputKvar * unitInputKvar).toFixed(2));
  } else {
    unitInputKva = Number(((Math.sqrt(3) * sys.voltageLL * lineInputCurrentA) / 1000).toFixed(2));
    unitInputKw = Number((unitInputKva * effectiveLinePf).toFixed(2));
    unitInputKvar = Number(
      (unitInputKva * Math.sqrt(Math.max(0, 1 - effectiveLinePf * effectiveLinePf))).toFixed(2)
    );
  }

  const dutyTotalKw = Number((unitInputKw * dutyQty).toFixed(2));
  const dutyTotalKvar = Number((unitInputKvar * dutyQty).toFixed(2));
  const dutyTotalKva = Number((unitInputKva * dutyQty).toFixed(2));
  const dutyTotalCurrentA = Number((lineInputCurrentA * dutyQty).toFixed(2));

  // EIT Chapter 6 (Table 6-3): Inverse-Time Circuit Breaker max 250% FLA
  const eitMaxBreakerA = Number((2.5 * (isVfd ? lineInputCurrentA : flaA)).toFixed(1));

  // Auto breaker target multiplier by starter type
  let cbTargetMultiplier = 1.75;
  if (pump.starterType === 'DOL') cbTargetMultiplier = 2.0;
  else if (pump.starterType === 'STAR_DELTA') cbTargetMultiplier = 1.75;
  else if (pump.starterType === 'SOFT_STARTER') cbTargetMultiplier = 1.6;
  else if (pump.starterType === 'VFD_VSD') cbTargetMultiplier = 1.5;

  const autoBreakerAT = selectNextStandardBreakerAT(
    Math.max(1.25 * lineInputCurrentA, cbTargetMultiplier * (isVfd ? lineInputCurrentA : flaA))
  );

  const breakerAT =
    pump.breakerOverride.mode === 'manual' && pump.breakerOverride.manualValue
      ? pump.breakerOverride.manualValue
      : autoBreakerAT;

  if (breakerAT < 1.15 * lineInputCurrentA) {
    issues.push({
      id: `${pump.id}-cb-too-small`,
      level: 'fail',
      scope,
      message: `เบรกเกอร์ ${breakerAT} AT เล็กเกินไปสำหรับกระแสพิกัดมอเตอร์ (${lineInputCurrentA} A)`,
      eitRef: 'วสท. 2564 บทที่ 6',
    });
  } else if (breakerAT > eitMaxBreakerA && breakerAT > autoBreakerAT) {
    issues.push({
      id: `${pump.id}-cb-over-250`,
      level: 'warn',
      scope,
      message: `เบรกเกอร์ ${breakerAT} AT เกิน 250% FLA (${eitMaxBreakerA.toFixed(0)} A) ตาม วสท. ตารางที่ 6-3 (ต้องตรวจสอบการปลดวงจรลัดวงจร)`,
      eitRef: 'วสท. 2564 ตารางที่ 6-3',
    });
  }

  // Starter parameters & BOM
  const defaultKStart: Record<StarterType, number> = {
    DOL: 6.5,
    STAR_DELTA: 2.5,
    SOFT_STARTER: 3.5,
    VFD_VSD: 1.2,
  };
  const defaultStartPf: Record<StarterType, number> = {
    DOL: 0.35,
    STAR_DELTA: 0.35,
    SOFT_STARTER: 0.45,
    VFD_VSD: 0.90,
  };
  const kStart = pump.kStartMultiplier ?? defaultKStart[pump.starterType];
  const startingPf = defaultStartPf[pump.starterType];
  const startingCurrentA = Number((flaA * kStart).toFixed(1));
  const internalLineWireMm2 = sizeInternalPanelWireMm2(1.25 * lineInputCurrentA);

  const starterNotes: string[] = [];
  const starterBom: StarterBomResult = {
    starterType: pump.starterType,
    starterLabelTh: STARTER_LABELS_TH[pump.starterType],
    kStart,
    startingCurrentA,
    startingPf,
    internalLineWireMm2,
    notes: starterNotes,
  };

  if (pump.starterType === 'DOL') {
    starterBom.contactorMainA = selectNextContactorAC3(flaA);
    starterBom.overloadRangeText = `${(0.95 * flaA).toFixed(1)} – ${(1.15 * flaA).toFixed(1)} A (ตั้งค่า ${flaA.toFixed(1)} A)`;
    starterNotes.push('เหมาะสำหรับมอเตอร์ขนาดเล็กหรือระบบที่มีหม้อแปลงรองรับกระแสสตาร์ท 6.5× FLA');
  } else if (pump.starterType === 'STAR_DELTA') {
    const phaseBranchA = flaA * 0.58;
    starterBom.contactorMainA = selectNextContactorAC3(phaseBranchA);
    starterBom.contactorDeltaA = selectNextContactorAC3(phaseBranchA);
    starterBom.contactorStarA = selectNextContactorAC3(flaA * 0.33);
    starterBom.overloadRangeText = `${(0.55 * flaA).toFixed(1)} – ${(0.65 * flaA).toFixed(1)} A (ติดตั้งใต้ KM ตั้งค่า ${phaseBranchA.toFixed(1)} A)`;
    starterNotes.push(
      `เดินสายสนาม 6 เส้นเข้าขั้วมอเตอร์ (U1-V1-W1, U2-V2-W2) กระแสสายละ 0.58×FLA = ${phaseBranchA.toFixed(1)} A, คิดตัวคูณกลุ่ม Cg ≥ 2 วงจร`
    );
  } else if (pump.starterType === 'SOFT_STARTER') {
    const hdFactor = pump.heavyDutyStart ? 1.15 : 1.0;
    starterBom.softStarterRatingA = selectNextContactorAC3(flaA * hdFactor);
    if (pump.includeBypassContactor) {
      starterBom.bypassContactorA = selectNextContactorAC3(flaA);
      starterNotes.push(`ติดตั้ง Bypass Contactor ${starterBom.bypassContactorA} A (AC-3) เพื่อลดความร้อนขณะเดินปกติ`);
    }
    starterBom.overloadRangeText = `Electronic OLR ในตัว Soft Starter (ตั้งค่า ${flaA.toFixed(1)} A)`;
  } else if (pump.starterType === 'VFD_VSD') {
    const hdFactor = pump.heavyDutyStart ? 1.1 : 1.0;
    starterBom.vfdRatingKw = pump.ratedKw;
    starterBom.vfdOutputCurrentA = Number((flaA * hdFactor).toFixed(1));
    starterBom.lineReactorRecommended = pump.includeLineReactor ?? true;
    starterBom.dvDtFilterWarning = pump.cableLengthM > 50;
    starterBom.overloadRangeText = `Electronic Thermal Protection ในตัว VFD/VSD (ตั้งค่า ${flaA.toFixed(1)} A)`;
    if (starterBom.lineReactorRecommended) {
      starterNotes.push('แนะนำติดตั้ง 3%–5% AC Line Reactor ด้านไฟเข้า VFD เพื่อลดฮาร์มอนิก (THDi)');
    }
    if (starterBom.dvDtFilterWarning) {
      starterNotes.push(`ระยะสาย VFD→มอเตอร์ ${pump.cableLengthM} ม. (> 50 ม.) — แนะนำ dV/dt Filter หรือ Output Choke`);
      issues.push({
        id: `${pump.id}-vfd-dvdt-warn`,
        level: 'warn',
        scope,
        message: `สายไฟ VFD ไปยังมอเตอร์ยาว ${pump.cableLengthM} ม. (เกิน 50 ม.) — แนะนำติดตั้ง dV/dt Filter / Output Choke เพื่อป้องกันฉนวนมอเตอร์เสียหาย`,
        eitRef: 'แนวทางปฏิบัติงานติดตั้ง VFD/VSD',
      });
    }
  }

  // Field cable calculation (Starter/VFD -> Motor)
  const ambientC =
    pump.group === 'GROUP_5' || pump.group === 'GROUP_6'
      ? sys.ambientGroundC
      : sys.ambientAirC;

  // For Star-Delta: 6 phase conductors carrying FLA/sqrt(3) each, grouped as at least 2 circuits in same conduit.
  // Two leads (U1, U2) are in series across V_LL, so exact running VD factor is 2 * (FLA/sqrt(3)) = 1.155 * FLA.
  const branchLoadCurrentA = isStarDelta ? Number((flaA / Math.sqrt(3)).toFixed(2)) : flaA;
  const branchDesignCurrentA = Number((1.25 * branchLoadCurrentA).toFixed(2));
  const effectiveGroupingCount = isStarDelta
    ? Math.max(2, pump.groupingCount * 2)
    : Math.max(1, pump.groupingCount);
  const effectiveCore = pump.cableType === 'IEC01_THW' ? '1C' : pump.coreConfig;

  const fieldCable = calculateCable({
    scope,
    designCurrentA: branchDesignCurrentA,
    loadCurrentA: branchLoadCurrentA,
    breakerAT,
    isMotorBranch: true,
    phase: '3P',
    voltageLL: sys.voltageLL,
    voltageLN: sys.voltageLN,
    powerFactor: motorPf,
    lengthM: pump.cableLengthM,
    cableType: pump.cableType,
    coreConfig: isStarDelta && effectiveCore === '4C' ? '3C' : effectiveCore,
    group: pump.group,
    ambientC,
    groupingCount: effectiveGroupingCount,
    spacedOnTray: pump.spacedOnTray,
    maxVdPercent: sys.branchMaxVdPercent,
    sizeOverride: pump.cableSizeOverride,
    parallelOverride: pump.parallelOverride,
    groundOverride: pump.groundOverride,
    conductorsPerRun: isStarDelta ? 6 : 3,
    vdFactorOverride: isStarDelta ? 2 : undefined,
    customPrefix:
      isStarDelta && effectiveCore === '1C'
        ? '6-1C x'
        : isStarDelta && effectiveCore !== '1C'
          ? '2-(1-3C x'
          : undefined,
  });

  // Fix clean closing paren if customPrefix was 2-(1-3C x
  if (isStarDelta && effectiveCore !== '1C') {
    const typeLabel =
      pump.cableType === 'CV_XLPE' ? 'CV (XLPE)' : pump.cableType === 'NYY' ? 'NYY' : 'IEC 01 (THW)';
    const runMult = fieldCable.parallelRuns > 1 ? `${fieldCable.parallelRuns * 2}` : '2';
    fieldCable.cableSpecText = `${runMult} x (1-3C x ${fieldCable.sizeMm2} mm² ${typeLabel}) + G ${fieldCable.groundSizeMm2} mm²`;
  }

  issues.push(...fieldCable.issues);

  // Field raceway sizing (per conduit when parallel conduits used; combined on shared Tray/Wireway)
  const isConduitRaceway =
    pump.racewayType === 'PVC' ||
    pump.racewayType === 'EMT' ||
    pump.racewayType === 'IMC' ||
    pump.racewayType === 'RSC';
  const runsInOneRaceway = isConduitRaceway ? 1 : fieldCable.parallelRuns;
  const wiresForRaceway: WireSpecItem[] = [];
  if (isStarDelta) {
    if (effectiveCore === '1C') {
      wiresForRaceway.push({
        cableType: pump.cableType,
        coreConfig: '1C',
        sizeMm2: fieldCable.sizeMm2,
        count: 6 * runsInOneRaceway,
      });
    } else {
      wiresForRaceway.push({
        cableType: pump.cableType,
        coreConfig: '3C',
        sizeMm2: fieldCable.sizeMm2,
        count: 2 * runsInOneRaceway,
      });
    }
  } else {
    if (effectiveCore === '1C') {
      wiresForRaceway.push({
        cableType: pump.cableType,
        coreConfig: '1C',
        sizeMm2: fieldCable.sizeMm2,
        count: 3 * runsInOneRaceway,
      });
    } else {
      wiresForRaceway.push({
        cableType: pump.cableType,
        coreConfig: effectiveCore,
        sizeMm2: fieldCable.sizeMm2,
        count: runsInOneRaceway,
      });
    }
  }
  // Separate Equipment Grounding Conductor (1 full EGC per conduit per EIT Ch. 4)
  wiresForRaceway.push({
    cableType: 'IEC01_THW',
    coreConfig: '1C',
    sizeMm2: fieldCable.groundSizeMm2,
    count: 1,
  });

  const fieldRaceway = calculateRaceway({
    scope,
    racewayType: pump.racewayType,
    wires: wiresForRaceway,
    parallelConduits: isConduitRaceway ? fieldCable.parallelRuns : 1,
    spaced: pump.spacedOnTray,
    sizeOverride: pump.racewayOverride,
  });
  issues.push(...fieldRaceway.issues);

  // Running & Cumulative Voltage Drop
  const runningVdPercent = fieldCable.vdPercent;
  const upstreamRunningVd =
    (upstreamImp?.mdbIncomingVdPercent ?? 0) + (upstreamImp?.mcpFeederVdPercent ?? 0);
  const cumulativeVdPercent = Number((runningVdPercent + upstreamRunningVd).toFixed(2));

  if (cumulativeVdPercent > sys.totalMaxVdPercent) {
    issues.push({
      id: `${pump.id}-cum-vd-fail`,
      level: 'fail',
      scope,
      message: `แรงดันตกรวมตั้งแต่เมนถึงมอเตอร์ ${cumulativeVdPercent.toFixed(2)}% เกินเกณฑ์ วสท. (≤ ${sys.totalMaxVdPercent}%)`,
      eitRef: 'วสท. 2564 ข้อ 3.2 (แรงดันตกรวมไม่เกิน 5%)',
    });
  }

  // Starting Voltage Dip Calculation (Branch + Upstream Cables + Source/Transformer MVAsc)
  const sinStart = Math.sqrt(Math.max(0, 1 - startingPf * startingPf));
  const lengthKm = pump.cableLengthM / 1000;
  const branchStartV =
    (Math.sqrt(3) *
      startingCurrentA *
      lengthKm *
      (fieldCable.rOhmPerKm * startingPf + fieldCable.xOhmPerKm * sinStart)) /
    Math.max(1, fieldCable.parallelRuns);
  const startingVdBranchPercent =
    sys.voltageLL > 0 ? Number(((branchStartV / sys.voltageLL) * 100).toFixed(2)) : 0;

  let startingVdUpstreamPercent = 0;
  if (upstreamImp && sys.voltageLL > 0) {
    // 1. Source/Tx dip via MVAsc method: S_start / (S_sc + S_start)
    const sStartMva = (Math.sqrt(3) * sys.voltageLL * startingCurrentA) / 1e6;
    const sourceDipPct =
      upstreamImp.sourceScMva > 0
        ? (sStartMva / (upstreamImp.sourceScMva + sStartMva)) * 100
        : 0;
    // 2. Upstream cables (MDB incoming + MCP feeder) dip due to starting current + background running VD
    const rUp = upstreamImp.incomingROhm + upstreamImp.mcpFeederROhm;
    const xUp = upstreamImp.incomingXOhm + upstreamImp.mcpFeederXOhm;
    const upCableDipV =
      Math.sqrt(3) * startingCurrentA * (rUp * startingPf + xUp * sinStart);
    const upCableDipPct = (upCableDipV / sys.voltageLL) * 100;
    // Include existing background load drop on upstream cables
    startingVdUpstreamPercent = Number(
      (sourceDipPct + upCableDipPct + upstreamRunningVd).toFixed(2)
    );
  }

  const startingVdTotalPercent = Number(
    (startingVdBranchPercent + startingVdUpstreamPercent).toFixed(2)
  );

  if (startingVdTotalPercent > 15.0) {
    issues.push({
      id: `${pump.id}-start-vd-fail`,
      level: 'fail',
      scope,
      message: `แรงดันตกขณะสตาร์ทมอเตอร์ ${startingVdTotalPercent.toFixed(1)}% เกิน 15% (อาจทำให้ Contactor หลุดหรือสตาร์ทไม่ขึ้น — แนะนำเปลี่ยนวิธีสตาร์ทเป็น Star-Delta/Softstart/VFD หรือขยายสาย)`,
      eitRef: 'มาตรฐานการออกแบบวงจรมอเตอร์ (Starting Voltage Dip ≤ 15%)',
    });
  } else if (startingVdTotalPercent > 10.0) {
    issues.push({
      id: `${pump.id}-start-vd-warn`,
      level: 'warn',
      scope,
      message: `แรงดันตกขณะสตาร์ทมอเตอร์ ${startingVdTotalPercent.toFixed(1)}% อยู่ระหว่าง 10–15% (ควรตรวจสอบขีดจำกัดอุปกรณ์ควบคุม)`,
      eitRef: 'มาตรฐานการออกแบบวงจรมอเตอร์ (Starting Voltage Dip แนะนำ ≤ 10%)',
    });
  }

  return {
    pumpId: pump.id,
    tag: pump.tag,
    name: pump.name,
    ratedKw: pump.ratedKw,
    totalQty,
    dutyQty,
    standbyQty,
    flaA,
    eitTableFlaA: Number(eitTableFlaA.toFixed(1)),
    lineInputCurrentA,
    effectiveLinePf,
    unitInputKw,
    unitInputKvar,
    unitInputKva,
    dutyTotalKw,
    dutyTotalKvar,
    dutyTotalKva,
    dutyTotalCurrentA,
    breakerAT,
    autoBreakerAT,
    eitMaxBreakerA,
    starterBom,
    fieldCable,
    fieldRaceway,
    runningVdPercent,
    cumulativeVdPercent,
    startingVdBranchPercent,
    startingVdUpstreamPercent,
    startingVdTotalPercent,
    status: worstStatus(issues),
    issues,
  };
}
