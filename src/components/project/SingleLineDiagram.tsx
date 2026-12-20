import type { ProjectSolution, ProjectState } from '../../types/project';

interface SingleLineDiagramProps {
  project: ProjectState;
  solution: ProjectSolution;
  onSelectNode?: (target: { tab: 'transformer' | 'mdb' | 'mcp' | 'lighting'; mcpId?: string }) => void;
  compact?: boolean;
}

export function SingleLineDiagram({
  project,
  solution,
  onSelectNode,
  compact = false,
}: SingleLineDiagramProps) {
  const mcpCount = Math.max(1, solution.mcps.length);
  const hasCap = solution.capacitor.enabled && solution.capacitor.selectedKvar > 0;
  const hasAux = solution.mdb.additionalFeeders.length > 0;

  // Build list of outgoing columns below MDB busbar
  const columns: Array<{
    key: string;
    kind: 'cap' | 'mcp' | 'aux';
    title: string;
    subtitle: string;
    breaker: string;
    cable: string;
    status: 'pass' | 'warn' | 'fail';
    pumps?: Array<{ tag: string; label: string; starter: string }>;
    mcpId?: string;
  }> = [];

  if (hasCap) {
    columns.push({
      key: 'cap',
      kind: 'cap',
      title: 'CAP BANK',
      subtitle: `${solution.capacitor.selectedKvar} kVAR (${solution.capacitor.stepCount}x${solution.capacitor.stepSizeKvar})`,
      breaker: `CB ${solution.capacitor.breakerAT}AT`,
      cable: solution.capacitor.detunedReactorRecommended ? 'Detuned 7% (189Hz)' : 'Standard Cap Bank',
      status: solution.capacitor.status,
    });
  }

  for (const mcp of solution.mcps) {
    columns.push({
      key: mcp.mcpId,
      kind: 'mcp',
      mcpId: mcp.mcpId,
      title: mcp.tag,
      subtitle: `${mcp.runningKw.toFixed(1)} kW / ${mcp.runningCurrentA.toFixed(0)} A`,
      breaker: `MCCB ${mcp.mainBreakerAT}AT/${mcp.recommendedIcKa}kA`,
      cable: `${mcp.feederCable.parallelRuns > 1 ? `${mcp.feederCable.parallelRuns}x` : ''}${mcp.feederCable.sizeMm2}mm² (VD ${mcp.feederCable.vdPercent}%)`,
      status: mcp.status,
      pumps: mcp.pumps.map((p) => ({
        tag: p.tag,
        label: `${p.ratedKw}kW (${p.dutyQty}D/${p.standbyQty}S)`,
        starter:
          p.starterBom.starterType === 'STAR_DELTA'
            ? 'Y-Δ'
            : p.starterBom.starterType === 'SOFT_STARTER'
              ? 'Soft'
              : p.starterBom.starterType === 'VFD_VSD'
                ? 'VFD'
                : 'DOL',
      })),
    });
  }

  if (hasAux) {
    const auxKw = solution.mdb.additionalFeeders.reduce((s, f) => s + f.demandKw, 0);
    columns.push({
      key: 'aux',
      kind: 'aux',
      title: 'LP / AUX',
      subtitle: `${solution.mdb.additionalFeeders.length} Feeders (${auxKw.toFixed(1)} kW)`,
      breaker: `LP + Aux Panels`,
      cable: `Lighting ${solution.lighting.totalKw.toFixed(2)} kW`,
      status: solution.lighting.status,
    });
  }

  const colWidth = 195;
  const svgWidth = Math.max(760, columns.length * colWidth + 80);
  const centerX = svgWidth / 2;
  const busY = 235;
  const maxPumps = Math.max(1, ...solution.mcps.map((m) => m.pumps.length));
  const svgHeight = Math.max(430, 360 + maxPumps * 34);
  void mcpCount;

  const statusStroke = (s: 'pass' | 'warn' | 'fail') =>
    s === 'fail' ? '#dc2626' : s === 'warn' ? '#d97706' : '#0f2744';

  const statusFill = (s: 'pass' | 'warn' | 'fail') =>
    s === 'fail' ? '#fef2f2' : s === 'warn' ? '#fffbeb' : '#f8fafc';

  const startX = (svgWidth - (columns.length - 1) * colWidth) / 2;
  const busLeft = Math.min(centerX - 180, startX - 40);
  const busRight = Math.max(centerX + 180, startX + (columns.length - 1) * colWidth + 40);

  return (
    <div className="w-full overflow-x-auto rounded-lg border border-slate-200 bg-white p-2">
      <svg
        viewBox={`0 0 ${svgWidth} ${svgHeight}`}
        className={`mx-auto w-full ${compact ? 'max-h-[380px]' : 'max-h-[500px]'}`}
        role="img"
        aria-label="Single-Line Diagram"
      >
        {/* Top Utility / Transformer Node */}
        <g
          className={onSelectNode ? 'cursor-pointer' : ''}
          onClick={() => onSelectNode?.({ tab: 'transformer' })}
        >
          {project.source.type === 'TRANSFORMER' ? (
            <>
              <rect
                x={centerX - 145}
                y={12}
                width={290}
                height={70}
                rx={8}
                fill={statusFill(solution.transformer.status)}
                stroke={statusStroke(solution.transformer.status)}
                strokeWidth={2}
              />
              {/* Transformer double-circle symbol */}
              <circle cx={centerX - 115} cy={38} r={11} fill="none" stroke="#0284c7" strokeWidth={2} />
              <circle cx={centerX - 115} cy={54} r={11} fill="none" stroke="#0284c7" strokeWidth={2} />
              <text x={centerX - 92} y={33} fontSize="12" fontWeight="700" fill="#0f172a">
                TRANSFORMER {solution.transformer.selectedKva} kVA
              </text>
              <text x={centerX - 92} y={49} fontSize="10.5" fill="#334155">
                {project.source.utilityHvKv}kV / {project.system.voltageLL}V • %Z={solution.transformer.impedancePercent}% • Load {solution.transformer.loadingBeforeCapPercent}%
              </text>
              <text x={centerX - 92} y={66} fontSize="10" fill="#0369a1">
                {solution.transformer.hvFuseLinkText} | Isc(LV) = {solution.shortCircuit.buses[0]?.iscTotalKa ?? 0} kA
              </text>
            </>
          ) : (
            <>
              <rect
                x={centerX - 145}
                y={12}
                width={290}
                height={66}
                rx={8}
                fill="#f0f9ff"
                stroke="#0369a1"
                strokeWidth={2}
              />
              <text x={centerX} y={34} textAnchor="middle" fontSize="12" fontWeight="700" fill="#0f172a">
                DIRECT LV SUPPLY ({project.system.voltageLL}V 3P)
              </text>
              <text x={centerX} y={51} textAnchor="middle" fontSize="10.5" fill="#334155">
                {project.source.directLvSourceName}
              </text>
              <text x={centerX} y={66} textAnchor="middle" fontSize="10" fill="#0369a1">
                Upstream Isc = {project.source.directLvIscKa} kA (ไม่มีหม้อแปลงใหม่)
              </text>
            </>
          )}
        </g>

        {/* Vertical Incoming Cable Line */}
        <line x1={centerX} y1={82} x2={centerX} y2={145} stroke="#0f2744" strokeWidth={2.5} />
        <text x={centerX + 12} y={108} fontSize="10" fill="#334155" fontWeight="600">
          Incoming: {solution.mdb.incomingCable.cableSpecText}
        </text>
        <text x={centerX + 12} y={123} fontSize="9.5" fill="#64748b">
          L={project.mdb.incomingLengthM}m | {solution.mdb.incomingRaceway.displayText} | VD {solution.mdb.incomingCable.vdPercent}%
        </text>

        {/* MDB Main Breaker Box */}
        <g
          className={onSelectNode ? 'cursor-pointer' : ''}
          onClick={() => onSelectNode?.({ tab: 'mdb' })}
        >
          <rect
            x={centerX - 135}
            y={145}
            width={270}
            height={52}
            rx={6}
            fill={statusFill(solution.mdb.status)}
            stroke={statusStroke(solution.mdb.status)}
            strokeWidth={2}
          />
          <text x={centerX} y={165} textAnchor="middle" fontSize="12" fontWeight="700" fill="#0f172a">
            {solution.mdb.tag} — MAIN {solution.mdb.mainBreakerType} {solution.mdb.mainBreakerAT}AT / {solution.mdb.recommendedIcKa}kA
          </text>
          <text x={centerX} y={183} textAnchor="middle" fontSize="10" fill="#334155">
            Demand {solution.mdb.demandKw.toFixed(1)} kW / {solution.mdb.demandKva.toFixed(1)} kVA (PF {solution.mdb.combinedPf.toFixed(2)}) • Isc {solution.shortCircuit.mdbBus.iscTotalKa} kA
          </text>
        </g>

        {/* Line from Main CB to MDB Busbar */}
        <line x1={centerX} y1={197} x2={centerX} y2={busY} stroke="#0f2744" strokeWidth={3} />

        {/* MDB Horizontal Main Copper Busbar */}
        <line x1={busLeft} y1={busY} x2={busRight} y2={busY} stroke="#b45309" strokeWidth={6} strokeLinecap="round" />
        <text x={busLeft + 4} y={busY - 8} fontSize="10" fontWeight="700" fill="#92400e">
          Cu BUSBAR: {solution.mdb.busbar.spec} ({solution.mdb.busbar.ampacityA} A)
        </text>

        {/* Outgoing Branches */}
        {columns.map((col, idx) => {
          const x = columns.length === 1 ? centerX : startX + idx * colWidth;
          const cardTop = busY + 46;
          return (
            <g key={col.key}>
              {/* Vertical drop from busbar */}
              <line x1={x} y1={busY} x2={x} y2={cardTop} stroke="#334155" strokeWidth={2} />
              {/* Mini breaker symbol */}
              <rect x={x - 6} y={busY + 14} width={12} height={14} rx={2} fill="#fff" stroke="#0f2744" strokeWidth={1.8} />
              <line x1={x - 4} y1={busY + 17} x2={x + 4} y2={busY + 25} stroke="#0f2744" strokeWidth={1.5} />

              {/* Outgoing Panel Box */}
              <g
                className={onSelectNode ? 'cursor-pointer' : ''}
                onClick={() => {
                  if (!onSelectNode) return;
                  if (col.kind === 'cap') onSelectNode({ tab: 'transformer' });
                  else if (col.kind === 'mcp') onSelectNode({ tab: 'mcp', mcpId: col.mcpId });
                  else onSelectNode({ tab: 'lighting' });
                }}
              >
                <rect
                  x={x - 86}
                  y={cardTop}
                  width={172}
                  height={66}
                  rx={6}
                  fill={statusFill(col.status)}
                  stroke={statusStroke(col.status)}
                  strokeWidth={1.8}
                />
                <text x={x} y={cardTop + 17} textAnchor="middle" fontSize="11.5" fontWeight="700" fill="#0f172a">
                  {col.title}
                </text>
                <text x={x} y={cardTop + 32} textAnchor="middle" fontSize="9.8" fill="#334155">
                  {col.subtitle}
                </text>
                <text x={x} y={cardTop + 46} textAnchor="middle" fontSize="9.2" fill="#0369a1" fontWeight="600">
                  {col.breaker}
                </text>
                <text x={x} y={cardTop + 59} textAnchor="middle" fontSize="8.8" fill="#64748b">
                  {col.cable}
                </text>
              </g>

              {/* Pump motor leaves under MCP */}
              {col.pumps && col.pumps.length > 0 && (
                <g>
                  <line
                    x1={x}
                    y1={cardTop + 66}
                    x2={x}
                    y2={cardTop + 66 + col.pumps.length * 30}
                    stroke="#94a3b8"
                    strokeWidth={1.5}
                  />
                  {col.pumps.map((p, pIdx) => {
                    const py = cardTop + 82 + pIdx * 30;
                    return (
                      <g key={`${col.key}-${pIdx}`}>
                        <line x1={x} y1={py} x2={x - 62} y2={py} stroke="#94a3b8" strokeWidth={1.2} />
                        <circle cx={x - 72} cy={py} r={10} fill="#eff6ff" stroke="#2563eb" strokeWidth={1.5} />
                        <text x={x - 72} y={py + 3.5} textAnchor="middle" fontSize="9" fontWeight="700" fill="#1d4ed8">
                          M
                        </text>
                        <text x={x - 56} y={py - 2} fontSize="9" fontWeight="600" fill="#0f172a">
                          {p.tag} [{p.starter}]
                        </text>
                        <text x={x - 56} y={py + 9} fontSize="8.5" fill="#475569">
                          {p.label}
                        </text>
                      </g>
                    );
                  })}
                </g>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
}
