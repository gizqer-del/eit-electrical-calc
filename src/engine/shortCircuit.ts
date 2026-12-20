import type {
  BusShortCircuitItem,
  McpCalcResult,
  MdbCalcResult,
  ShortCircuitResult,
  SourceConfig,
  SystemConfig,
  TransformerCalcResult,
} from '../types/project';
import { STANDARD_TX_KVA, selectNextBreakerIcKa } from './eitTables';

export interface ShortCircuitInput {
  source: SourceConfig;
  sys: SystemConfig;
  transformer: TransformerCalcResult;
  mdb: MdbCalcResult;
  mcps: McpCalcResult[];
}

export function calculateShortCircuit(input: ShortCircuitInput): ShortCircuitResult {
  return calculateShortCircuitWithLengths({
    ...input,
    mdbIncomingLengthM: 0,
    mcpFeederLengthsM: {},
  });
}

export function calculateShortCircuitWithLengths(params: {
  source: SourceConfig;
  sys: SystemConfig;
  transformer: TransformerCalcResult;
  mdb: MdbCalcResult;
  mdbIncomingLengthM: number;
  mcps: McpCalcResult[];
  mcpFeederLengthsM: Record<string, number>;
}): ShortCircuitResult {
  const { source, sys, transformer, mdb, mdbIncomingLengthM, mcps, mcpFeederLengthsM } = params;
  const vLL = Math.max(200, sys.voltageLL);
  const sqrt3 = Math.sqrt(3);

  let rSource = 0;
  let xSource = 0;
  let sourceScMva = 100;
  const buses: BusShortCircuitItem[] = [];

  const totalNonVfdFlaA = mcps.reduce(
    (sum, mcp) => sum + mcp.nonVfdDutyFlas.reduce((s, a) => s + a, 0),
    0
  );
  const mdbMotorFaultKa = source.includeMotorContribution
    ? Number(((4 * totalNonVfdFlaA) / 1000).toFixed(2))
    : 0;

  if (source.type === 'TRANSFORMER' && transformer.selectedKva > 0) {
    if (!source.infiniteBus && source.utilityMvaSc > 0) {
      const zSys = (vLL * vLL) / (source.utilityMvaSc * 1e6);
      const xrSys = 10;
      const rSys = zSys / Math.sqrt(1 + xrSys * xrSys);
      rSource += rSys;
      xSource += rSys * xrSys;
    }

    const txCatalog =
      STANDARD_TX_KVA.find((t) => t.kva === transformer.selectedKva) ?? STANDARD_TX_KVA[5];
    const zTx =
      ((transformer.impedancePercent / 100) * (vLL * vLL)) / (transformer.selectedKva * 1000);
    const xrTx = txCatalog.xrRatio;
    const rTx = zTx / Math.sqrt(1 + xrTx * xrTx);
    rSource += rTx;
    xSource += rTx * xrTx;

    const zSource = Math.sqrt(rSource * rSource + xSource * xSource);
    const iscTxKa = zSource > 0 ? vLL / (sqrt3 * zSource * 1000) : 0;
    sourceScMva = Number(((sqrt3 * vLL * iscTxKa) / 1000).toFixed(2));

    buses.push({
      busId: 'TX_LV',
      busName: `ขั้วแรงต่ำหม้อแปลง (${transformer.selectedKva} kVA, %Z=${transformer.impedancePercent}%)`,
      iscSourceOnlyKa: Number(iscTxKa.toFixed(2)),
      motorContributionKa: 0,
      iscTotalKa: Number(iscTxKa.toFixed(2)),
      recommendedIcKa: selectNextBreakerIcKa(iscTxKa),
      rTotalOhm: Number(rSource.toFixed(5)),
      xTotalOhm: Number(xSource.toFixed(5)),
    });
  } else {
    const iscUpKa = Math.max(1, source.directLvIscKa || 25);
    const zSource = vLL / (sqrt3 * iscUpKa * 1000);
    const xrUp = 4.0;
    rSource = zSource / Math.sqrt(1 + xrUp * xrUp);
    xSource = rSource * xrUp;
    sourceScMva = Number(((sqrt3 * vLL * iscUpKa) / 1000).toFixed(2));

    buses.push({
      busId: 'LV_SOURCE',
      busName: `จุดรับไฟแรงต่ำต้นทาง (${source.directLvSourceName || 'กฟภ./กฟน. 400V'})`,
      iscSourceOnlyKa: Number(iscUpKa.toFixed(2)),
      motorContributionKa: 0,
      iscTotalKa: Number(iscUpKa.toFixed(2)),
      recommendedIcKa: selectNextBreakerIcKa(iscUpKa),
      rTotalOhm: Number(rSource.toFixed(5)),
      xTotalOhm: Number(xSource.toFixed(5)),
    });
  }

  // Incoming cable R, X
  const incLenKm = Math.max(0, mdbIncomingLengthM) / 1000;
  const incRuns = Math.max(1, mdb.incomingCable.parallelRuns);
  const rInc = (mdb.incomingCable.rOhmPerKm * incLenKm) / incRuns;
  const xInc = (mdb.incomingCable.xOhmPerKm * incLenKm) / incRuns;

  const rMdb = rSource + rInc;
  const xMdb = xSource + xInc;
  const zMdb = Math.sqrt(rMdb * rMdb + xMdb * xMdb);
  const iscMdbSourceKa = zMdb > 0 ? vLL / (sqrt3 * zMdb * 1000) : 0;
  const iscMdbTotalKa = iscMdbSourceKa + mdbMotorFaultKa;

  const mdbBus: BusShortCircuitItem = {
    busId: 'MDB',
    busName: `บัสบาร์หลัก ${mdb.tag} (${mdb.name})`,
    iscSourceOnlyKa: Number(iscMdbSourceKa.toFixed(2)),
    motorContributionKa: mdbMotorFaultKa,
    iscTotalKa: Number(iscMdbTotalKa.toFixed(2)),
    recommendedIcKa: selectNextBreakerIcKa(iscMdbTotalKa),
    rTotalOhm: Number(rMdb.toFixed(5)),
    xTotalOhm: Number(xMdb.toFixed(5)),
  };
  buses.push(mdbBus);

  // Each MCP Busbar
  const mcpBuses: Record<string, BusShortCircuitItem> = {};
  for (const mcp of mcps) {
    const fLenKm = Math.max(0, mcpFeederLengthsM[mcp.mcpId] ?? 0) / 1000;
    const fRuns = Math.max(1, mcp.feederCable.parallelRuns);
    const rFeeder = (mcp.feederCable.rOhmPerKm * fLenKm) / fRuns;
    const xFeeder = (mcp.feederCable.xOhmPerKm * fLenKm) / fRuns;

    const rMcp = rMdb + rFeeder;
    const xMcp = xMdb + xFeeder;
    const zMcp = Math.sqrt(rMcp * rMcp + xMcp * xMcp);
    const iscMcpSourceKa = zMcp > 0 ? vLL / (sqrt3 * zMcp * 1000) : 0;

    // Local non-VFD motors on this MCP contribute ~4*FLA directly at this bus
    const mcpLocalNonVfdFla = mcp.nonVfdDutyFlas.reduce((s, a) => s + a, 0);
    const mcpMotorKa = source.includeMotorContribution
      ? Number(((4 * mcpLocalNonVfdFla) / 1000).toFixed(2))
      : 0;
    const iscMcpTotalKa = iscMcpSourceKa + mcpMotorKa;

    const item: BusShortCircuitItem = {
      busId: mcp.mcpId,
      busName: `บัสบาร์ ${mcp.tag} (${mcp.name})`,
      iscSourceOnlyKa: Number(iscMcpSourceKa.toFixed(2)),
      motorContributionKa: mcpMotorKa,
      iscTotalKa: Number(iscMcpTotalKa.toFixed(2)),
      recommendedIcKa: selectNextBreakerIcKa(iscMcpTotalKa),
      rTotalOhm: Number(rMcp.toFixed(5)),
      xTotalOhm: Number(xMcp.toFixed(5)),
    };
    buses.push(item);
    mcpBuses[mcp.mcpId] = item;
  }

  return {
    includeMotorContribution: source.includeMotorContribution,
    sourceScMva,
    buses,
    mdbBus,
    mcpBuses,
  };
}
