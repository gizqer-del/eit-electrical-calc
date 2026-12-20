import { ArrowUpRight, Plus, Trash2 } from 'lucide-react';
import { useProject } from '../../state/ProjectContext';
import {
  CABLE_TRAY_WIDTHS_MM,
  CABLE_TYPE_LABELS,
  CONDUIT_CATALOG,
  COPPER_BUSBAR_CATALOG,
  INSTALLATION_GROUP_LABELS,
  STANDARD_BREAKER_AT,
  STANDARD_WIRE_SIZES,
  WIREWAY_CATALOG,
} from '../../engine/eitTables';
import {
  autoField,
  type CableType,
  type ConduitType,
  type InstallationGroup,
  type MdbFeederInput,
  type PhaseAssignment,
  type RacewayType,
} from '../../types/project';
import { Card } from '../common/Card';
import { StatusBadge } from '../common/StatusBadge';
import { OverrideControl } from '../common/OverrideControl';
import { IssueBanner } from '../common/IssueBanner';

function getRacewayOptions(racewayType: RacewayType): Array<{ value: string; label: string }> {
  if (racewayType === 'WIREWAY') return WIREWAY_CATALOG.map((w) => ({ value: w.spec, label: w.spec }));
  if (racewayType === 'CABLE_TRAY') return CABLE_TRAY_WIDTHS_MM.map((w) => ({ value: `${w} mm`, label: `W = ${w} mm` }));
  return CONDUIT_CATALOG[racewayType as ConduitType].map((c) => ({ value: c.tradeSize, label: c.tradeSize }));
}

export function MdbBusbarView() {
  const { project, solution, updateProject, setActiveTab, setSelectedMcpId } = useProject();
  const mdb = project.mdb;
  const mdbSol = solution.mdb;

  const breakerOptions = STANDARD_BREAKER_AT.map((at) => ({ value: at, label: `${at} AT` }));
  const busbarOptions = COPPER_BUSBAR_CATALOG.map((b) => ({
    value: b.spec,
    label: `${b.spec} (${b.ampacityA}A)`,
  }));
  const wireOptions = STANDARD_WIRE_SIZES.map((s) => ({ value: s, label: `${s} mm²` }));
  const parallelOptions = [1, 2, 3, 4, 5, 6].map((n) => ({ value: n, label: `${n} เส้นขนาน` }));

  const addFeeder = () => {
    const nextNum = mdb.additionalFeeders.length + 1;
    const newFeeder: MdbFeederInput = {
      id: `fdr-${Date.now()}`,
      tag: `AUX-0${nextNum}`,
      name: `ฟีดเดอร์ย่อย ${nextNum}`,
      category: 'AUX',
      phase: '3P',
      connectedKw: 5.0,
      powerFactor: 0.85,
      demandFactor: 0.8,
      lengthM: 25,
      cableType: 'IEC01_THW',
      coreConfig: '1C',
      group: 'GROUP_2',
      racewayType: 'EMT',
      breakerOverride: autoField(),
      cableSizeOverride: autoField(),
      racewayOverride: autoField(),
    };
    updateProject((p) => ({
      ...p,
      mdb: { ...p.mdb, additionalFeeders: [...p.mdb.additionalFeeders, newFeeder] },
    }));
  };

  const updateFeeder = (id: string, updater: (f: MdbFeederInput) => MdbFeederInput) => {
    updateProject((p) => ({
      ...p,
      mdb: {
        ...p.mdb,
        additionalFeeders: p.mdb.additionalFeeders.map((f) => (f.id === id ? updater(f) : f)),
      },
    }));
  };

  const deleteFeeder = (id: string) => {
    updateProject((p) => ({
      ...p,
      mdb: {
        ...p.mdb,
        additionalFeeders: p.mdb.additionalFeeders.filter((f) => f.id !== id),
      },
    }));
  };

  const maxPhase = Math.max(1, mdbSol.maxPhaseCurrentA);

  return (
    <div className="space-y-5">
      {/* Main MDB Specification & Busbar Sizing */}
      <Card
        title={`${mdb.tag} — ${mdb.name}`}
        subtitle="คำนวณ Main Breaker (MCCB/ACB), ขนาดบัสบาร์ทองแดง (Main/N/G) และสายเมนเข้าตู้ก่อนลดกระแสด้วย Cap Bank"
        action={<StatusBadge status={mdbSol.status} />}
      >
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6">
          <label className="block">
            <span className="text-xs font-medium text-slate-600">Tag ตู้ MDB</span>
            <input
              type="text"
              value={mdb.tag}
              onChange={(e) => updateProject((p) => ({ ...p, mdb: { ...p.mdb, tag: e.target.value } }))}
              className="mt-1 w-full rounded border border-slate-300 px-2 py-1.5 text-xs font-semibold"
            />
          </label>
          <label className="block sm:col-span-2">
            <span className="text-xs font-medium text-slate-600">ชื่อตู้ MDB</span>
            <input
              type="text"
              value={mdb.name}
              onChange={(e) => updateProject((p) => ({ ...p, mdb: { ...p.mdb, name: e.target.value } }))}
              className="mt-1 w-full rounded border border-slate-300 px-2 py-1.5 text-xs"
            />
          </label>
          <label className="block">
            <span className="text-xs font-medium text-slate-600">Future Spare (%)</span>
            <input
              type="number"
              min={0}
              max={100}
              value={mdb.futureSparePercent}
              onChange={(e) =>
                updateProject((p) => ({
                  ...p,
                  mdb: { ...p.mdb, futureSparePercent: Number(e.target.value) || 0 },
                }))
              }
              className="mt-1 w-full rounded border border-slate-300 px-2 py-1.5 text-xs tabular-nums"
            />
          </label>
          <label className="block">
            <span className="text-xs font-medium text-slate-600">อัตราส่วน Neutral Busbar</span>
            <select
              value={mdb.neutralBusbarRatio}
              onChange={(e) =>
                updateProject((p) => ({
                  ...p,
                  mdb: { ...p.mdb, neutralBusbarRatio: Number(e.target.value) as 1.0 | 0.5 },
                }))
              }
              className="mt-1 w-full rounded border border-slate-300 bg-white px-2 py-1.5 text-xs"
            >
              <option value={1}>100% (แนะนำเมื่อมี VFD / 1 เฟส)</option>
              <option value={0.5}>50% (เฉพาะโหลดมอเตอร์ 3 เฟสสมดุล)</option>
            </select>
          </label>
          <label className="block">
            <span className="text-xs font-medium text-slate-600">ระยะสายเมนเข้าตู้ (m)</span>
            <input
              type="number"
              min={1}
              value={mdb.incomingLengthM}
              onChange={(e) =>
                updateProject((p) => ({
                  ...p,
                  mdb: { ...p.mdb, incomingLengthM: Number(e.target.value) || 1 },
                }))
              }
              className="mt-1 w-full rounded border border-slate-300 px-2 py-1.5 text-xs tabular-nums"
            />
          </label>
        </div>

        {/* Incoming Cable & Override Controls */}
        <div className="mt-4 grid grid-cols-2 gap-3 border-t border-slate-100 pt-4 sm:grid-cols-4 lg:grid-cols-8">
          <label className="block">
            <span className="text-xs font-medium text-slate-600">ชนิดสายเมน</span>
            <select
              value={mdb.incomingCableType}
              onChange={(e) =>
                updateProject((p) => ({
                  ...p,
                  mdb: { ...p.mdb, incomingCableType: e.target.value as CableType },
                }))
              }
              className="mt-1 w-full rounded border border-slate-300 bg-white px-2 py-1 text-xs"
            >
              {(Object.keys(CABLE_TYPE_LABELS) as CableType[]).map((k) => (
                <option key={k} value={k}>{CABLE_TYPE_LABELS[k]}</option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="text-xs font-medium text-slate-600">กลุ่มการติดตั้ง</span>
            <select
              value={mdb.incomingGroup}
              onChange={(e) =>
                updateProject((p) => ({
                  ...p,
                  mdb: { ...p.mdb, incomingGroup: e.target.value as InstallationGroup },
                }))
              }
              className="mt-1 w-full rounded border border-slate-300 bg-white px-2 py-1 text-xs"
            >
              {(Object.keys(INSTALLATION_GROUP_LABELS) as InstallationGroup[]).map((g) => (
                <option key={g} value={g}>{g.replace('_', ' ')}</option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="text-xs font-medium text-slate-600">ราง / ท่อเมน</span>
            <select
              value={mdb.incomingRacewayType}
              onChange={(e) =>
                updateProject((p) => ({
                  ...p,
                  mdb: {
                    ...p.mdb,
                    incomingRacewayType: e.target.value as RacewayType,
                    incomingRacewayOverride: autoField(),
                  },
                }))
              }
              className="mt-1 w-full rounded border border-slate-300 bg-white px-2 py-1 text-xs"
            >
              <option value="CABLE_TRAY">Cable Tray / Ladder</option>
              <option value="PVC">ท่อ PVC</option>
              <option value="IMC">ท่อ IMC</option>
              <option value="RSC">ท่อ RSC</option>
              <option value="WIREWAY">Wireway</option>
            </select>
          </label>

          <OverrideControl
            label="Main CB MDB"
            field={mdb.mainBreakerOverride}
            autoValue={mdbSol.autoMainBreakerAT}
            options={breakerOptions}
            onChange={(next) =>
              updateProject((p) => ({ ...p, mdb: { ...p.mdb, mainBreakerOverride: next } }))
            }
          />
          <OverrideControl
            label="บัสบาร์ทองแดง"
            field={mdb.busbarOverride}
            autoValue={mdbSol.busbar.autoSpec}
            options={busbarOptions}
            onChange={(next) =>
              updateProject((p) => ({ ...p, mdb: { ...p.mdb, busbarOverride: next } }))
            }
          />
          <OverrideControl
            label="ขนาดสายเมน"
            field={mdb.incomingCableOverride}
            autoValue={mdbSol.incomingCable.autoSizeMm2}
            options={wireOptions}
            onChange={(next) =>
              updateProject((p) => ({ ...p, mdb: { ...p.mdb, incomingCableOverride: next } }))
            }
          />
          <OverrideControl
            label="เส้นขนาน/เฟส"
            field={mdb.incomingParallelOverride}
            autoValue={mdbSol.incomingCable.autoParallelRuns}
            options={parallelOptions}
            onChange={(next) =>
              updateProject((p) => ({ ...p, mdb: { ...p.mdb, incomingParallelOverride: next } }))
            }
          />
          <OverrideControl
            label="ขนาดราง/ท่อเมน"
            field={mdb.incomingRacewayOverride}
            autoValue={mdbSol.incomingRaceway.autoSize}
            options={getRacewayOptions(mdb.incomingRacewayType)}
            onChange={(next) =>
              updateProject((p) => ({ ...p, mdb: { ...p.mdb, incomingRacewayOverride: next } }))
            }
          />
        </div>

        <IssueBanner issues={mdbSol.issues} />

        {/* Summary & Busbar Visual Cards */}
        <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div className="lg:col-span-7 grid grid-cols-2 gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs sm:grid-cols-3 tabular-nums">
            <div>
              <div className="text-slate-500">Total Demand Load</div>
              <div className="text-sm font-bold text-[#0F2744]">
                {mdbSol.demandKva.toFixed(1)} kVA ({mdbSol.demandKw.toFixed(1)} kW)
              </div>
              <div className="text-[11px] text-slate-500">
                I_demand = {mdbSol.demandCurrentA.toFixed(1)} A • PF = {mdbSol.combinedPf.toFixed(3)}
              </div>
            </div>
            <div>
              <div className="text-slate-500">กระแสออกแบบควบคุม</div>
              <div className="text-sm font-bold text-sky-900">
                {mdbSol.governingDesignA.toFixed(1)} A
              </div>
              <div className="text-[11px] text-slate-500">
                max(EIT {mdbSol.eitMultiMotorDesignA.toFixed(0)}A, Spare {mdbSol.spareAdjustedDesignA.toFixed(0)}A)
              </div>
            </div>
            <div>
              <div className="text-slate-500">Main Breaker</div>
              <div className="text-sm font-bold text-slate-900">
                {mdbSol.mainBreakerType} {mdbSol.mainBreakerAT} AT / {mdbSol.recommendedIcKa} kA
              </div>
              <div className="text-[11px] text-slate-500">
                Isc ที่บัส = {solution.shortCircuit.mdbBus.iscTotalKa} kA
              </div>
            </div>
            <div className="col-span-2 sm:col-span-3 border-t border-slate-200 pt-2">
              <span className="text-slate-500">สายเมนเข้าตู้ MDB:</span>{' '}
              <strong className="text-[#0F2744]">{mdbSol.incomingCable.cableSpecText}</strong> •{' '}
              <span>{mdbSol.incomingRaceway.displayText}</span> •{' '}
              <span>Iz = {mdbSol.incomingCable.effectiveAmpacityA} A</span> •{' '}
              <span>VD = {mdbSol.incomingCable.vdPercent}%</span>
            </div>
          </div>

          {/* Busbar + Phase Balance */}
          <div className="lg:col-span-5 space-y-3 rounded-lg border border-amber-200 bg-amber-50/40 p-3 text-xs tabular-nums">
            <div>
              <div className="font-bold text-amber-950">ขนาดบัสบาร์ทองแดง (DIN 43671 / วสท. 40°C)</div>
              <div className="mt-1 flex flex-wrap gap-2">
                <span className="rounded bg-amber-600 px-2 py-0.5 font-semibold text-white">
                  {mdbSol.busbar.phaseBarText}
                </span>
                <span className="rounded bg-sky-700 px-2 py-0.5 font-semibold text-white">
                  {mdbSol.busbar.neutralBarText}
                </span>
                <span className="rounded bg-emerald-700 px-2 py-0.5 font-semibold text-white">
                  {mdbSol.busbar.groundBarText}
                </span>
              </div>
            </div>
            <div className="border-t border-amber-200/70 pt-2">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-slate-700">สมดุลเฟส (Phase Balance L1 / L2 / L3)</span>
                <span className={`font-bold ${mdbSol.imbalancePercent > 15 ? 'text-rose-600' : 'text-emerald-700'}`}>
                  Unbalance {mdbSol.imbalancePercent}%
                </span>
              </div>
              <div className="mt-1.5 space-y-1">
                {(['l1', 'l2', 'l3'] as const).map((ph) => {
                  const val = mdbSol.phaseCurrentsA[ph];
                  const pct = Math.min(100, (val / maxPhase) * 100);
                  const color = ph === 'l1' ? 'bg-amber-700' : ph === 'l2' ? 'bg-slate-800' : 'bg-slate-500';
                  return (
                    <div key={ph} className="flex items-center gap-2">
                      <span className="w-6 font-bold uppercase text-slate-600">{ph}</span>
                      <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-200">
                        <div className={`h-full ${color}`} style={{ width: `${pct}%` }} />
                      </div>
                      <span className="w-16 text-right font-semibold">{val.toFixed(1)} A</span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </Card>

      {/* Linked MCP Feeders Table */}
      <Card
        title="ฟีดเดอร์ตู้ควบคุมเครื่องสูบน้ำ (เชื่อมข้อมูลอัตโนมัติจากหน้า MCP)"
        subtitle="คลิกที่แถวของตู้ MCP เพื่อเข้าไปแก้ไขเครื่องสูบน้ำภายในตู้ได้ทันที"
      >
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-xs tabular-nums">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-left text-slate-600">
                <th className="px-3 py-2">ตู้ MCP</th>
                <th className="px-3 py-2 text-right">Connected (kW)</th>
                <th className="px-3 py-2 text-right">Duty kW / kVA</th>
                <th className="px-3 py-2 text-right">PF</th>
                <th className="px-3 py-2 text-right">กระแสใช้งาน (A)</th>
                <th className="px-3 py-2">Breaker MDB</th>
                <th className="px-3 py-2">สายป้อน & ท่อ/ราง</th>
                <th className="px-3 py-2 text-right">VD (%)</th>
                <th className="px-3 py-2">สถานะ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {solution.mcps.map((mcp) => (
                <tr
                  key={mcp.mcpId}
                  onClick={() => {
                    setSelectedMcpId(mcp.mcpId);
                    setActiveTab('mcp');
                  }}
                  className="cursor-pointer hover:bg-sky-50/70"
                >
                  <td className="px-3 py-2 font-semibold text-[#0F2744]">
                    <span className="inline-flex items-center gap-1">
                      {mcp.tag} — {mcp.name}
                      <ArrowUpRight className="h-3.5 w-3.5 text-sky-600" />
                    </span>
                  </td>
                  <td className="px-3 py-2 text-right">{mcp.connectedKw.toFixed(1)}</td>
                  <td className="px-3 py-2 text-right font-semibold">
                    {mcp.runningKw.toFixed(1)} / {mcp.runningKva.toFixed(1)}
                  </td>
                  <td className="px-3 py-2 text-right">{mcp.runningPf.toFixed(2)}</td>
                  <td className="px-3 py-2 text-right font-bold">{mcp.runningCurrentA.toFixed(1)} A</td>
                  <td className="px-3 py-2">MCCB {mcp.mainBreakerAT}AT / {mdbSol.recommendedIcKa}kA</td>
                  <td className="px-3 py-2">
                    <div>{mcp.feederCable.cableSpecText}</div>
                    <div className="text-[11px] text-slate-500">{mcp.feederRaceway.displayText}</div>
                  </td>
                  <td className="px-3 py-2 text-right">{mcp.feederCable.vdPercent.toFixed(2)}%</td>
                  <td className="px-3 py-2"><StatusBadge status={mcp.status} compact /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Additional MDB Feeders (Lighting, Receptacles, HVAC, Aux, Spare) */}
      <Card
        title="ฟีดเดอร์ย่อยอื่นๆ บนตู้ MDB (แสงสว่าง / เต้ารับ / แอร์ / Spare)"
        action={
          <button
            type="button"
            onClick={addFeeder}
            className="inline-flex items-center gap-1 rounded-md bg-[#0F2744] px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
          >
            <Plus className="h-3.5 w-3.5" /> เพิ่มฟีดเดอร์
          </button>
        }
      >
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-xs tabular-nums">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-left text-slate-600">
                <th className="px-2 py-2">Tag</th>
                <th className="px-2 py-2">ชื่อฟีดเดอร์</th>
                <th className="px-2 py-2">เฟส</th>
                <th className="px-2 py-2 text-right">Conn. kW</th>
                <th className="px-2 py-2 text-right">DF / PF</th>
                <th className="px-2 py-2 text-right">ระยะ (m)</th>
                <th className="px-2 py-2 text-right">I_dem (A)</th>
                <th className="px-2 py-2">Breaker</th>
                <th className="px-2 py-2">สายไฟ & ท่อ</th>
                <th className="px-2 py-2">สถานะ</th>
                <th className="px-2 py-2" />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {mdb.additionalFeeders.map((f, idx) => {
                const fSol = mdbSol.additionalFeeders[idx];
                if (!fSol) return null;
                const isAutoLight = f.category === 'LIGHTING_AUTO';
                return (
                  <tr key={f.id}>
                    <td className="px-2 py-2">
                      <input
                        type="text"
                        value={f.tag}
                        onChange={(e) => updateFeeder(f.id, (x) => ({ ...x, tag: e.target.value }))}
                        className="w-20 rounded border border-slate-300 px-1.5 py-1 font-semibold"
                      />
                    </td>
                    <td className="px-2 py-2">
                      <input
                        type="text"
                        value={f.name}
                        onChange={(e) => updateFeeder(f.id, (x) => ({ ...x, name: e.target.value }))}
                        className="w-44 rounded border border-slate-300 px-1.5 py-1"
                      />
                    </td>
                    <td className="px-2 py-2">
                      <select
                        value={f.phase}
                        onChange={(e) =>
                          updateFeeder(f.id, (x) => ({ ...x, phase: e.target.value as PhaseAssignment }))
                        }
                        className="rounded border border-slate-300 bg-white px-1.5 py-1"
                      >
                        <option value="3P">3P</option>
                        <option value="L1">L1 (1P)</option>
                        <option value="L2">L2 (1P)</option>
                        <option value="L3">L3 (1P)</option>
                      </select>
                    </td>
                    <td className="px-2 py-2 text-right">
                      {isAutoLight ? (
                        <span className="font-bold text-sky-700" title="ดึงจากแท็บระบบแสงสว่างอัตโนมัติ">
                          {fSol.connectedKw.toFixed(2)} (Auto)
                        </span>
                      ) : (
                        <input
                          type="number"
                          min={0}
                          step={0.5}
                          value={f.connectedKw}
                          onChange={(e) =>
                            updateFeeder(f.id, (x) => ({ ...x, connectedKw: Number(e.target.value) || 0 }))
                          }
                          className="w-16 rounded border border-slate-300 px-1.5 py-1 text-right"
                        />
                      )}
                    </td>
                    <td className="px-2 py-2">
                      <div className="flex justify-end gap-1">
                        <input
                          type="number"
                          min={0.1}
                          max={1}
                          step={0.05}
                          value={f.demandFactor}
                          onChange={(e) =>
                            updateFeeder(f.id, (x) => ({ ...x, demandFactor: Number(e.target.value) || 1 }))
                          }
                          className="w-12 rounded border border-slate-300 px-1 py-1 text-right"
                          title="Demand Factor"
                        />
                        <input
                          type="number"
                          min={0.5}
                          max={1}
                          step={0.05}
                          value={f.powerFactor}
                          onChange={(e) =>
                            updateFeeder(f.id, (x) => ({ ...x, powerFactor: Number(e.target.value) || 0.9 }))
                          }
                          className="w-12 rounded border border-slate-300 px-1 py-1 text-right"
                          title="Power Factor"
                        />
                      </div>
                    </td>
                    <td className="px-2 py-2 text-right">
                      <input
                        type="number"
                        min={1}
                        value={f.lengthM}
                        onChange={(e) =>
                          updateFeeder(f.id, (x) => ({ ...x, lengthM: Number(e.target.value) || 1 }))
                        }
                        className="w-14 rounded border border-slate-300 px-1.5 py-1 text-right"
                      />
                    </td>
                    <td className="px-2 py-2 text-right font-bold">{fSol.demandCurrentA.toFixed(1)}</td>
                    <td className="px-2 py-2 w-28">
                      <OverrideControl
                        compact
                        field={f.breakerOverride}
                        autoValue={fSol.autoBreakerAT}
                        options={breakerOptions}
                        onChange={(next) => updateFeeder(f.id, (x) => ({ ...x, breakerOverride: next }))}
                      />
                    </td>
                    <td className="px-2 py-2">
                      <div className="font-medium text-slate-800">{fSol.cable.cableSpecText}</div>
                      <div className="text-[11px] text-slate-500">
                        {fSol.raceway.displayText} • VD {fSol.cable.vdPercent}%
                      </div>
                    </td>
                    <td className="px-2 py-2"><StatusBadge status={fSol.status} compact /></td>
                    <td className="px-2 py-2">
                      {!isAutoLight && (
                        <button
                          type="button"
                          onClick={() => deleteFeeder(f.id)}
                          className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
