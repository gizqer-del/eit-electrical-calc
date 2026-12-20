import type {
  ComplianceIssue,
  ComplianceStatus,
  LightingProjectResult,
  McpCalcResult,
  MdbCalcResult,
  MdbConfig,
  MdbFeederCalcResult,
  SystemConfig,
  WireSpecItem,
} from '../types/project';
import { selectNextStandardBreakerAT } from './eitTables';
import { calculateCable } from './cable';
import { calculateRaceway } from './conduit';
import { sizeCopperBusbar } from './busbar';

function worstStatus(issues: ComplianceIssue[]): ComplianceStatus {
  if (issues.some((i) => i.level === 'fail')) return 'fail';
  if (issues.some((i) => i.level === 'warn')) return 'warn';
  return 'pass';
}

export interface MdbCalcInput {
  mdb: MdbConfig;
  mcps: McpCalcResult[];
  lighting: LightingProjectResult;
  sys: SystemConfig;
}

export function calculateMdb(input: MdbCalcInput): MdbCalcResult {
  const { mdb, mcps, lighting, sys } = input;
  const issues: ComplianceIssue[] = [];
  const scope = `${mdb.tag} (${mdb.name})`;

  // 1. Evaluate Additional MDB Feeders (including auto-linked Lighting Panel)
  const additionalFeeders: MdbFeederCalcResult[] = mdb.additionalFeeders.map((f) => {
    const connectedKw = f.category === 'LIGHTING_AUTO' ? lighting.totalKw : Math.max(0, f.connectedKw);
    const pf = Math.min(1, Math.max(0.5, f.powerFactor || 0.9));
    const df = Math.min(1, Math.max(0, f.demandFactor));
    const demandKw = connectedKw * df;
    const demandKva = pf > 0 ? demandKw / pf : 0;
    const demandKvar = demandKva * Math.sqrt(Math.max(0, 1 - pf * pf));

    const demandCurrentA =
      f.phase === '3P'
        ? sys.voltageLL > 0
          ? (demandKva * 1000) / (Math.sqrt(3) * sys.voltageLL)
          : 0
        : sys.voltageLN > 0
          ? (demandKva * 1000) / sys.voltageLN
          : 0;

    const autoBreakerAT = selectNextStandardBreakerAT(Math.max(16, 1.25 * demandCurrentA));
    const breakerAT =
      f.breakerOverride.mode === 'manual' && f.breakerOverride.manualValue
        ? f.breakerOverride.manualValue
        : autoBreakerAT;

    const ambientC =
      f.group === 'GROUP_5' || f.group === 'GROUP_6' ? sys.ambientGroundC : sys.ambientAirC;

    const cable = calculateCable({
      scope: `${mdb.tag} → ${f.tag}`,
      designCurrentA: Math.max(1.25 * demandCurrentA, demandCurrentA),
      loadCurrentA: demandCurrentA,
      breakerAT,
      isMotorBranch: false,
      phase: f.phase,
      voltageLL: sys.voltageLL,
      voltageLN: sys.voltageLN,
      powerFactor: pf,
      lengthM: f.lengthM,
      cableType: f.cableType,
      coreConfig: f.phase === '3P' ? f.coreConfig : '1C',
      group: f.group,
      ambientC,
      groupingCount: 1,
      maxVdPercent: sys.feederMaxVdPercent,
      sizeOverride: f.cableSizeOverride,
    });

    const effectiveCore = f.cableType === 'IEC01_THW' || f.phase !== '3P' ? '1C' : f.coreConfig;
    const wireCount =
      effectiveCore === '1C' ? (f.phase === '3P' ? 4 : 2) * cable.parallelRuns : cable.parallelRuns;

    const raceway = calculateRaceway({
      scope: `${mdb.tag} → ${f.tag}`,
      racewayType: f.racewayType,
      wires: [
        { cableType: f.cableType, coreConfig: effectiveCore, sizeMm2: cable.sizeMm2, count: wireCount },
        { cableType: 'IEC01_THW', coreConfig: '1C', sizeMm2: cable.groundSizeMm2, count: 1 },
      ],
      sizeOverride: f.racewayOverride,
    });

    const fIssues: ComplianceIssue[] = [...cable.issues, ...raceway.issues];
    if (breakerAT < demandCurrentA && demandCurrentA > 0) {
      fIssues.push({
        id: `${f.id}-cb-small`,
        level: 'fail',
        scope: `${mdb.tag} → ${f.tag}`,
        message: `เบรกเกอร์ ${breakerAT} AT น้อยกว่ากระแสโหลด (${demandCurrentA.toFixed(1)} A)`,
        eitRef: 'วสท. 2564 บทที่ 3',
      });
    }
    issues.push(...fIssues);

    return {
      feederId: f.id,
      tag: f.tag,
      name: f.name,
      category: f.category,
      phase: f.phase,
      connectedKw: Number(connectedKw.toFixed(2)),
      demandKw: Number(demandKw.toFixed(2)),
      demandKvar: Number(demandKvar.toFixed(2)),
      demandKva: Number(demandKva.toFixed(2)),
      demandCurrentA: Number(demandCurrentA.toFixed(2)),
      breakerAT,
      autoBreakerAT,
      cable,
      raceway,
      status: worstStatus(fIssues),
      issues: fIssues,
    };
  });

  // 2. Aggregate MCPs + Additional Feeders
  let connectedKw = 0;
  let connectedKva = 0;
  let demandKw = 0;
  let demandKvar = 0;
  let totalVfdDutyKva = 0;

  let l1A = 0;
  let l2A = 0;
  let l3A = 0;
  let l1SinglePhaseA = 0;
  let l2SinglePhaseA = 0;
  let l3SinglePhaseA = 0;

  // Track single largest duty motor across the whole MDB for EIT Ch. 6 feeder margin
  let largestMotorDutyA = 0;
  let sumAllMotorDutyA = 0;
  let sumOtherBalancedA = 0;

  for (const mcp of mcps) {
    connectedKw += mcp.connectedKw;
    connectedKva += mcp.connectedKva;
    demandKw += mcp.runningKw;
    demandKvar += mcp.runningKvar;
    totalVfdDutyKva += mcp.vfdDutyKva;

    l1A += mcp.runningCurrentA;
    l2A += mcp.runningCurrentA;
    l3A += mcp.runningCurrentA;

    if (mcp.largestDutyCurrentA > largestMotorDutyA) {
      largestMotorDutyA = mcp.largestDutyCurrentA;
    }
    for (const p of mcp.pumps) {
      sumAllMotorDutyA += p.dutyTotalCurrentA;
    }
    sumOtherBalancedA += mcp.auxCurrentA;
  }

  for (let i = 0; i < additionalFeeders.length; i++) {
    const f = additionalFeeders[i];
    const fIn = mdb.additionalFeeders[i];
    const pf = Math.min(1, Math.max(0.5, fIn.powerFactor || 0.9));
    connectedKw += f.connectedKw;
    connectedKva += f.connectedKw / pf;
    demandKw += f.demandKw;
    demandKvar += f.demandKvar;

    if (f.phase === '3P') {
      l1A += f.demandCurrentA;
      l2A += f.demandCurrentA;
      l3A += f.demandCurrentA;
      sumOtherBalancedA += f.demandCurrentA;
    } else if (f.phase === 'L1') {
      l1A += f.demandCurrentA;
      l1SinglePhaseA += f.demandCurrentA;
    } else if (f.phase === 'L2') {
      l2A += f.demandCurrentA;
      l2SinglePhaseA += f.demandCurrentA;
    } else if (f.phase === 'L3') {
      l3A += f.demandCurrentA;
      l3SinglePhaseA += f.demandCurrentA;
    }
  }

  const demandKva = Math.sqrt(demandKw * demandKw + demandKvar * demandKvar);
  const combinedPf = demandKva > 0 ? Math.min(1, demandKw / demandKva) : 1.0;
  const demandCurrentA =
    demandKva > 0 && sys.voltageLL > 0
      ? (demandKva * 1000) / (Math.sqrt(3) * sys.voltageLL)
      : 0;

  const maxPhaseCurrentA = Math.max(l1A, l2A, l3A);
  const avgPhaseA = (l1A + l2A + l3A) / 3;
  const imbalancePercent =
    avgPhaseA > 0
      ? Number(
          ((Math.max(Math.abs(l1A - avgPhaseA), Math.abs(l2A - avgPhaseA), Math.abs(l3A - avgPhaseA)) /
            avgPhaseA) *
            100).toFixed(1)
        )
      : 0;

  if (imbalancePercent > 15 && maxPhaseCurrentA > 10) {
    issues.push({
      id: 'mdb-phase-imbalance-warn',
      level: 'warn',
      scope,
      message: `ความไม่สมดุลของเฟส L1/L2/L3 = ${imbalancePercent}% (สูงกว่า 15%) — ควรกระจายโหลด 1 เฟสให้สมดุล`,
      eitRef: 'แนวทางออกแบบตู้ MDB (Phase Balance ≤ 15%)',
    });
  }

  // Engineering Call (Non-Circular Upstream Sizing):
  // MDB Main CB / Busbar / Incoming sized on max(EIT multi-motor design, maxPhaseCurrent * (1 + Future Spare%))
  // evaluated BEFORE Cap Bank reduction (fail-safe if Cap Bank trips/offline)
  const effectiveLoadA = Math.max(demandCurrentA, maxPhaseCurrentA);

  const worstSinglePhaseA = Math.max(l1SinglePhaseA, l2SinglePhaseA, l3SinglePhaseA);
  const eitMultiMotorDesignA =
    largestMotorDutyA > 0
      ? 1.25 * largestMotorDutyA +
        Math.max(0, sumAllMotorDutyA - largestMotorDutyA) +
        sumOtherBalancedA +
        worstSinglePhaseA
      : effectiveLoadA * 1.25;

  const spareFactor = 1 + Math.max(0, mdb.futureSparePercent) / 100;
  const spareAdjustedDesignA = effectiveLoadA * spareFactor;
  const governingDesignA = Math.max(eitMultiMotorDesignA, spareAdjustedDesignA);

  const autoMainBreakerAT = selectNextStandardBreakerAT(Math.max(100, governingDesignA));
  const mainBreakerAT =
    mdb.mainBreakerOverride.mode === 'manual' && mdb.mainBreakerOverride.manualValue
      ? mdb.mainBreakerOverride.manualValue
      : autoMainBreakerAT;
  const mainBreakerType: 'MCCB' | 'ACB' = mainBreakerAT >= 800 ? 'ACB' : 'MCCB';

  if (mainBreakerAT < governingDesignA && governingDesignA > 0) {
    issues.push({
      id: 'mdb-main-cb-small',
      level: 'fail',
      scope,
      message: `Main CB ตู้ MDB (${mainBreakerAT} AT) น้อยกว่ากระแสออกแบบ (${governingDesignA.toFixed(1)} A)`,
      eitRef: 'วสท. 2564 บทที่ 3 / บทที่ 6',
    });
  }

  // Copper Busbar sized >= MDB Main Breaker AT
  const busbar = sizeCopperBusbar({
    scope: `${scope} Busbar`,
    requiredCurrentA: mainBreakerAT,
    neutralRatio: mdb.neutralBusbarRatio,
    override: mdb.busbarOverride,
  });
  issues.push(...busbar.issues);

  // Incoming Main Cable (Source/Tx -> MDB)
  const incAmbientC =
    mdb.incomingGroup === 'GROUP_5' || mdb.incomingGroup === 'GROUP_6'
      ? sys.ambientGroundC
      : sys.ambientAirC;

  const incomingCable = calculateCable({
    scope: `สายเมนเข้า ${mdb.tag}`,
    designCurrentA: Math.max(governingDesignA, mainBreakerAT),
    loadCurrentA: effectiveLoadA,
    breakerAT: mainBreakerAT,
    isMotorBranch: false,
    phase: '3P',
    voltageLL: sys.voltageLL,
    voltageLN: sys.voltageLN,
    powerFactor: combinedPf,
    lengthM: mdb.incomingLengthM,
    cableType: mdb.incomingCableType,
    coreConfig: mdb.incomingCoreConfig,
    group: mdb.incomingGroup,
    ambientC: incAmbientC,
    groupingCount: 1,
    spacedOnTray: mdb.incomingSpacedOnTray,
    maxVdPercent: 1.5, // Keep incoming drop tight (<= 1.5%) so downstream MCP+Pump stays <= 5%
    sizeOverride: mdb.incomingCableOverride,
    parallelOverride: mdb.incomingParallelOverride,
    groundOverride: mdb.incomingGroundOverride,
  });
  issues.push(...incomingCable.issues);

  const effectiveIncCore =
    mdb.incomingCableType === 'IEC01_THW' ? '1C' : mdb.incomingCoreConfig;
  const isIncConduit =
    mdb.incomingRacewayType === 'PVC' ||
    mdb.incomingRacewayType === 'EMT' ||
    mdb.incomingRacewayType === 'IMC' ||
    mdb.incomingRacewayType === 'RSC';
  const incRunsInRaceway = isIncConduit ? 1 : incomingCable.parallelRuns;
  const incWires: WireSpecItem[] = [
    {
      cableType: mdb.incomingCableType,
      coreConfig: effectiveIncCore,
      sizeMm2: incomingCable.sizeMm2,
      count: effectiveIncCore === '1C' ? 4 * incRunsInRaceway : incRunsInRaceway,
    },
    {
      cableType: 'IEC01_THW',
      coreConfig: '1C',
      sizeMm2: incomingCable.groundSizeMm2,
      count: 1,
    },
  ];

  const incomingRaceway = calculateRaceway({
    scope: `สายเมนเข้า ${mdb.tag}`,
    racewayType: mdb.incomingRacewayType,
    wires: incWires,
    parallelConduits: isIncConduit ? incomingCable.parallelRuns : 1,
    spaced: mdb.incomingSpacedOnTray,
    sizeOverride: mdb.incomingRacewayOverride,
  });
  issues.push(...incomingRaceway.issues);

  return {
    tag: mdb.tag,
    name: mdb.name,
    additionalFeeders,
    connectedKw: Number(connectedKw.toFixed(2)),
    connectedKva: Number(connectedKva.toFixed(2)),
    demandKw: Number(demandKw.toFixed(2)),
    demandKvar: Number(demandKvar.toFixed(2)),
    demandKva: Number(demandKva.toFixed(2)),
    demandCurrentA: Number(demandCurrentA.toFixed(2)),
    combinedPf: Number(combinedPf.toFixed(3)),
    phaseCurrentsA: {
      l1: Number(l1A.toFixed(1)),
      l2: Number(l2A.toFixed(1)),
      l3: Number(l3A.toFixed(1)),
    },
    maxPhaseCurrentA: Number(maxPhaseCurrentA.toFixed(2)),
    imbalancePercent,
    eitMultiMotorDesignA: Number(eitMultiMotorDesignA.toFixed(2)),
    spareAdjustedDesignA: Number(spareAdjustedDesignA.toFixed(2)),
    governingDesignA: Number(governingDesignA.toFixed(2)),
    mainBreakerAT,
    autoMainBreakerAT,
    mainBreakerType,
    recommendedIcKa: 36, // Overwritten by shortCircuit solver
    busbar,
    incomingCable,
    incomingRaceway,
    totalVfdDutyKva: Number(totalVfdDutyKva.toFixed(2)),
    status: worstStatus(issues),
    issues,
  };
}
