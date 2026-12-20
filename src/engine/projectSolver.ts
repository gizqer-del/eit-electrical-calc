import type {
  ComplianceIssue,
  ComplianceStatus,
  MasterCableRow,
  ProjectSolution,
  ProjectState,
  UpstreamImpedanceContext,
} from '../types/project';

function combineStatus(a: ComplianceStatus, b: ComplianceStatus): ComplianceStatus {
  if (a === 'fail' || b === 'fail') return 'fail';
  if (a === 'warn' || b === 'warn') return 'warn';
  return 'pass';
}
import { INSTALLATION_GROUP_LABELS } from './eitTables';
import { calculateLightingProject } from './lighting';
import { calculateMcp } from './mcp';
import { calculateMdb } from './mdb';
import { calculateSourceAndTransformer } from './transformer';
import { calculateShortCircuitWithLengths } from './shortCircuit';
import { calculateCapacitorBank } from './capacitor';

export function solveProject(project: ProjectState): ProjectSolution {
  // PASS 1: Lighting -> MCPs (branch only) -> MDB -> Source/Tx -> Short-Circuit -> Capacitor Bank
  const lighting = calculateLightingProject(project.lightingRooms);
  const mcpsPass1 = project.mcps.map((mcp) => calculateMcp(mcp, project.system));

  const mdb = calculateMdb({
    mdb: project.mdb,
    mcps: mcpsPass1,
    lighting,
    sys: project.system,
  });

  const txPass1 = calculateSourceAndTransformer({
    source: project.source,
    sys: project.system,
    demandKvaBeforeCap: mdb.demandKva,
  });

  const referenceCapacityKva =
    project.source.type === 'TRANSFORMER' && txPass1.selectedKva > 0
      ? txPass1.selectedKva
      : mdb.demandKva;

  const capacitor = calculateCapacitorBank({
    config: project.capacitor,
    sys: project.system,
    demandKw: mdb.demandKw,
    actualPf: mdb.combinedPf,
    vfdDutyKva: mdb.totalVfdDutyKva,
    referenceCapacityKva,
  });

  // Update transformer with post-Cap-Bank informational loading
  const demandKvaAfterCap =
    mdb.demandKw > 0 && capacitor.projectedPfAfterCap > 0
      ? mdb.demandKw / capacitor.projectedPfAfterCap
      : mdb.demandKva;
  const transformer = calculateSourceAndTransformer({
    source: project.source,
    sys: project.system,
    demandKvaBeforeCap: mdb.demandKva,
    demandKvaAfterCap,
  });

  const mcpFeederLengthsM: Record<string, number> = {};
  for (const m of project.mcps) {
    mcpFeederLengthsM[m.id] = m.feederLengthM;
  }

  const shortCircuit = calculateShortCircuitWithLengths({
    source: project.source,
    sys: project.system,
    transformer,
    mdb,
    mdbIncomingLengthM: project.mdb.incomingLengthM,
    mcps: mcpsPass1,
    mcpFeederLengthsM,
  });

  // Assign recommended IC kA to MDB
  mdb.recommendedIcKa = shortCircuit.mdbBus.recommendedIcKa;

  // PASS 2: Re-evaluate each MCP with actual upstream source/MDB/MCP impedances for full-path Starting VD & Cumulative VD
  const incLenKm = Math.max(0, project.mdb.incomingLengthM) / 1000;
  const incRuns = Math.max(1, mdb.incomingCable.parallelRuns);
  const incROhm = (mdb.incomingCable.rOhmPerKm * incLenKm) / incRuns;
  const incXOhm = (mdb.incomingCable.xOhmPerKm * incLenKm) / incRuns;

  const mcps = project.mcps.map((mcpInput, idx) => {
    const prev = mcpsPass1[idx];
    const fLenKm = Math.max(0, mcpInput.feederLengthM) / 1000;
    const fRuns = Math.max(1, prev.feederCable.parallelRuns);
    const upstreamImp: UpstreamImpedanceContext = {
      sourceScMva: shortCircuit.sourceScMva,
      incomingROhm: incROhm,
      incomingXOhm: incXOhm,
      mcpFeederROhm: (prev.feederCable.rOhmPerKm * fLenKm) / fRuns,
      mcpFeederXOhm: (prev.feederCable.xOhmPerKm * fLenKm) / fRuns,
      mcpFeederVdPercent: prev.feederCable.vdPercent,
      mdbIncomingVdPercent: mdb.incomingCable.vdPercent,
      backgroundRunningLoadKva: mdb.demandKva,
    };

    const solved = calculateMcp(mcpInput, project.system, upstreamImp);
    const busSc = shortCircuit.mcpBuses[mcpInput.id];
    if (busSc) {
      solved.recommendedIcKa = busSc.recommendedIcKa;
    }
    return solved;
  });

  // Build Consolidated Master Cable & Conduit/Raceway Schedule
  const masterCableSchedule: MasterCableRow[] = [];

  // 1. MDB Incoming
  masterCableSchedule.push({
    id: 'cable-mdb-incoming',
    circuitTag: 'MAIN-INC',
    from:
      project.source.type === 'TRANSFORMER'
        ? `หม้อแปลง ${transformer.selectedKva} kVA`
        : project.source.directLvSourceName || 'แหล่งจ่ายแรงต่ำ 400V',
    to: project.mdb.tag,
    description: `สายเมนเข้าตู้ ${project.mdb.tag}`,
    phase: '3P',
    loadCurrentA: mdb.demandCurrentA,
    designCurrentA: mdb.governingDesignA,
    breakerText: `${mdb.mainBreakerType} ${mdb.mainBreakerAT}AT / ${mdb.recommendedIcKa}kA`,
    cableSpecText: mdb.incomingCable.cableSpecText,
    groundSizeMm2: mdb.incomingCable.groundSizeMm2,
    lengthM: project.mdb.incomingLengthM,
    groupLabel: INSTALLATION_GROUP_LABELS[project.mdb.incomingGroup],
    racewayText: mdb.incomingRaceway.displayText,
    fillPercent: mdb.incomingRaceway.fillPercent,
    vdPercent: mdb.incomingCable.vdPercent,
    eitRef: mdb.incomingCable.eitRef,
    status: combineStatus(mdb.incomingCable.status, mdb.incomingRaceway.status),
  });

  // 2. Capacitor Bank Feeder (if enabled and > 0 kVAR)
  if (capacitor.enabled && capacitor.selectedKvar > 0) {
    masterCableSchedule.push({
      id: 'cable-cap-bank',
      circuitTag: 'CAP-BANK',
      from: project.mdb.tag,
      to: `Capacitor Bank ${capacitor.selectedKvar} kVAR`,
      description: `สายป้อน Capacitor Bank (${capacitor.stepsLabel})`,
      phase: '3P',
      loadCurrentA: capacitor.ratedCurrentA,
      designCurrentA: capacitor.designCurrentA,
      breakerText: `MCCB ${capacitor.breakerAT}AT / ${mdb.recommendedIcKa}kA`,
      cableSpecText: capacitor.cable.cableSpecText,
      groundSizeMm2: capacitor.cable.groundSizeMm2,
      lengthM: project.capacitor.cableLengthM,
      groupLabel: INSTALLATION_GROUP_LABELS[project.capacitor.group],
      racewayText: 'เดินภายในห้องไฟฟ้า/รางตู้ MDB',
      fillPercent: 0,
      vdPercent: capacitor.cable.vdPercent,
      eitRef: capacitor.cable.eitRef,
      status: capacitor.cable.status,
    });
  }

  // 3. MCP Feeders + Pump Motor Branch Cables
  for (let i = 0; i < mcps.length; i++) {
    const mcp = mcps[i];
    const mcpIn = project.mcps[i];

    masterCableSchedule.push({
      id: `cable-feeder-${mcp.mcpId}`,
      circuitTag: `FDR-${mcp.tag}`,
      from: project.mdb.tag,
      to: mcp.tag,
      description: `สายป้อนตู้ ${mcp.tag} (${mcp.name})`,
      phase: '3P',
      loadCurrentA: mcp.runningCurrentA,
      designCurrentA: mcp.eitDesignAmpacityA,
      breakerText: `MCCB ${mcp.mainBreakerAT}AT / ${mdb.recommendedIcKa}kA`,
      cableSpecText: mcp.feederCable.cableSpecText,
      groundSizeMm2: mcp.feederCable.groundSizeMm2,
      lengthM: mcpIn.feederLengthM,
      groupLabel: INSTALLATION_GROUP_LABELS[mcpIn.feederGroup],
      racewayText: mcp.feederRaceway.displayText,
      fillPercent: mcp.feederRaceway.fillPercent,
      vdPercent: mcp.feederCable.vdPercent,
      eitRef: mcp.feederCable.eitRef,
      status: combineStatus(mcp.feederCable.status, mcp.feederRaceway.status),
    });

    for (let j = 0; j < mcp.pumps.length; j++) {
      const p = mcp.pumps[j];
      const pIn = mcpIn.pumps[j];
      masterCableSchedule.push({
        id: `cable-pump-${mcp.mcpId}-${p.pumpId}`,
        circuitTag: p.tag,
        from: mcp.tag,
        to: `${p.name} (${p.totalQty} ชุด: ${p.dutyQty}D/${p.standbyQty}S)`,
        description: `สายมอเตอร์ ${p.ratedKw} kW [${p.starterBom.starterLabelTh}] (ต่อ 1 ชุด)`,
        phase: '3P',
        loadCurrentA: p.starterBom.starterType === 'STAR_DELTA' ? Number((p.flaA * 0.58).toFixed(1)) : p.flaA,
        designCurrentA:
          p.starterBom.starterType === 'STAR_DELTA'
            ? Number((1.25 * p.flaA * 0.58).toFixed(1))
            : Number((1.25 * p.flaA).toFixed(1)),
        breakerText: `MCCB ${p.breakerAT}AT / ${mcp.recommendedIcKa}kA`,
        cableSpecText: p.fieldCable.cableSpecText,
        groundSizeMm2: p.fieldCable.groundSizeMm2,
        lengthM: pIn.cableLengthM,
        groupLabel: INSTALLATION_GROUP_LABELS[pIn.group],
        racewayText: p.fieldRaceway.displayText,
        fillPercent: p.fieldRaceway.fillPercent,
        vdPercent: p.runningVdPercent,
        eitRef: p.fieldCable.eitRef,
        status: p.status,
      });
    }
  }

  // 4. Additional MDB Feeders
  for (let i = 0; i < mdb.additionalFeeders.length; i++) {
    const f = mdb.additionalFeeders[i];
    const fIn = project.mdb.additionalFeeders[i];
    masterCableSchedule.push({
      id: `cable-aux-${f.feederId}`,
      circuitTag: f.tag,
      from: project.mdb.tag,
      to: f.name,
      description: `ฟีดเดอร์ ${f.name} (${f.phase})`,
      phase: f.phase,
      loadCurrentA: f.demandCurrentA,
      designCurrentA: Number((1.25 * f.demandCurrentA).toFixed(1)),
      breakerText: `MCCB/MCB ${f.breakerAT}AT / ${mdb.recommendedIcKa}kA`,
      cableSpecText: f.cable.cableSpecText,
      groundSizeMm2: f.cable.groundSizeMm2,
      lengthM: fIn.lengthM,
      groupLabel: INSTALLATION_GROUP_LABELS[fIn.group],
      racewayText: f.raceway.displayText,
      fillPercent: f.raceway.fillPercent,
      vdPercent: f.cable.vdPercent,
      eitRef: f.cable.eitRef,
      status: f.status,
    });
  }

  // Aggregate unique compliance issues across entire project
  const issueMap = new Map<string, ComplianceIssue>();
  const pushIssues = (arr: ComplianceIssue[]) => {
    for (const item of arr) {
      if (!issueMap.has(item.id)) issueMap.set(item.id, item);
    }
  };
  pushIssues(transformer.issues);
  pushIssues(mdb.issues);
  pushIssues(capacitor.issues);
  mcps.forEach((m) => pushIssues(m.issues));
  pushIssues(lighting.issues);

  const allIssues = Array.from(issueMap.values());
  const failCount = allIssues.filter((i) => i.level === 'fail').length;
  const warnCount = allIssues.filter((i) => i.level === 'warn').length;
  const passCount = masterCableSchedule.filter((r) => r.status === 'pass').length;

  return {
    lighting,
    mcps,
    mdb,
    transformer,
    shortCircuit,
    capacitor,
    masterCableSchedule,
    allIssues,
    summaryCounts: { pass: passCount, warn: warnCount, fail: failCount },
  };
}
