import type {
  ComplianceIssue,
  ComplianceStatus,
  McpCalcResult,
  McpInput,
  SystemConfig,
  UpstreamImpedanceContext,
  WireSpecItem,
} from '../types/project';
import { STANDARD_BREAKER_AT, selectNextStandardBreakerAT } from './eitTables';
import { calculateCable } from './cable';
import { calculateRaceway } from './conduit';
import { calculatePumpMotor } from './motor';
import { sizeCopperBusbar } from './busbar';

function worstStatus(issues: ComplianceIssue[]): ComplianceStatus {
  if (issues.some((i) => i.level === 'fail')) return 'fail';
  if (issues.some((i) => i.level === 'warn')) return 'warn';
  return 'pass';
}

export function calculateMcp(
  mcp: McpInput,
  sys: SystemConfig,
  upstreamImp?: UpstreamImpedanceContext
): McpCalcResult {
  const issues: ComplianceIssue[] = [];
  const scope = `${mcp.tag} (${mcp.name})`;

  // Evaluate each pump (if allRunningOverride is true, treat totalQty as dutyQty)
  const pumps = mcp.pumps.map((p) => {
    const effectivePump = mcp.allRunningOverride ? { ...p, dutyQty: p.totalQty } : p;
    return calculatePumpMotor(effectivePump, sys, upstreamImp);
  });

  // Collect all duty instances to compute EIT Chapter 6 multi-motor feeder & breaker
  let connectedKw = 0;
  let connectedKva = 0;
  let runningKw = 0;
  let runningKvar = 0;
  let vfdDutyKva = 0;
  const nonVfdDutyFlas: number[] = [];

  let largestDutyCurrentA = 0;
  let largestDutyBreakerA = 0;
  let sumAllDutyCurrentsA = 0;

  for (const p of pumps) {
    connectedKw += p.unitInputKw * p.totalQty;
    connectedKva += p.unitInputKva * p.totalQty;
    runningKw += p.dutyTotalKw;
    runningKvar += p.dutyTotalKvar;

    if (p.starterBom.starterType === 'VFD_VSD') {
      vfdDutyKva += p.dutyTotalKva;
    } else {
      for (let i = 0; i < p.dutyQty; i++) {
        nonVfdDutyFlas.push(p.flaA);
      }
    }

    if (p.dutyQty > 0) {
      sumAllDutyCurrentsA += p.dutyTotalCurrentA;
      if (p.lineInputCurrentA > largestDutyCurrentA) {
        largestDutyCurrentA = p.lineInputCurrentA;
        largestDutyBreakerA = p.breakerAT;
      }
    }

    issues.push(...p.issues);
  }

  // Auxiliary panel load (Control transformer, heater, fan, panel light)
  const auxKva = Math.max(0, mcp.auxLoadKva);
  const auxPf = Math.min(1, Math.max(0.5, mcp.auxPf || 0.85));
  const auxKw = auxKva * auxPf;
  const auxKvar = auxKva * Math.sqrt(Math.max(0, 1 - auxPf * auxPf));
  const auxCurrentA =
    auxKva > 0 && sys.voltageLL > 0 ? (auxKva * 1000) / (Math.sqrt(3) * sys.voltageLL) : 0;

  connectedKw += auxKw;
  connectedKva += auxKva;
  runningKw += auxKw;
  runningKvar += auxKvar;

  const runningKva = Math.sqrt(runningKw * runningKw + runningKvar * runningKvar);
  const runningPf = runningKva > 0 ? Math.min(1, runningKw / runningKva) : 1.0;
  const runningCurrentA =
    runningKva > 0 && sys.voltageLL > 0
      ? (runningKva * 1000) / (Math.sqrt(3) * sys.voltageLL)
      : 0;

  // EIT Chapter 6 Multi-Motor Feeder Rules:
  // I_design = 1.25 * I_largest_duty + sum(I_other_duty) + 1.25 * I_aux
  const sumOtherDutyA = Math.max(0, sumAllDutyCurrentsA - largestDutyCurrentA);
  const eitDesignAmpacityA =
    largestDutyCurrentA > 0
      ? 1.25 * largestDutyCurrentA + sumOtherDutyA + 1.25 * auxCurrentA
      : 1.25 * auxCurrentA;

  // EIT Max Main Breaker = I_CB_largest_duty + sum(I_other_duty) + I_aux
  const eitMaxMainBreakerA =
    largestDutyBreakerA > 0
      ? largestDutyBreakerA + sumOtherDutyA + auxCurrentA
      : Math.max(16, 1.25 * auxCurrentA);

  // Select standard MCCB AT >= eitDesignAmpacityA and <= eitMaxMainBreakerA (if possible, never below eitDesignAmpacityA)
  let autoMainBreakerAT = selectNextStandardBreakerAT(Math.max(16, eitDesignAmpacityA));
  if (autoMainBreakerAT > eitMaxMainBreakerA && largestDutyBreakerA > 0) {
    const belowMax = [...STANDARD_BREAKER_AT]
      .reverse()
      .find((at) => at <= eitMaxMainBreakerA && at >= eitDesignAmpacityA);
    if (belowMax) autoMainBreakerAT = belowMax;
  }

  const mainBreakerAT =
    mcp.mainBreakerOverride.mode === 'manual' && mcp.mainBreakerOverride.manualValue
      ? mcp.mainBreakerOverride.manualValue
      : autoMainBreakerAT;

  if (mainBreakerAT < eitDesignAmpacityA && eitDesignAmpacityA > 0) {
    issues.push({
      id: `${mcp.id}-main-cb-small`,
      level: 'fail',
      scope,
      message: `Main CB ตู้ ${mcp.tag} (${mainBreakerAT} AT) น้อยกว่ากระแสออกแบบตาม วสท. บทที่ 6 (${eitDesignAmpacityA.toFixed(1)} A)`,
      eitRef: 'วสท. 2564 บทที่ 6 (สายป้อนมอเตอร์หลายตัว)',
    });
  } else if (mainBreakerAT > eitMaxMainBreakerA && largestDutyBreakerA > 0) {
    issues.push({
      id: `${mcp.id}-main-cb-over-max`,
      level: 'warn',
      scope,
      message: `Main CB ตู้ ${mcp.tag} (${mainBreakerAT} AT) สูงกว่าค่าสูงสุดแนะนำตาม วสท. (${eitMaxMainBreakerA.toFixed(0)} A)`,
      eitRef: 'วสท. 2564 ข้อ 6.5',
    });
  }

  // MCP Copper Busbar sized >= Main CB AT
  const busbar = sizeCopperBusbar({
    scope: `${scope} Busbar`,
    requiredCurrentA: mainBreakerAT,
    neutralRatio: 1.0,
    override: mcp.busbarOverride,
  });
  issues.push(...busbar.issues);

  // MCP Feeder Cable (MDB -> MCP)
  const ambientC =
    mcp.feederGroup === 'GROUP_5' || mcp.feederGroup === 'GROUP_6'
      ? sys.ambientGroundC
      : sys.ambientAirC;

  const feederCable = calculateCable({
    scope: `Feeder MDB → ${mcp.tag}`,
    designCurrentA: Math.max(eitDesignAmpacityA, runningCurrentA),
    loadCurrentA: runningCurrentA,
    breakerAT: mainBreakerAT,
    isMotorBranch: false,
    phase: '3P',
    voltageLL: sys.voltageLL,
    voltageLN: sys.voltageLN,
    powerFactor: runningPf,
    lengthM: mcp.feederLengthM,
    cableType: mcp.feederCableType,
    coreConfig: mcp.feederCoreConfig,
    group: mcp.feederGroup,
    ambientC,
    groupingCount: mcp.feederGroupingCount,
    spacedOnTray: mcp.feederSpacedOnTray,
    maxVdPercent: sys.feederMaxVdPercent,
    sizeOverride: mcp.feederCableOverride,
    parallelOverride: mcp.feederParallelOverride,
    groundOverride: mcp.feederGroundOverride,
  });
  issues.push(...feederCable.issues);

  // MCP Feeder Raceway (per conduit when parallel conduits used; combined on shared Tray/Wireway)
  const effectiveFeederCore = mcp.feederCableType === 'IEC01_THW' ? '1C' : mcp.feederCoreConfig;
  const isFeederConduit =
    mcp.feederRacewayType === 'PVC' ||
    mcp.feederRacewayType === 'EMT' ||
    mcp.feederRacewayType === 'IMC' ||
    mcp.feederRacewayType === 'RSC';
  const runsPerRaceway = isFeederConduit ? 1 : feederCable.parallelRuns;
  const feederWires: WireSpecItem[] = [
    {
      cableType: mcp.feederCableType,
      coreConfig: effectiveFeederCore,
      sizeMm2: feederCable.sizeMm2,
      count: effectiveFeederCore === '1C' ? 4 * runsPerRaceway : runsPerRaceway,
    },
    {
      cableType: 'IEC01_THW',
      coreConfig: '1C',
      sizeMm2: feederCable.groundSizeMm2,
      count: 1,
    },
  ];

  const feederRaceway = calculateRaceway({
    scope: `Feeder MDB → ${mcp.tag}`,
    racewayType: mcp.feederRacewayType,
    wires: feederWires,
    parallelConduits: isFeederConduit ? feederCable.parallelRuns : 1,
    spaced: mcp.feederSpacedOnTray,
    sizeOverride: mcp.feederRacewayOverride,
  });
  issues.push(...feederRaceway.issues);

  return {
    mcpId: mcp.id,
    tag: mcp.tag,
    name: mcp.name,
    pumps,
    connectedKw: Number(connectedKw.toFixed(2)),
    connectedKva: Number(connectedKva.toFixed(2)),
    runningKw: Number(runningKw.toFixed(2)),
    runningKvar: Number(runningKvar.toFixed(2)),
    runningKva: Number(runningKva.toFixed(2)),
    runningCurrentA: Number(runningCurrentA.toFixed(2)),
    runningPf: Number(runningPf.toFixed(3)),
    vfdDutyKva: Number(vfdDutyKva.toFixed(2)),
    nonVfdDutyFlas,
    largestDutyCurrentA: Number(largestDutyCurrentA.toFixed(2)),
    largestDutyBreakerA,
    auxCurrentA: Number(auxCurrentA.toFixed(2)),
    eitDesignAmpacityA: Number(eitDesignAmpacityA.toFixed(2)),
    eitMaxMainBreakerA: Number(eitMaxMainBreakerA.toFixed(1)),
    mainBreakerAT,
    autoMainBreakerAT,
    recommendedIcKa: 25, // Overwritten by shortCircuit solver in projectSolver
    busbar,
    feederCable,
    feederRaceway,
    status: worstStatus(issues),
    issues,
  };
}
