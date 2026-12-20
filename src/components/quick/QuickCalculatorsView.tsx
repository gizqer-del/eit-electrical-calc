import { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { calculateCable } from '../../engine/cable';
import { calculateRaceway } from '../../engine/conduit';
import { calculatePumpMotor, estimateHydraulicPump, STARTER_LABELS_TH } from '../../engine/motor';
import { calculateSourceAndTransformer } from '../../engine/transformer';
import { calculateCapacitorBank } from '../../engine/capacitor';
import { calculateLightingRoom } from '../../engine/lighting';
import {
  CABLE_TYPE_LABELS,
  INSTALLATION_GROUP_LABELS,
  LIGHTING_PRESETS,
  MOTOR_KW_CATALOG,
  STANDARD_BREAKER_AT,
  STANDARD_WIRE_SIZES,
  getMotorCatalogItem,
} from '../../engine/eitTables';
import {
  autoField,
  type CableType,
  type CoreConfig,
  type InstallationGroup,
  type PhaseAssignment,
  type RacewayType,
  type StarterType,
  type SystemConfig,
  type WireSpecItem,
} from '../../types/project';
import type { NavTabId } from '../../state/ProjectContext';
import { Card } from '../common/Card';
import { StatusBadge } from '../common/StatusBadge';

const DEFAULT_SYS: SystemConfig = {
  voltageLL: 400,
  voltageLN: 230,
  frequencyHz: 50,
  ambientAirC: 40,
  ambientGroundC: 30,
  branchMaxVdPercent: 2.0,
  feederMaxVdPercent: 3.0,
  totalMaxVdPercent: 5.0,
};

export function QuickCalculatorsView({ mode }: { mode: NavTabId }) {
  // 1. Quick Cable State
  const [cPhase, setCPhase] = useState<PhaseAssignment>('3P');
  const [cLoadA, setCLoadA] = useState(85);
  const [cBreakerAT, setCBreakerAT] = useState(125);
  const [cLenM, setCLenM] = useState(45);
  const [cPf, setCPf] = useState(0.85);
  const [cType, setCType] = useState<CableType>('CV_XLPE');
  const [cCore, setCCore] = useState<CoreConfig>('4C');
  const [cGroup, setCGroup] = useState<InstallationGroup>('GROUP_7');
  const [cAmbient, setCAmbient] = useState(40);
  const [cCircuits, setCCircuits] = useState(1);
  const [cMaxVd, setCMaxVd] = useState(3.0);

  // 2. Quick Conduit / Raceway Mixed Wires State
  const [rType, setRType] = useState<RacewayType>('EMT');
  const [rSpaced, setRSpaced] = useState(false);
  const [rWires, setRWires] = useState<WireSpecItem[]>([
    { cableType: 'IEC01_THW', coreConfig: '1C', sizeMm2: 16, count: 6 },
    { cableType: 'IEC01_THW', coreConfig: '1C', sizeMm2: 10, count: 1 },
  ]);

  // 3. Quick Pump / Motor State
  const [pKw, setPKw] = useState(30);
  const [pStarter, setPStarter] = useState<StarterType>('STAR_DELTA');
  const [pLenM, setPLenM] = useState(40);
  const [pCable, setPCable] = useState<CableType>('CV_XLPE');
  const [pGroup, setPGroup] = useState<InstallationGroup>('GROUP_2');
  const [pRaceway, setPRaceway] = useState<RacewayType>('IMC');
  const [qFlow, setQFlow] = useState(120);
  const [qHead, setQHead] = useState(45);

  // 4. Quick Transformer & Cap Bank State
  const [tDemandKw, setTDemandKw] = useState(220);
  const [tActualPf, setTActualPf] = useState(0.80);
  const [tTargetPf, setTTargetPf] = useState(0.95);
  const [tHvKv, setTHvKv] = useState(22);
  const [tVfdKva, setTVfdKva] = useState(75);

  // 5. Quick Lighting State
  const [lPreset, setLPreset] = useState('PUMP_ROOM');
  const [lLen, setLLen] = useState(12);
  const [lWid, setLWid] = useState(8);
  const [lCeil, setLCeil] = useState(4.5);
  const [lTargetLux, setLTargetLux] = useState(200);
  const [lLumens, setLLumens] = useState(6500);
  const [lWatts, setLWatts] = useState(50);
  const [lMf, setLMf] = useState(0.70);

  if (mode === 'quick_cable') {
    const res = calculateCable({
      scope: 'Quick Cable',
      designCurrentA: cLoadA * 1.25,
      loadCurrentA: cLoadA,
      breakerAT: cBreakerAT,
      isMotorBranch: false,
      phase: cPhase,
      voltageLL: 400,
      voltageLN: 230,
      powerFactor: cPf,
      lengthM: cLenM,
      cableType: cType,
      coreConfig: cCore,
      group: cGroup,
      ambientC: cAmbient,
      groupingCount: cCircuits,
      maxVdPercent: cMaxVd,
    });

    return (
      <Card
        title="คำนวณด่วน: ขนาดสายไฟฟ้า แรงดันตก และสายดิน (วสท. 2564)"
        subtitle="รองรับ 1 เฟส / 3 เฟส, สาย IEC 01 / NYY / CV (XLPE), กลุ่มการติดตั้ง 2/5/6/7, Ca, Cg และสายดิน ตาราง 4-2"
        action={<StatusBadge status={res.status} />}
      >
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6 tabular-nums">
          <label className="block">
            <span className="text-xs text-slate-600">ระบบไฟฟ้า</span>
            <select value={cPhase} onChange={(e) => setCPhase(e.target.value as PhaseAssignment)} className="mt-1 w-full rounded border border-slate-300 bg-white px-2 py-1.5 text-xs">
              <option value="3P">3 เฟส 400V</option>
              <option value="L1">1 เฟส 230V</option>
            </select>
          </label>
          <label className="block">
            <span className="text-xs text-slate-600">กระแสโหลด (A)</span>
            <input type="number" min={1} value={cLoadA} onChange={(e) => setCLoadA(Number(e.target.value) || 1)} className="mt-1 w-full rounded border border-slate-300 px-2 py-1.5 text-xs font-bold" />
          </label>
          <label className="block">
            <span className="text-xs text-slate-600">Breaker (AT)</span>
            <select value={cBreakerAT} onChange={(e) => setCBreakerAT(Number(e.target.value))} className="mt-1 w-full rounded border border-slate-300 bg-white px-2 py-1.5 text-xs">
              {STANDARD_BREAKER_AT.map((at) => <option key={at} value={at}>{at} AT</option>)}
            </select>
          </label>
          <label className="block">
            <span className="text-xs text-slate-600">ระยะสาย (m)</span>
            <input type="number" min={1} value={cLenM} onChange={(e) => setCLenM(Number(e.target.value) || 1)} className="mt-1 w-full rounded border border-slate-300 px-2 py-1.5 text-xs" />
          </label>
          <label className="block">
            <span className="text-xs text-slate-600">Power Factor</span>
            <input type="number" min={0.5} max={1} step={0.05} value={cPf} onChange={(e) => setCPf(Number(e.target.value) || 0.85)} className="mt-1 w-full rounded border border-slate-300 px-2 py-1.5 text-xs" />
          </label>
          <label className="block">
            <span className="text-xs text-slate-600">เกณฑ์ VD สูงสุด (%)</span>
            <input type="number" min={0.5} max={5} step={0.5} value={cMaxVd} onChange={(e) => setCMaxVd(Number(e.target.value) || 3)} className="mt-1 w-full rounded border border-slate-300 px-2 py-1.5 text-xs" />
          </label>
          <label className="block sm:col-span-2">
            <span className="text-xs text-slate-600">ชนิดสายไฟฟ้า</span>
            <select value={cType} onChange={(e) => setCType(e.target.value as CableType)} className="mt-1 w-full rounded border border-slate-300 bg-white px-2 py-1.5 text-xs">
              {(Object.keys(CABLE_TYPE_LABELS) as CableType[]).map((k) => <option key={k} value={k}>{CABLE_TYPE_LABELS[k]}</option>)}
            </select>
          </label>
          <label className="block">
            <span className="text-xs text-slate-600">แกนสาย</span>
            <select value={cCore} onChange={(e) => setCCore(e.target.value as CoreConfig)} className="mt-1 w-full rounded border border-slate-300 bg-white px-2 py-1.5 text-xs">
              <option value="1C">1C</option>
              <option value="3C">3C</option>
              <option value="4C">4C</option>
            </select>
          </label>
          <label className="block sm:col-span-2">
            <span className="text-xs text-slate-600">กลุ่มการติดตั้ง วสท. 2564</span>
            <select value={cGroup} onChange={(e) => setCGroup(e.target.value as InstallationGroup)} className="mt-1 w-full rounded border border-slate-300 bg-white px-2 py-1.5 text-xs">
              {(Object.keys(INSTALLATION_GROUP_LABELS) as InstallationGroup[]).map((g) => <option key={g} value={g}>{INSTALLATION_GROUP_LABELS[g]}</option>)}
            </select>
          </label>
          <label className="block">
            <span className="text-xs text-slate-600">อุณหภูมิ (°C) / วงจร</span>
            <div className="mt-1 flex gap-1">
              <input type="number" min={15} max={60} value={cAmbient} onChange={(e) => setCAmbient(Number(e.target.value) || 40)} className="w-1/2 rounded border border-slate-300 px-1.5 py-1.5 text-xs" />
              <input type="number" min={1} max={12} value={cCircuits} onChange={(e) => setCCircuits(Number(e.target.value) || 1)} className="w-1/2 rounded border border-slate-300 px-1.5 py-1.5 text-xs" />
            </div>
          </label>
        </div>

        <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50 p-4 tabular-nums">
          <div className="text-xs font-semibold text-slate-500">ขนาดสายไฟที่แนะนำ ({res.eitRef})</div>
          <div className="mt-1 text-xl font-bold text-[#0F2744]">{res.cableSpecText}</div>
          <div className="mt-3 grid grid-cols-2 gap-3 text-xs sm:grid-cols-5">
            <div>พิกัดสายฐาน (Iz): <strong>{res.baseAmpacityA} A</strong></div>
            <div>Ca / Cg: <strong>{res.ca} / {res.cg}</strong></div>
            <div>พิกัดสุทธิ (Iz_eff): <strong>{res.effectiveAmpacityA} A</strong></div>
            <div>แรงดันตก: <strong>{res.vdVolts} V ({res.vdPercent}%)</strong></div>
            <div>สายดิน (ตาราง 4-2): <strong>{res.groundSizeMm2} mm²</strong></div>
          </div>
          {res.issues.length > 0 && (
            <ul className="mt-3 space-y-1 text-xs text-rose-700 font-medium">
              {res.issues.map((i) => <li key={i.id}>• {i.message} ({i.eitRef})</li>)}
            </ul>
          )}
        </div>
      </Card>
    );
  }

  if (mode === 'quick_conduit') {
    const res = calculateRaceway({
      scope: 'Quick Raceway',
      racewayType: rType,
      wires: rWires,
      spaced: rSpaced,
      sparePercent: 25,
    });

    return (
      <Card
        title="คำนวณด่วน: ท่อร้อยสาย (PVC/EMT/IMC/RSC), Wireway และ Cable Tray (รองรับสายคละขนาด)"
        subtitle="ตรวจสอบอัตราการบรรจุสายตาม วสท. 2564 (ท่อ: 1 เส้น ≤ 53%, 2 เส้น ≤ 31%, ≥ 3 เส้น ≤ 40% | Wireway ≤ 20%)"
        action={<StatusBadge status={res.status} />}
      >
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <label className="flex items-center gap-2 text-xs font-semibold">
            ชนิดท่อ / รางสาย:
            <select value={rType} onChange={(e) => setRType(e.target.value as RacewayType)} className="rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs">
              <option value="PVC">ท่อ PVC (มอก.)</option>
              <option value="EMT">ท่อ EMT</option>
              <option value="IMC">ท่อ IMC</option>
              <option value="RSC">ท่อ RSC</option>
              <option value="WIREWAY">รางเดินสาย Wireway (≤ 20%)</option>
              <option value="CABLE_TRAY">รางเคเบิล Cable Tray / Ladder</option>
            </select>
          </label>
          {rType === 'CABLE_TRAY' && (
            <label className="inline-flex items-center gap-1.5 text-xs">
              <input type="checkbox" checked={rSpaced} onChange={(e) => setRSpaced(e.target.checked)} />
              วางเว้นระยะ 1×OD (Spaced)
            </label>
          )}
          <button
            type="button"
            onClick={() =>
              setRWires((w) => [...w, { cableType: 'IEC01_THW', coreConfig: '1C', sizeMm2: 10, count: 3 }])
            }
            className="ml-auto inline-flex items-center gap-1 rounded-md bg-[#0F2744] px-3 py-1.5 text-xs font-semibold text-white"
          >
            <Plus className="h-3.5 w-3.5" /> เพิ่มกลุ่มสายคละขนาด
          </button>
        </div>

        <div className="space-y-2">
          {rWires.map((w, idx) => (
            <div key={idx} className="grid grid-cols-5 gap-2 rounded-lg border border-slate-200 bg-slate-50 p-2 text-xs">
              <select
                value={w.cableType}
                onChange={(e) =>
                  setRWires((prev) =>
                    prev.map((item, i) => (i === idx ? { ...item, cableType: e.target.value as CableType } : item))
                  )
                }
                className="rounded border border-slate-300 bg-white px-2 py-1"
              >
                <option value="IEC01_THW">IEC 01 (THW)</option>
                <option value="NYY">NYY</option>
                <option value="CV_XLPE">CV (XLPE)</option>
              </select>
              <select
                value={w.coreConfig}
                onChange={(e) =>
                  setRWires((prev) =>
                    prev.map((item, i) => (i === idx ? { ...item, coreConfig: e.target.value as CoreConfig } : item))
                  )
                }
                className="rounded border border-slate-300 bg-white px-2 py-1"
              >
                <option value="1C">1C</option>
                <option value="3C">3C</option>
                <option value="4C">4C</option>
              </select>
              <select
                value={w.sizeMm2}
                onChange={(e) =>
                  setRWires((prev) =>
                    prev.map((item, i) => (i === idx ? { ...item, sizeMm2: Number(e.target.value) } : item))
                  )
                }
                className="rounded border border-slate-300 bg-white px-2 py-1 tabular-nums"
              >
                {STANDARD_WIRE_SIZES.map((s) => <option key={s} value={s}>{s} mm²</option>)}
              </select>
              <input
                type="number"
                min={1}
                value={w.count}
                onChange={(e) =>
                  setRWires((prev) =>
                    prev.map((item, i) => (i === idx ? { ...item, count: Number(e.target.value) || 1 } : item))
                  )
                }
                className="rounded border border-slate-300 bg-white px-2 py-1 tabular-nums"
                placeholder="จำนวนเส้น"
              />
              <button
                type="button"
                disabled={rWires.length <= 1}
                onClick={() => setRWires((prev) => prev.filter((_, i) => i !== idx))}
                className="inline-flex items-center justify-center rounded border border-rose-200 text-rose-600 hover:bg-rose-50 disabled:opacity-40"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>

        <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50 p-4 tabular-nums">
          <div className="text-xs font-semibold text-slate-500">ขนาดท่อ / รางสายที่แนะนำ ({res.eitRef})</div>
          <div className="mt-1 text-xl font-bold text-[#0F2744]">{res.displayText}</div>
          <div className="mt-2 flex flex-wrap gap-5 text-xs">
            <span>จำนวนสายรวม: <strong>{res.totalWireCount} เส้น</strong></span>
            <span>พื้นที่หน้าตัดสายรวม: <strong>{res.totalWireAreaMm2} mm²</strong></span>
            <span>พื้นที่ภายในท่อ/ราง: <strong>{res.internalAreaMm2} mm²</strong></span>
            <span>อัตราการบรรจุ (Fill): <strong>{res.fillPercent}% (เกณฑ์ ≤ {res.maxAllowedFillPercent}%)</strong></span>
          </div>
        </div>
      </Card>
    );
  }

  if (mode === 'quick_pump') {
    const motorInfo = getMotorCatalogItem(pKw);
    const hyd = estimateHydraulicPump({
      flowValue: qFlow,
      flowUnit: 'm3h',
      headM: qHead,
      fluidSg: 1.0,
      pumpEfficiency: 0.70,
      safetyMarginPercent: 15,
    });
    const res = calculatePumpMotor(
      {
        id: 'qp',
        tag: 'P-QUICK',
        name: `ปั๊ม ${pKw} kW`,
        ratedKw: pKw,
        efficiency: motorInfo.typicalEff,
        powerFactor: motorInfo.typicalPf,
        flaSource: 'calculated',
        totalQty: 1,
        dutyQty: 1,
        starterType: pStarter,
        includeBypassContactor: pStarter === 'SOFT_STARTER',
        includeLineReactor: pStarter === 'VFD_VSD',
        cableLengthM: pLenM,
        cableType: pCable,
        coreConfig: pStarter === 'STAR_DELTA' ? '1C' : '3C',
        group: pGroup,
        groupingCount: 1,
        spacedOnTray: false,
        racewayType: pRaceway,
        breakerOverride: autoField(),
        cableSizeOverride: autoField(),
        parallelOverride: autoField(),
        groundOverride: autoField(),
        racewayOverride: autoField(),
      },
      DEFAULT_SYS
    );

    return (
      <div className="space-y-4">
        <Card title="คำนวณด่วน: มอเตอร์เครื่องสูบน้ำ 3 เฟส 400V & ชุดสตาร์ท (DOL / Star-Delta / Softstart / VFD)" action={<StatusBadge status={res.status} />}>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-6 tabular-nums">
            <label className="block">
              <span className="text-xs text-slate-600">พิกัดมอเตอร์ (kW)</span>
              <select value={pKw} onChange={(e) => setPKw(Number(e.target.value))} className="mt-1 w-full rounded border border-slate-300 bg-white px-2 py-1.5 text-xs font-bold">
                {MOTOR_KW_CATALOG.map((m) => <option key={m.kw} value={m.kw}>{m.kw} kW ({m.hp} HP)</option>)}
              </select>
            </label>
            <label className="block sm:col-span-2">
              <span className="text-xs text-slate-600">วิธีควบคุมสตาร์ท</span>
              <select value={pStarter} onChange={(e) => setPStarter(e.target.value as StarterType)} className="mt-1 w-full rounded border border-slate-300 bg-white px-2 py-1.5 text-xs font-semibold">
                {(Object.keys(STARTER_LABELS_TH) as StarterType[]).map((s) => <option key={s} value={s}>{STARTER_LABELS_TH[s]}</option>)}
              </select>
            </label>
            <label className="block">
              <span className="text-xs text-slate-600">ระยะสาย (m)</span>
              <input type="number" min={1} value={pLenM} onChange={(e) => setPLenM(Number(e.target.value) || 1)} className="mt-1 w-full rounded border border-slate-300 px-2 py-1.5 text-xs" />
            </label>
            <label className="block">
              <span className="text-xs text-slate-600">ชนิดสาย / กลุ่ม</span>
              <div className="mt-1 flex gap-1">
                <select value={pCable} onChange={(e) => setPCable(e.target.value as CableType)} className="w-1/2 rounded border border-slate-300 bg-white px-1 py-1.5 text-xs">
                  <option value="CV_XLPE">CV</option>
                  <option value="NYY">NYY</option>
                  <option value="IEC01_THW">IEC01</option>
                </select>
                <select value={pGroup} onChange={(e) => setPGroup(e.target.value as InstallationGroup)} className="w-1/2 rounded border border-slate-300 bg-white px-1 py-1.5 text-xs">
                  <option value="GROUP_2">G2</option>
                  <option value="GROUP_5">G5</option>
                  <option value="GROUP_6">G6</option>
                  <option value="GROUP_7">G7</option>
                </select>
              </div>
            </label>
            <label className="block">
              <span className="text-xs text-slate-600">ท่อ / ราง</span>
              <select value={pRaceway} onChange={(e) => setPRaceway(e.target.value as RacewayType)} className="mt-1 w-full rounded border border-slate-300 bg-white px-2 py-1.5 text-xs">
                <option value="IMC">IMC</option>
                <option value="EMT">EMT</option>
                <option value="PVC">PVC</option>
                <option value="CABLE_TRAY">Cable Tray</option>
              </select>
            </label>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs sm:grid-cols-2 tabular-nums">
            <div className="space-y-1">
              <div>FLA: <strong className="text-base text-[#0F2744]">{res.flaA} A</strong> (ตาราง วสท. 6-1: {res.eitTableFlaA} A)</div>
              <div>Breaker: <strong>MCCB {res.breakerAT} AT</strong> (Max วสท. 250% ≤ {res.eitMaxBreakerA} A)</div>
              <div>สายไฟสนาม: <strong className="text-[#0F2744]">{res.fieldCable.cableSpecText}</strong></div>
              <div>ท่อ/รางสาย: <strong>{res.fieldRaceway.displayText}</strong></div>
              <div>VD เดินปกติ: <strong>{res.runningVdPercent}%</strong> • VD สตาร์ท (เฉพาะสายปั๊ม): <strong>{res.startingVdBranchPercent}%</strong></div>
            </div>
            <div className="space-y-1 border-t pt-2 sm:border-t-0 sm:border-l sm:pl-4 sm:pt-0 border-slate-200">
              <div className="font-bold text-slate-800">อุปกรณ์ควบคุมในตู้ MCP</div>
              <div>สายเดินในตู้ (CB→Starter): <strong>{res.starterBom.internalLineWireMm2} mm²</strong></div>
              {res.starterBom.contactorMainA && <div>KM: <strong>{res.starterBom.contactorMainA} A (AC-3)</strong></div>}
              {res.starterBom.contactorDeltaA && <div>KΔ: <strong>{res.starterBom.contactorDeltaA} A (AC-3)</strong></div>}
              {res.starterBom.contactorStarA && <div>KY: <strong>{res.starterBom.contactorStarA} A (AC-3)</strong></div>}
              {res.starterBom.softStarterRatingA && <div>Soft Starter: <strong>≥ {res.starterBom.softStarterRatingA} A</strong></div>}
              {res.starterBom.vfdRatingKw && <div>VFD/VSD: <strong>{res.starterBom.vfdRatingKw} kW (I_out ≥ {res.starterBom.vfdOutputCurrentA} A)</strong></div>}
              <div>OLR: <strong>{res.starterBom.overloadRangeText}</strong></div>
            </div>
          </div>
        </Card>

        <Card title="ตัวช่วยประเมินกำลังมอเตอร์ปั๊มจาก Flow (Q) & Head (H)">
          <div className="flex flex-wrap items-end gap-3 text-xs tabular-nums">
            <label>
              <span className="text-slate-600">Flow Q (m³/hr)</span>
              <input type="number" value={qFlow} onChange={(e) => setQFlow(Number(e.target.value) || 0)} className="mt-1 block w-28 rounded border border-slate-300 px-2 py-1.5" />
            </label>
            <label>
              <span className="text-slate-600">Total Head (m)</span>
              <input type="number" value={qHead} onChange={(e) => setQHead(Number(e.target.value) || 0)} className="mt-1 block w-28 rounded border border-slate-300 px-2 py-1.5" />
            </label>
            <div className="rounded-lg bg-indigo-50 px-3 py-2 text-indigo-950">
              P_hyd = <strong>{hyd.hydraulicKw} kW</strong> • P_shaft (η=70%) = <strong>{hyd.shaftKw} kW</strong> • แนะนำมอเตอร์ <strong>{hyd.recommendedStandardKw} kW</strong>
            </div>
            <button
              type="button"
              onClick={() => setPKw(hyd.recommendedStandardKw)}
              className="rounded-md bg-indigo-600 px-3 py-2 font-semibold text-white hover:bg-indigo-500"
            >
              ใช้ขนาด {hyd.recommendedStandardKw} kW
            </button>
          </div>
        </Card>
      </div>
    );
  }

  if (mode === 'quick_tx') {
    const demandKva = tActualPf > 0 ? tDemandKw / tActualPf : tDemandKw;
    const tx = calculateSourceAndTransformer({
      source: {
        type: 'TRANSFORMER',
        utilityHvKv: tHvKv,
        utilityMvaSc: 500,
        infiniteBus: false,
        maxLoadingPercent: 80,
        txImpedancePercent: autoField(),
        txKvaOverride: autoField(),
        directLvIscKa: 25,
        directLvSourceName: '',
        includeMotorContribution: false,
      },
      sys: DEFAULT_SYS,
      demandKvaBeforeCap: demandKva,
    });
    const cap = calculateCapacitorBank({
      config: {
        enabled: true,
        targetPf: tTargetPf,
        kvarOverride: autoField(),
        stepSizeKvar: 25,
        cableLengthM: 5,
        cableType: 'CV_XLPE',
        group: 'GROUP_7',
        vfdHarmonicThresholdPercent: 15,
      },
      sys: DEFAULT_SYS,
      demandKw: tDemandKw,
      actualPf: tActualPf,
      vfdDutyKva: tVfdKva,
      referenceCapacityKva: tx.selectedKva,
    });

    return (
      <Card title="คำนวณด่วน: หม้อแปลงไฟฟ้า 3 เฟส & Capacitor Bank">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-5 tabular-nums">
          <label className="block">
            <span className="text-xs text-slate-600">Demand Load (kW)</span>
            <input type="number" min={1} value={tDemandKw} onChange={(e) => setTDemandKw(Number(e.target.value) || 1)} className="mt-1 w-full rounded border border-slate-300 px-2 py-1.5 text-xs font-bold" />
          </label>
          <label className="block">
            <span className="text-xs text-slate-600">PF เดิม (cos φ1)</span>
            <input type="number" min={0.5} max={0.99} step={0.02} value={tActualPf} onChange={(e) => setTActualPf(Number(e.target.value) || 0.8)} className="mt-1 w-full rounded border border-slate-300 px-2 py-1.5 text-xs" />
          </label>
          <label className="block">
            <span className="text-xs text-slate-600">PF เป้าหมาย (cos φ2)</span>
            <input type="number" min={0.85} max={0.99} step={0.01} value={tTargetPf} onChange={(e) => setTTargetPf(Number(e.target.value) || 0.95)} className="mt-1 w-full rounded border border-slate-300 px-2 py-1.5 text-xs" />
          </label>
          <label className="block">
            <span className="text-xs text-slate-600">แรงดัน HV (kV)</span>
            <select value={tHvKv} onChange={(e) => setTHvKv(Number(e.target.value))} className="mt-1 w-full rounded border border-slate-300 bg-white px-2 py-1.5 text-xs">
              <option value={22}>22 kV (PEA)</option>
              <option value={24}>24 kV (MEA)</option>
            </select>
          </label>
          <label className="block">
            <span className="text-xs text-slate-600">โหลด VFD รวม (kVA)</span>
            <input type="number" min={0} value={tVfdKva} onChange={(e) => setTVfdKva(Number(e.target.value) || 0)} className="mt-1 w-full rounded border border-slate-300 px-2 py-1.5 text-xs" />
          </label>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 tabular-nums text-xs">
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-1">
            <div className="font-bold text-[#0F2744] text-sm">หม้อแปลงแนะนำ: {tx.selectedKva} kVA ({tx.loadingBeforeCapPercent}% Load)</div>
            <div>Demand ก่อน Cap Bank: <strong>{demandKva.toFixed(1)} kVA</strong></div>
            <div>HV Rated ({tHvKv} kV): <strong>{tx.hvRatedCurrentA} A</strong> — {tx.hvFuseLinkText}</div>
            <div>LV Rated (400 V): <strong>{tx.lvRatedCurrentA} A</strong> • %Z = {tx.impedancePercent}%</div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-1">
            <div className="font-bold text-[#0F2744] text-sm">Capacitor Bank: {cap.selectedKvar} kVAR ({cap.stepsLabel})</div>
            <div>kVAR คำนวณ: <strong>{cap.requiredKvar} kVAR</strong> • CB: <strong>{cap.breakerAT} AT</strong></div>
            <div>สายป้อน Cap Bank: <strong>{cap.selectedKvar > 0 ? cap.cable.cableSpecText : '-'}</strong></div>
            <div className={cap.detunedReactorRecommended ? 'font-bold text-amber-800' : 'text-emerald-700'}>
              {cap.detunedReactorNote}
            </div>
          </div>
        </div>
      </Card>
    );
  }

  // quick_lighting
  const lRes = calculateLightingRoom({
    id: 'ql',
    name: 'Quick Room',
    presetKey: lPreset,
    lengthM: lLen,
    widthM: lWid,
    ceilingHeightM: lCeil,
    workPlaneHeightM: 0.85,
    suspensionHeightM: 0.2,
    targetLux: lTargetLux,
    luminaireName: 'LED',
    lumensPerFixture: lLumens,
    wattsPerFixture: lWatts,
    maintenanceFactor: lMf,
    reflectance: '70_50_20',
    ufOverride: autoField(),
  });

  return (
    <Card title="คำนวณด่วน: ระบบแสงสว่าง (Lumen Method)" action={<StatusBadge status={lRes.status} />}>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 tabular-nums">
        <label className="block sm:col-span-2">
          <span className="text-xs text-slate-600">ประเภทห้อง (Preset มาตรฐาน)</span>
          <select
            value={lPreset}
            onChange={(e) => {
              const p = LIGHTING_PRESETS.find((x) => x.key === e.target.value);
              setLPreset(e.target.value);
              if (p) {
                setLTargetLux(p.recommendedLux);
                setLMf(p.defaultMf);
              }
            }}
            className="mt-1 w-full rounded border border-slate-300 bg-white px-2 py-1.5 text-xs"
          >
            {LIGHTING_PRESETS.map((p) => (
              <option key={p.key} value={p.key}>{p.labelTh} ({p.recommendedLux} Lux)</option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className="text-xs text-slate-600">ยาว × กว้าง (m)</span>
          <div className="mt-1 flex gap-1">
            <input type="number" min={1} value={lLen} onChange={(e) => setLLen(Number(e.target.value) || 1)} className="w-1/2 rounded border border-slate-300 px-2 py-1.5 text-xs" />
            <input type="number" min={1} value={lWid} onChange={(e) => setLWid(Number(e.target.value) || 1)} className="w-1/2 rounded border border-slate-300 px-2 py-1.5 text-xs" />
          </div>
        </label>
        <label className="block">
          <span className="text-xs text-slate-600">สูงเพดาน (m) / Target Lux</span>
          <div className="mt-1 flex gap-1">
            <input type="number" min={2} step={0.2} value={lCeil} onChange={(e) => setLCeil(Number(e.target.value) || 3)} className="w-1/2 rounded border border-slate-300 px-2 py-1.5 text-xs" />
            <input type="number" min={20} step={50} value={lTargetLux} onChange={(e) => setLTargetLux(Number(e.target.value) || 200)} className="w-1/2 rounded border border-slate-300 px-2 py-1.5 text-xs font-bold" />
          </div>
        </label>
        <label className="block">
          <span className="text-xs text-slate-600">Lumen / โคม</span>
          <input type="number" min={500} step={200} value={lLumens} onChange={(e) => setLLumens(Number(e.target.value) || 4000)} className="mt-1 w-full rounded border border-slate-300 px-2 py-1.5 text-xs" />
        </label>
        <label className="block">
          <span className="text-xs text-slate-600">Watts / โคม</span>
          <input type="number" min={5} value={lWatts} onChange={(e) => setLWatts(Number(e.target.value) || 40)} className="mt-1 w-full rounded border border-slate-300 px-2 py-1.5 text-xs" />
        </label>
        <label className="block">
          <span className="text-xs text-slate-600">MF</span>
          <input type="number" min={0.5} max={0.95} step={0.05} value={lMf} onChange={(e) => setLMf(Number(e.target.value) || 0.75)} className="mt-1 w-full rounded border border-slate-300 px-2 py-1.5 text-xs" />
        </label>
      </div>

      <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs tabular-nums">
        <div className="text-lg font-bold text-[#0F2744]">
          ต้องการ {lRes.requiredFixtures} โคม (จัดผัง {lRes.gridRows} × {lRes.gridCols}) → Lux เฉลี่ย {lRes.actualLux} Lux
        </div>
        <div className="mt-2 flex flex-wrap gap-5">
          <span>พื้นที่: <strong>{lRes.areaM2} m²</strong></span>
          <span>Room Index K: <strong>{lRes.roomIndexK}</strong></span>
          <span>UF: <strong>{lRes.uf}</strong></span>
          <span>กำลังไฟรวม: <strong>{lRes.totalWatts} W</strong></span>
          <span>LPD: <strong>{lRes.lpdWPerM2} W/m²</strong></span>
        </div>
      </div>
    </Card>
  );
}
