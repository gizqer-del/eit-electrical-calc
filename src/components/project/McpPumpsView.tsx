import { useState } from 'react';
import { Calculator, Cpu, Plus, Trash2, Wrench } from 'lucide-react';
import { useProject } from '../../state/ProjectContext';
import {
  CABLE_TRAY_WIDTHS_MM,
  CABLE_TYPE_LABELS,
  CONDUIT_CATALOG,
  COPPER_BUSBAR_CATALOG,
  INSTALLATION_GROUP_LABELS,
  MOTOR_KW_CATALOG,
  STANDARD_BREAKER_AT,
  STANDARD_WIRE_SIZES,
  WIREWAY_CATALOG,
  getMotorCatalogItem,
} from '../../engine/eitTables';
import { STARTER_LABELS_TH, estimateHydraulicPump } from '../../engine/motor';
import {
  autoField,
  type CableType,
  type ConduitType,
  type CoreConfig,
  type FlaSource,
  type InstallationGroup,
  type McpInput,
  type PumpInput,
  type RacewayType,
  type StarterType,
} from '../../types/project';
import { Card } from '../common/Card';
import { StatusBadge } from '../common/StatusBadge';
import { OverrideControl } from '../common/OverrideControl';
import { IssueBanner } from '../common/IssueBanner';

function getRacewayOptions(racewayType: RacewayType): Array<{ value: string; label: string }> {
  if (racewayType === 'WIREWAY') {
    return WIREWAY_CATALOG.map((w) => ({ value: w.spec, label: w.spec }));
  }
  if (racewayType === 'CABLE_TRAY') {
    return CABLE_TRAY_WIDTHS_MM.map((w) => ({ value: `${w} mm`, label: `W = ${w} mm` }));
  }
  return CONDUIT_CATALOG[racewayType as ConduitType].map((c) => ({
    value: c.tradeSize,
    label: c.tradeSize,
  }));
}

export function McpPumpsView() {
  const { project, solution, selectedMcpId, setSelectedMcpId, updateProject } = useProject();

  // Hydraulic estimator local state
  const [showHydCalc, setShowHydCalc] = useState(false);
  const [hydFlow, setHydFlow] = useState(100);
  const [hydUnit, setHydUnit] = useState<'m3h' | 'ls'>('m3h');
  const [hydHead, setHydHead] = useState(40);
  const [hydEff, setHydEff] = useState(0.7);
  const [hydMargin, setHydMargin] = useState(15);

  const hydResult = estimateHydraulicPump({
    flowValue: hydFlow,
    flowUnit: hydUnit,
    headM: hydHead,
    fluidSg: 1.0,
    pumpEfficiency: hydEff,
    safetyMarginPercent: hydMargin,
  });

  const activeMcpIdx = Math.max(
    0,
    project.mcps.findIndex((m) => m.id === selectedMcpId)
  );
  const activeMcp = project.mcps[activeMcpIdx];
  const activeMcpSol = solution.mcps[activeMcpIdx];

  const updateActiveMcp = (updater: (mcp: McpInput) => McpInput) => {
    if (!activeMcp) return;
    updateProject((prev) => ({
      ...prev,
      mcps: prev.mcps.map((m) => (m.id === activeMcp.id ? updater(m) : m)),
    }));
  };

  const updatePump = (pumpId: string, updater: (p: PumpInput) => PumpInput) => {
    updateActiveMcp((m) => ({
      ...m,
      pumps: m.pumps.map((p) => (p.id === pumpId ? updater(p) : p)),
    }));
  };

  const addMcp = () => {
    const nextNum = project.mcps.length + 1;
    const newId = `mcp-${Date.now()}`;
    const newMcp: McpInput = {
      id: newId,
      tag: `MCP-${nextNum}`,
      name: `ตู้ควบคุมเครื่องสูบน้ำชุดที่ ${nextNum}`,
      allRunningOverride: false,
      auxLoadKva: 1.0,
      auxPf: 0.85,
      pumps: [],
      feederLengthM: 25,
      feederCableType: 'CV_XLPE',
      feederCoreConfig: '4C',
      feederGroup: 'GROUP_7',
      feederGroupingCount: 1,
      feederSpacedOnTray: false,
      feederRacewayType: 'CABLE_TRAY',
      mainBreakerOverride: autoField(),
      busbarOverride: autoField(),
      feederCableOverride: autoField(),
      feederParallelOverride: autoField(),
      feederGroundOverride: autoField(),
      feederRacewayOverride: autoField(),
    };
    updateProject((prev) => ({ ...prev, mcps: [...prev.mcps, newMcp] }));
    setSelectedMcpId(newId);
  };

  const deleteActiveMcp = () => {
    if (!activeMcp || project.mcps.length <= 1) return;
    const remaining = project.mcps.filter((m) => m.id !== activeMcp.id);
    updateProject((prev) => ({ ...prev, mcps: remaining }));
    setSelectedMcpId(remaining[0].id);
  };

  const addPump = (presetKw = 15, presetStarter: StarterType = 'STAR_DELTA') => {
    if (!activeMcp) return;
    const motorInfo = getMotorCatalogItem(presetKw);
    const nextNum = activeMcp.pumps.length + 1;
    const newPump: PumpInput = {
      id: `p-${Date.now()}-${nextNum}`,
      tag: `P-${activeMcpIdx + 1}0${nextNum}`,
      name: `เครื่องสูบน้ำ ${presetKw} kW`,
      ratedKw: motorInfo.kw,
      efficiency: motorInfo.typicalEff,
      powerFactor: motorInfo.typicalPf,
      flaSource: 'calculated',
      totalQty: 2,
      dutyQty: 1,
      starterType: presetStarter,
      heavyDutyStart: false,
      includeBypassContactor: presetStarter === 'SOFT_STARTER',
      includeLineReactor: presetStarter === 'VFD_VSD',
      cableLengthM: 30,
      cableType: 'CV_XLPE',
      coreConfig: presetStarter === 'STAR_DELTA' ? '1C' : '3C',
      group: 'GROUP_2',
      groupingCount: 1,
      spacedOnTray: false,
      racewayType: 'EMT',
      breakerOverride: autoField(),
      cableSizeOverride: autoField(),
      parallelOverride: autoField(),
      groundOverride: autoField(),
      racewayOverride: autoField(),
    };
    updateActiveMcp((m) => ({ ...m, pumps: [...m.pumps, newPump] }));
  };

  const deletePump = (pumpId: string) => {
    updateActiveMcp((m) => ({
      ...m,
      pumps: m.pumps.filter((p) => p.id !== pumpId),
    }));
  };

  const wireSizeOptions = STANDARD_WIRE_SIZES.map((s) => ({ value: s, label: `${s} mm²` }));
  const parallelOptions = [1, 2, 3, 4, 5, 6].map((n) => ({ value: n, label: `${n} เส้นขนาน` }));
  const breakerOptions = STANDARD_BREAKER_AT.map((at) => ({ value: at, label: `${at} AT` }));
  const busbarOptions = COPPER_BUSBAR_CATALOG.map((b) => ({
    value: b.spec,
    label: `${b.spec} (${b.ampacityA}A)`,
  }));

  if (!activeMcp || !activeMcpSol) {
    return (
      <Card title="เครื่องสูบน้ำ & ตู้ MCP">
        <button
          type="button"
          onClick={addMcp}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F2744] px-3 py-2 text-xs font-semibold text-white"
        >
          <Plus className="h-4 w-4" /> สร้างตู้ MCP ใหม่
        </button>
      </Card>
    );
  }

  return (
    <div className="space-y-5">
      {/* MCP Selector Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {project.mcps.map((m, idx) => {
            const sol = solution.mcps[idx];
            const selected = m.id === activeMcp.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => setSelectedMcpId(m.id)}
                className={`inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-xs font-semibold transition ${
                  selected
                    ? 'border-[#0F2744] bg-[#0F2744] text-white shadow-xs'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                <Cpu className="h-3.5 w-3.5" />
                <span>{m.tag}</span>
                <span className={`tabular-nums text-[11px] ${selected ? 'text-sky-200' : 'text-slate-400'}`}>
                  ({sol?.runningKw.toFixed(1) ?? 0} kW)
                </span>
              </button>
            );
          })}
          <button
            type="button"
            onClick={addMcp}
            className="inline-flex items-center gap-1 rounded-lg border border-dashed border-sky-400 bg-sky-50 px-3 py-2 text-xs font-semibold text-sky-800 hover:bg-sky-100"
          >
            <Plus className="h-3.5 w-3.5" /> เพิ่มตู้ MCP
          </button>
        </div>

        <button
          type="button"
          onClick={() => setShowHydCalc((v) => !v)}
          className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-2 text-xs font-semibold text-indigo-800 hover:bg-indigo-100"
        >
          <Calculator className="h-4 w-4" />
          {showHydCalc ? 'ซ่อนตัวช่วยคำนวณกำลังปั๊ม (Q, H)' : 'ตัวช่วยคำนวณกำลังปั๊มจาก Q, Head'}
        </button>
      </div>

      {/* Collapsible Hydraulic Pump Estimator */}
      {showHydCalc && (
        <Card
          title="ตัวช่วยคำนวณขนาดมอเตอร์เครื่องสูบน้ำจากอัตราการไหล (Q) และเฮด (H)"
          subtitle="สูตร P_shaft = (9.81 × SG × Q × H) / η_pump แล้วเผื่อ Safety Margin เพื่อเลือกขนาดมอเตอร์มาตรฐาน IEC"
          className="border-indigo-200 bg-indigo-50/30"
        >
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-6">
            <label className="block">
              <span className="text-xs font-medium text-slate-600">อัตราการไหล (Q)</span>
              <input
                type="number"
                min={0}
                step={5}
                value={hydFlow}
                onChange={(e) => setHydFlow(Number(e.target.value) || 0)}
                className="mt-1 w-full rounded border border-slate-300 bg-white px-2 py-1.5 text-xs tabular-nums"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-slate-600">หน่วย Q</span>
              <select
                value={hydUnit}
                onChange={(e) => setHydUnit(e.target.value as 'm3h' | 'ls')}
                className="mt-1 w-full rounded border border-slate-300 bg-white px-2 py-1.5 text-xs"
              >
                <option value="m3h">m³/hr</option>
                <option value="ls">L/s</option>
              </select>
            </label>
            <label className="block">
              <span className="text-xs font-medium text-slate-600">Total Head (m)</span>
              <input
                type="number"
                min={0}
                step={1}
                value={hydHead}
                onChange={(e) => setHydHead(Number(e.target.value) || 0)}
                className="mt-1 w-full rounded border border-slate-300 bg-white px-2 py-1.5 text-xs tabular-nums"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-slate-600">ประสิทธิภาพปั๊ม (ηp)</span>
              <input
                type="number"
                min={0.2}
                max={0.95}
                step={0.05}
                value={hydEff}
                onChange={(e) => setHydEff(Number(e.target.value) || 0.7)}
                className="mt-1 w-full rounded border border-slate-300 bg-white px-2 py-1.5 text-xs tabular-nums"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-slate-600">Safety Margin (%)</span>
              <input
                type="number"
                min={0}
                max={50}
                value={hydMargin}
                onChange={(e) => setHydMargin(Number(e.target.value) || 15)}
                className="mt-1 w-full rounded border border-slate-300 bg-white px-2 py-1.5 text-xs tabular-nums"
              />
            </label>
            <div className="flex flex-col justify-end">
              <button
                type="button"
                onClick={() => addPump(hydResult.recommendedStandardKw, hydResult.recommendedStandardKw >= 15 ? 'STAR_DELTA' : 'DOL')}
                className="rounded-md bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-500"
              >
                + เพิ่มปั๊ม {hydResult.recommendedStandardKw} kW เข้า {activeMcp.tag}
              </button>
            </div>
          </div>
          <div className="mt-3 flex flex-wrap gap-4 rounded-lg bg-white px-3 py-2 text-xs border border-indigo-100 tabular-nums">
            <span>Q = <strong>{hydResult.flowM3h} m³/hr</strong></span>
            <span>P_hyd = <strong>{hydResult.hydraulicKw} kW</strong></span>
            <span>P_shaft = <strong>{hydResult.shaftKw} kW</strong></span>
            <span>ต้องการ (+{hydMargin}%) = <strong>{hydResult.requiredMotorKw} kW</strong></span>
            <span className="text-indigo-700 font-bold">
              แนะนำมอเตอร์มาตรฐาน IEC = {hydResult.recommendedStandardKw} kW
            </span>
          </div>
        </Card>
      )}

      {/* MCP Panel Header, Main Feeder & Busbar */}
      <Card
        title={`${activeMcp.tag} — ${activeMcp.name}`}
        subtitle="การคำนวณสายป้อนเมน, Main CB และบัสบาร์ตู้ MCP ตามมาตรฐาน วสท. 2564 บทที่ 6 (มอเตอร์หลายตัว)"
        action={
          <div className="flex items-center gap-2">
            <StatusBadge status={activeMcpSol.status} />
            {project.mcps.length > 1 && (
              <button
                type="button"
                onClick={deleteActiveMcp}
                className="inline-flex items-center gap-1 rounded border border-rose-200 px-2 py-1 text-xs text-rose-600 hover:bg-rose-50"
              >
                <Trash2 className="h-3.5 w-3.5" /> ลบตู้
              </button>
            )}
          </div>
        }
      >
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6">
          <label className="block">
            <span className="text-xs font-medium text-slate-600">Tag ตู้ MCP</span>
            <input
              type="text"
              value={activeMcp.tag}
              onChange={(e) => updateActiveMcp((m) => ({ ...m, tag: e.target.value }))}
              className="mt-1 w-full rounded border border-slate-300 px-2 py-1.5 text-xs font-semibold"
            />
          </label>
          <label className="block sm:col-span-2">
            <span className="text-xs font-medium text-slate-600">ชื่อตู้ควบคุม</span>
            <input
              type="text"
              value={activeMcp.name}
              onChange={(e) => updateActiveMcp((m) => ({ ...m, name: e.target.value }))}
              className="mt-1 w-full rounded border border-slate-300 px-2 py-1.5 text-xs"
            />
          </label>
          <label className="block">
            <span className="text-xs font-medium text-slate-600">โหลดช่วยในตู้ Aux (kVA)</span>
            <input
              type="number"
              min={0}
              step={0.5}
              value={activeMcp.auxLoadKva}
              onChange={(e) =>
                updateActiveMcp((m) => ({ ...m, auxLoadKva: Number(e.target.value) || 0 }))
              }
              className="mt-1 w-full rounded border border-slate-300 px-2 py-1.5 text-xs tabular-nums"
            />
          </label>
          <label className="block">
            <span className="text-xs font-medium text-slate-600">ระยะสาย MDB→MCP (m)</span>
            <input
              type="number"
              min={1}
              value={activeMcp.feederLengthM}
              onChange={(e) =>
                updateActiveMcp((m) => ({ ...m, feederLengthM: Number(e.target.value) || 1 }))
              }
              className="mt-1 w-full rounded border border-slate-300 px-2 py-1.5 text-xs tabular-nums"
            />
          </label>
          <label className="flex items-end pb-1.5">
            <span className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={activeMcp.allRunningOverride}
                onChange={(e) =>
                  updateActiveMcp((m) => ({ ...m, allRunningOverride: e.target.checked }))
                }
                className="rounded border-slate-300"
              />
              คิดทุกตัวเดินพร้อมกัน (ไม่หัก Standby)
            </span>
          </label>
        </div>

        {/* Feeder Cable Config & Auto/Manual Overrides */}
        <div className="mt-4 grid grid-cols-2 gap-3 border-t border-slate-100 pt-4 sm:grid-cols-4 lg:grid-cols-8">
          <label className="block">
            <span className="text-xs font-medium text-slate-600">ชนิดสายป้อน</span>
            <select
              value={activeMcp.feederCableType}
              onChange={(e) =>
                updateActiveMcp((m) => ({ ...m, feederCableType: e.target.value as CableType }))
              }
              className="mt-1 w-full rounded border border-slate-300 bg-white px-2 py-1 text-xs"
            >
              {(Object.keys(CABLE_TYPE_LABELS) as CableType[]).map((k) => (
                <option key={k} value={k}>{CABLE_TYPE_LABELS[k]}</option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="text-xs font-medium text-slate-600">แกนสาย</span>
            <select
              value={activeMcp.feederCoreConfig}
              onChange={(e) =>
                updateActiveMcp((m) => ({ ...m, feederCoreConfig: e.target.value as CoreConfig }))
              }
              className="mt-1 w-full rounded border border-slate-300 bg-white px-2 py-1 text-xs"
            >
              <option value="1C">1C (4 เส้น+G)</option>
              <option value="3C">3C (+G)</option>
              <option value="4C">4C (+G)</option>
            </select>
          </label>
          <label className="block">
            <span className="text-xs font-medium text-slate-600">กลุ่มการติดตั้ง วสท.</span>
            <select
              value={activeMcp.feederGroup}
              onChange={(e) =>
                updateActiveMcp((m) => ({ ...m, feederGroup: e.target.value as InstallationGroup }))
              }
              className="mt-1 w-full rounded border border-slate-300 bg-white px-2 py-1 text-xs"
            >
              {(Object.keys(INSTALLATION_GROUP_LABELS) as InstallationGroup[]).map((g) => (
                <option key={g} value={g}>{g.replace('_', ' ')}</option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="text-xs font-medium text-slate-600">ท่อ / รางสายป้อน</span>
            <select
              value={activeMcp.feederRacewayType}
              onChange={(e) =>
                updateActiveMcp((m) => ({
                  ...m,
                  feederRacewayType: e.target.value as RacewayType,
                  feederRacewayOverride: autoField(),
                }))
              }
              className="mt-1 w-full rounded border border-slate-300 bg-white px-2 py-1 text-xs"
            >
              <option value="CABLE_TRAY">Cable Tray</option>
              <option value="PVC">ท่อ PVC</option>
              <option value="EMT">ท่อ EMT</option>
              <option value="IMC">ท่อ IMC</option>
              <option value="RSC">ท่อ RSC</option>
              <option value="WIREWAY">Wireway</option>
            </select>
          </label>

          <OverrideControl
            label="Main CB MCP"
            field={activeMcp.mainBreakerOverride}
            autoValue={activeMcpSol.autoMainBreakerAT}
            options={breakerOptions}
            onChange={(next) => updateActiveMcp((m) => ({ ...m, mainBreakerOverride: next }))}
          />
          <OverrideControl
            label="บัสบาร์ทองแดง"
            field={activeMcp.busbarOverride}
            autoValue={activeMcpSol.busbar.autoSpec}
            options={busbarOptions}
            onChange={(next) => updateActiveMcp((m) => ({ ...m, busbarOverride: next }))}
          />
          <OverrideControl
            label="ขนาดสายป้อน"
            field={activeMcp.feederCableOverride}
            autoValue={activeMcpSol.feederCable.autoSizeMm2}
            options={wireSizeOptions}
            onChange={(next) => updateActiveMcp((m) => ({ ...m, feederCableOverride: next }))}
          />
          <OverrideControl
            label="เส้นขนานสายป้อน"
            field={activeMcp.feederParallelOverride}
            autoValue={activeMcpSol.feederCable.autoParallelRuns}
            options={parallelOptions}
            onChange={(next) => updateActiveMcp((m) => ({ ...m, feederParallelOverride: next }))}
          />
          <OverrideControl
            label="ขนาดท่อ/รางป้อน"
            field={activeMcp.feederRacewayOverride}
            autoValue={activeMcpSol.feederRaceway.autoSize}
            options={getRacewayOptions(activeMcp.feederRacewayType)}
            onChange={(next) => updateActiveMcp((m) => ({ ...m, feederRacewayOverride: next }))}
          />
        </div>

        <IssueBanner
          issues={activeMcpSol.issues.filter(
            (i) => !activeMcpSol.pumps.some((p) => p.issues.some((pi) => pi.id === i.id))
          )}
        />

        {/* Live MCP Engineering Summary Strip */}
        <div className="mt-4 grid grid-cols-2 gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs sm:grid-cols-3 lg:grid-cols-6 tabular-nums">
          <div>
            <div className="text-slate-500">โหลดทำงาน (Duty)</div>
            <div className="font-bold text-slate-900">
              {activeMcpSol.runningKw.toFixed(1)} kW / {activeMcpSol.runningKva.toFixed(1)} kVA
            </div>
            <div className="text-[11px] text-slate-500">
              I_run = {activeMcpSol.runningCurrentA.toFixed(1)} A (PF {activeMcpSol.runningPf.toFixed(2)})
            </div>
          </div>
          <div>
            <div className="text-slate-500">กระแสออกแบบ วสท. บทที่ 6</div>
            <div className="font-bold text-sky-900">{activeMcpSol.eitDesignAmpacityA.toFixed(1)} A</div>
            <div className="text-[11px] text-slate-500">
              Max CB ≤ {activeMcpSol.eitMaxMainBreakerA.toFixed(0)} A
            </div>
          </div>
          <div>
            <div className="text-slate-500">Main CB ตู้ {activeMcp.tag}</div>
            <div className="font-bold text-slate-900">
              MCCB {activeMcpSol.mainBreakerAT} AT / {activeMcpSol.recommendedIcKa} kA
            </div>
            <div className="text-[11px] text-slate-500">
              Isc ที่บัส = {solution.shortCircuit.mcpBuses[activeMcp.id]?.iscTotalKa ?? 0} kA
            </div>
          </div>
          <div>
            <div className="text-slate-500">บัสบาร์ทองแดง MCP</div>
            <div className="font-bold text-amber-900">{activeMcpSol.busbar.spec}</div>
            <div className="text-[11px] text-slate-500">
              พิกัด {activeMcpSol.busbar.ampacityA} A
            </div>
          </div>
          <div className="col-span-2">
            <div className="text-slate-500">สายป้อน (MDB → {activeMcp.tag}) & รางสาย</div>
            <div className="font-bold text-slate-900">{activeMcpSol.feederCable.cableSpecText}</div>
            <div className="text-[11px] text-slate-600">
              {activeMcpSol.feederRaceway.displayText} • Iz={activeMcpSol.feederCable.effectiveAmpacityA}A • VD={activeMcpSol.feederCable.vdPercent}%
            </div>
          </div>
        </div>
      </Card>

      {/* Pumps List inside Active MCP */}
      <Card
        title={`รายการเครื่องสูบน้ำ / มอเตอร์ในตู้ ${activeMcp.tag} (${activeMcp.pumps.length} รายการ)`}
        subtitle="รองรับโหมดควบคุม DOL, Star-Delta (Y-Δ), Soft Starter และ VFD/VSD พร้อมตรวจสอบแรงดันตกขณะเดินและขณะสตาร์ท"
        action={
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => addPump(7.5, 'DOL')}
              className="rounded-md bg-slate-100 px-2.5 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-200"
            >
              + ปั๊ม DOL
            </button>
            <button
              type="button"
              onClick={() => addPump(30, 'STAR_DELTA')}
              className="rounded-md bg-sky-100 px-2.5 py-1.5 text-xs font-semibold text-sky-900 hover:bg-sky-200"
            >
              + ปั๊ม Star-Delta
            </button>
            <button
              type="button"
              onClick={() => addPump(22, 'SOFT_STARTER')}
              className="rounded-md bg-amber-100 px-2.5 py-1.5 text-xs font-semibold text-amber-900 hover:bg-amber-200"
            >
              + ปั๊ม Softstart
            </button>
            <button
              type="button"
              onClick={() => addPump(15, 'VFD_VSD')}
              className="rounded-md bg-emerald-100 px-2.5 py-1.5 text-xs font-semibold text-emerald-900 hover:bg-emerald-200"
            >
              + ปั๊ม VFD/VSD
            </button>
          </div>
        }
      >
        {activeMcp.pumps.length === 0 ? (
          <div className="rounded-lg border border-dashed border-slate-300 p-8 text-center text-xs text-slate-500">
            ยังไม่มีเครื่องสูบน้ำในตู้ {activeMcp.tag} — กดปุ่มด้านบนเพื่อเพิ่มเครื่องสูบน้ำได้เลยครับ
          </div>
        ) : (
          <div className="space-y-4">
            {activeMcp.pumps.map((pump, pIdx) => {
              const pSol = activeMcpSol.pumps[pIdx];
              if (!pSol) return null;
              return (
                <div
                  key={pump.id}
                  className="rounded-xl border border-slate-200 bg-slate-50/40 p-4 shadow-2xs"
                >
                  {/* Pump Top Row */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200">
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        type="text"
                        value={pump.tag}
                        onChange={(e) =>
                          updatePump(pump.id, (p) => ({ ...p, tag: e.target.value }))
                        }
                        className="w-28 rounded border border-slate-300 bg-white px-2 py-1 text-xs font-bold text-[#0F2744]"
                      />
                      <input
                        type="text"
                        value={pump.name}
                        onChange={(e) =>
                          updatePump(pump.id, (p) => ({ ...p, name: e.target.value }))
                        }
                        className="w-60 rounded border border-slate-300 bg-white px-2 py-1 text-xs font-medium"
                      />
                      <span className="rounded-full bg-[#0F2744] px-2.5 py-0.5 text-[11px] font-semibold text-white">
                        {pSol.starterBom.starterLabelTh}
                      </span>
                      <span className="rounded-full bg-slate-200 px-2 py-0.5 text-[11px] font-semibold text-slate-700 tabular-nums">
                        {pSol.dutyQty} Duty / {pSol.standbyQty} Standby
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <StatusBadge status={pSol.status} />
                      <button
                        type="button"
                        onClick={() => deletePump(pump.id)}
                        className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                        title="ลบเครื่องสูบน้ำนี้"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  {/* Pump Inputs Grid */}
                  <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-8">
                    <label className="block">
                      <span className="text-[11px] font-medium text-slate-600">พิกัดมอเตอร์ (kW)</span>
                      <select
                        value={pump.ratedKw}
                        onChange={(e) => {
                          const kw = Number(e.target.value);
                          const info = getMotorCatalogItem(kw);
                          updatePump(pump.id, (p) => ({
                            ...p,
                            ratedKw: kw,
                            efficiency: info.typicalEff,
                            powerFactor: info.typicalPf,
                          }));
                        }}
                        className="mt-1 w-full rounded border border-slate-300 bg-white px-2 py-1 text-xs font-semibold tabular-nums"
                      >
                        {MOTOR_KW_CATALOG.map((m) => (
                          <option key={m.kw} value={m.kw}>
                            {m.kw} kW ({m.hp} HP)
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="block">
                      <span className="text-[11px] font-medium text-slate-600">วิธีควบคุมสตาร์ท</span>
                      <select
                        value={pump.starterType}
                        onChange={(e) => {
                          const st = e.target.value as StarterType;
                          updatePump(pump.id, (p) => ({
                            ...p,
                            starterType: st,
                            coreConfig: st === 'STAR_DELTA' ? '1C' : p.coreConfig,
                          }));
                        }}
                        className="mt-1 w-full rounded border border-slate-300 bg-white px-2 py-1 text-xs font-semibold text-sky-900"
                      >
                        {(Object.keys(STARTER_LABELS_TH) as StarterType[]).map((st) => (
                          <option key={st} value={st}>{STARTER_LABELS_TH[st]}</option>
                        ))}
                      </select>
                    </label>

                    <label className="block">
                      <span className="text-[11px] font-medium text-slate-600">จำนวนรวม / Duty</span>
                      <div className="mt-1 flex items-center gap-1">
                        <input
                          type="number"
                          min={1}
                          max={20}
                          value={pump.totalQty}
                          onChange={(e) => {
                            const total = Math.max(1, Number(e.target.value) || 1);
                            updatePump(pump.id, (p) => ({
                              ...p,
                              totalQty: total,
                              dutyQty: Math.min(p.dutyQty, total),
                            }));
                          }}
                          className="w-1/2 rounded border border-slate-300 bg-white px-1.5 py-1 text-xs tabular-nums"
                          title="จำนวนปั๊มทั้งหมด"
                        />
                        <span className="text-slate-400">/</span>
                        <input
                          type="number"
                          min={0}
                          max={pump.totalQty}
                          value={pump.dutyQty}
                          onChange={(e) => {
                            const duty = Math.min(pump.totalQty, Math.max(0, Number(e.target.value) || 0));
                            updatePump(pump.id, (p) => ({ ...p, dutyQty: duty }));
                          }}
                          className="w-1/2 rounded border border-slate-300 bg-white px-1.5 py-1 text-xs font-semibold text-emerald-800 tabular-nums"
                          title="จำนวนที่เดินพร้อมกัน (Duty)"
                        />
                      </div>
                    </label>

                    <label className="block">
                      <span className="text-[11px] font-medium text-slate-600">Eff / PF มอเตอร์</span>
                      <div className="mt-1 flex items-center gap-1">
                        <input
                          type="number"
                          min={0.5}
                          max={0.98}
                          step={0.01}
                          value={pump.efficiency}
                          onChange={(e) =>
                            updatePump(pump.id, (p) => ({ ...p, efficiency: Number(e.target.value) || 0.9 }))
                          }
                          className="w-1/2 rounded border border-slate-300 bg-white px-1.5 py-1 text-xs tabular-nums"
                        />
                        <input
                          type="number"
                          min={0.5}
                          max={0.99}
                          step={0.01}
                          value={pump.powerFactor}
                          onChange={(e) =>
                            updatePump(pump.id, (p) => ({ ...p, powerFactor: Number(e.target.value) || 0.85 }))
                          }
                          className="w-1/2 rounded border border-slate-300 bg-white px-1.5 py-1 text-xs tabular-nums"
                        />
                      </div>
                    </label>

                    <label className="block">
                      <span className="text-[11px] font-medium text-slate-600">ที่มาค่า FLA</span>
                      <select
                        value={pump.flaSource}
                        onChange={(e) =>
                          updatePump(pump.id, (p) => ({ ...p, flaSource: e.target.value as FlaSource }))
                        }
                        className="mt-1 w-full rounded border border-slate-300 bg-white px-1.5 py-1 text-xs"
                      >
                        <option value="calculated">คำนวณ ({pSol.flaA}A)</option>
                        <option value="eit_table">วสท. 6-1 ({pSol.eitTableFlaA}A)</option>
                        <option value="manual">Nameplate เอง</option>
                      </select>
                      {pump.flaSource === 'manual' && (
                        <input
                          type="number"
                          min={0.5}
                          step={0.5}
                          value={pump.manualFlaA ?? pSol.flaA}
                          onChange={(e) =>
                            updatePump(pump.id, (p) => ({ ...p, manualFlaA: Number(e.target.value) || 0 }))
                          }
                          className="mt-1 w-full rounded border border-amber-400 bg-amber-50 px-1.5 py-0.5 text-xs tabular-nums"
                        />
                      )}
                    </label>

                    <label className="block">
                      <span className="text-[11px] font-medium text-slate-600">ระยะสาย (m)</span>
                      <input
                        type="number"
                        min={1}
                        value={pump.cableLengthM}
                        onChange={(e) =>
                          updatePump(pump.id, (p) => ({ ...p, cableLengthM: Number(e.target.value) || 1 }))
                        }
                        className="mt-1 w-full rounded border border-slate-300 bg-white px-2 py-1 text-xs tabular-nums"
                      />
                    </label>

                    <label className="block">
                      <span className="text-[11px] font-medium text-slate-600">ชนิดสาย & แกน</span>
                      <div className="mt-1 flex gap-1">
                        <select
                          value={pump.cableType}
                          onChange={(e) =>
                            updatePump(pump.id, (p) => ({ ...p, cableType: e.target.value as CableType }))
                          }
                          className="w-2/3 rounded border border-slate-300 bg-white px-1 py-1 text-xs"
                        >
                          <option value="CV_XLPE">CV (XLPE)</option>
                          <option value="NYY">NYY</option>
                          <option value="IEC01_THW">IEC 01</option>
                        </select>
                        <select
                          value={pump.coreConfig}
                          onChange={(e) =>
                            updatePump(pump.id, (p) => ({ ...p, coreConfig: e.target.value as CoreConfig }))
                          }
                          className="w-1/3 rounded border border-slate-300 bg-white px-1 py-1 text-xs"
                        >
                          <option value="1C">1C</option>
                          <option value="3C">3C</option>
                          <option value="4C">4C</option>
                        </select>
                      </div>
                    </label>

                    <label className="block">
                      <span className="text-[11px] font-medium text-slate-600">กลุ่ม วสท. / ท่อราง</span>
                      <div className="mt-1 flex gap-1">
                        <select
                          value={pump.group}
                          onChange={(e) =>
                            updatePump(pump.id, (p) => ({ ...p, group: e.target.value as InstallationGroup }))
                          }
                          className="w-1/2 rounded border border-slate-300 bg-white px-1 py-1 text-xs"
                        >
                          <option value="GROUP_2">กลุ่ม 2</option>
                          <option value="GROUP_5">กลุ่ม 5</option>
                          <option value="GROUP_6">กลุ่ม 6</option>
                          <option value="GROUP_7">กลุ่ม 7</option>
                        </select>
                        <select
                          value={pump.racewayType}
                          onChange={(e) =>
                            updatePump(pump.id, (p) => ({
                              ...p,
                              racewayType: e.target.value as RacewayType,
                              racewayOverride: autoField(),
                            }))
                          }
                          className="w-1/2 rounded border border-slate-300 bg-white px-1 py-1 text-xs"
                        >
                          <option value="PVC">PVC</option>
                          <option value="EMT">EMT</option>
                          <option value="IMC">IMC</option>
                          <option value="RSC">RSC</option>
                          <option value="CABLE_TRAY">Tray</option>
                          <option value="WIREWAY">Wireway</option>
                        </select>
                      </div>
                    </label>
                  </div>

                  {/* Auto / Manual Override Controls for this Pump */}
                  <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-5">
                    <OverrideControl
                      label="Breaker ปั๊ม (AT)"
                      field={pump.breakerOverride}
                      autoValue={pSol.autoBreakerAT}
                      options={breakerOptions}
                      onChange={(next) => updatePump(pump.id, (p) => ({ ...p, breakerOverride: next }))}
                    />
                    <OverrideControl
                      label="ขนาดสายสนาม (mm²)"
                      field={pump.cableSizeOverride}
                      autoValue={pSol.fieldCable.autoSizeMm2}
                      options={wireSizeOptions}
                      onChange={(next) => updatePump(pump.id, (p) => ({ ...p, cableSizeOverride: next }))}
                    />
                    <OverrideControl
                      label="จำนวนเส้นขนาน"
                      field={pump.parallelOverride}
                      autoValue={pSol.fieldCable.autoParallelRuns}
                      options={parallelOptions}
                      onChange={(next) => updatePump(pump.id, (p) => ({ ...p, parallelOverride: next }))}
                    />
                    <OverrideControl
                      label="สายดิน G (mm²)"
                      field={pump.groundOverride}
                      autoValue={pSol.fieldCable.autoGroundSizeMm2}
                      options={wireSizeOptions}
                      onChange={(next) => updatePump(pump.id, (p) => ({ ...p, groundOverride: next }))}
                    />
                    <OverrideControl
                      label="ขนาดท่อ / รางสาย"
                      field={pump.racewayOverride}
                      autoValue={pSol.fieldRaceway.autoSize}
                      options={getRacewayOptions(pump.racewayType)}
                      onChange={(next) => updatePump(pump.id, (p) => ({ ...p, racewayOverride: next }))}
                    />
                  </div>

                  {/* Live Pump Calculation Results & Starter BOM */}
                  <div className="mt-3 grid grid-cols-1 gap-3 rounded-lg border border-slate-200 bg-white p-3 text-xs lg:grid-cols-12 tabular-nums">
                    <div className="lg:col-span-5 space-y-1">
                      <div className="font-bold text-slate-800">ผลคำนวณสายไฟและแรงดันตก ({pSol.fieldCable.eitRef})</div>
                      <div>
                        <span className="text-slate-500">สายสนาม (ต่อ 1 ปั๊ม):</span>{' '}
                        <strong className="text-[#0F2744]">{pSol.fieldCable.cableSpecText}</strong>
                        {pSol.fieldCable.upsizedForVd && (
                          <span className="ml-1 rounded bg-sky-100 px-1 py-0.5 text-[10px] font-semibold text-sky-800">
                            ขยายสายคุม VD
                          </span>
                        )}
                      </div>
                      <div>
                        <span className="text-slate-500">ท่อ/รางสาย:</span>{' '}
                        <strong>{pSol.fieldRaceway.displayText}</strong> •{' '}
                        <span className="text-slate-500">
                          Iz = {pSol.fieldCable.effectiveAmpacityA} A (Ca={pSol.fieldCable.ca}, Cg={pSol.fieldCable.cg})
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-3 pt-0.5">
                        <span>
                          VD เดินปกติ:{' '}
                          <strong className={pSol.runningVdPercent > project.system.branchMaxVdPercent ? 'text-rose-600' : 'text-emerald-700'}>
                            {pSol.runningVdPercent.toFixed(2)}%
                          </strong>{' '}
                          (รวมเมน {pSol.cumulativeVdPercent.toFixed(2)}%)
                        </span>
                        <span>
                          VD ขณะสตาร์ท ({pSol.starterBom.kStart}×FLA):{' '}
                          <strong
                            className={
                              pSol.startingVdTotalPercent > 15
                                ? 'text-rose-600'
                                : pSol.startingVdTotalPercent > 10
                                  ? 'text-amber-700'
                                  : 'text-emerald-700'
                            }
                          >
                            {pSol.startingVdTotalPercent.toFixed(1)}%
                          </strong>{' '}
                          <span className="text-slate-400">
                            (สายปั๊ม {pSol.startingVdBranchPercent}% + ต้นทาง {pSol.startingVdUpstreamPercent}%)
                          </span>
                        </span>
                      </div>
                    </div>

                    <div className="lg:col-span-7 border-t pt-2 lg:border-t-0 lg:border-l lg:pl-3 lg:pt-0 border-slate-100 space-y-1">
                      <div className="flex items-center gap-1.5 font-bold text-slate-800">
                        <Wrench className="h-3.5 w-3.5 text-sky-600" />
                        รายการอุปกรณ์ควบคุมในตู้ {activeMcp.tag} (BOM ต่อ 1 ปั๊ม)
                      </div>
                      <div className="flex flex-wrap gap-x-4 gap-y-1">
                        <span>FLA: <strong>{pSol.flaA} A</strong> (I_in: {pSol.lineInputCurrentA} A)</span>
                        <span>MCCB: <strong>{pSol.breakerAT} AT / {activeMcpSol.recommendedIcKa} kA</strong></span>
                        <span>สายเดินในตู้ (CB→Starter): <strong>{pSol.starterBom.internalLineWireMm2} mm²</strong></span>
                      </div>
                      <div className="flex flex-wrap gap-x-4 gap-y-1 text-sky-900 font-medium">
                        {pSol.starterBom.contactorMainA && (
                          <span>KM: {pSol.starterBom.contactorMainA}A (AC-3)</span>
                        )}
                        {pSol.starterBom.contactorDeltaA && (
                          <span>KΔ: {pSol.starterBom.contactorDeltaA}A (AC-3)</span>
                        )}
                        {pSol.starterBom.contactorStarA && (
                          <span>KY: {pSol.starterBom.contactorStarA}A (AC-3)</span>
                        )}
                        {pSol.starterBom.softStarterRatingA && (
                          <span>Soft Starter: ≥ {pSol.starterBom.softStarterRatingA}A</span>
                        )}
                        {pSol.starterBom.bypassContactorA && (
                          <span>Bypass Contactor: {pSol.starterBom.bypassContactorA}A</span>
                        )}
                        {pSol.starterBom.vfdRatingKw && (
                          <span>VFD/VSD: {pSol.starterBom.vfdRatingKw} kW (I_out ≥ {pSol.starterBom.vfdOutputCurrentA}A)</span>
                        )}
                        {pSol.starterBom.overloadRangeText && (
                          <span className="text-slate-700">OLR: {pSol.starterBom.overloadRangeText}</span>
                        )}
                      </div>
                      {pSol.starterBom.notes.length > 0 && (
                        <div className="text-[11px] text-slate-500">
                          {pSol.starterBom.notes.join(' • ')}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Starter-specific Options Row */}
                  <div className="mt-2.5 flex flex-wrap items-center gap-4 text-[11px] text-slate-700">
                    {(pump.starterType === 'SOFT_STARTER' || pump.starterType === 'VFD_VSD') && (
                      <label className="inline-flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={Boolean(pump.heavyDutyStart)}
                          onChange={(e) =>
                            updatePump(pump.id, (p) => ({ ...p, heavyDutyStart: e.target.checked }))
                          }
                        />
                        Heavy Duty Start (เผื่อพิกัดอุปกรณ์)
                      </label>
                    )}
                    {pump.starterType === 'SOFT_STARTER' && (
                      <label className="inline-flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={Boolean(pump.includeBypassContactor)}
                          onChange={(e) =>
                            updatePump(pump.id, (p) => ({
                              ...p,
                              includeBypassContactor: e.target.checked,
                            }))
                          }
                        />
                        ติดตั้ง Bypass Contactor
                      </label>
                    )}
                    {pump.starterType === 'VFD_VSD' && (
                      <label className="inline-flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={pump.includeLineReactor ?? true}
                          onChange={(e) =>
                            updatePump(pump.id, (p) => ({
                              ...p,
                              includeLineReactor: e.target.checked,
                            }))
                          }
                        />
                        แนะนำ 3–5% AC Line Reactor
                      </label>
                    )}
                    <label className="inline-flex items-center gap-1.5">
                      <span>กลุ่มวงจร Cg:</span>
                      <input
                        type="number"
                        min={1}
                        max={12}
                        value={pump.groupingCount}
                        onChange={(e) =>
                          updatePump(pump.id, (p) => ({
                            ...p,
                            groupingCount: Math.max(1, Number(e.target.value) || 1),
                          }))
                        }
                        className="w-12 rounded border border-slate-300 bg-white px-1 py-0.5 text-xs tabular-nums"
                      />
                    </label>
                    <label className="inline-flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={pump.spacedOnTray}
                        onChange={(e) =>
                          updatePump(pump.id, (p) => ({ ...p, spacedOnTray: e.target.checked }))
                        }
                      />
                      วางเว้นระยะบนราง (Cg=1.0)
                    </label>
                  </div>

                  <IssueBanner issues={pSol.issues} />
                </div>
              );
            })}
          </div>
        )}
      </Card>
    </div>
  );
}
