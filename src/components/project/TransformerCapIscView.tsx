import { AlertTriangle, ShieldCheck, Zap } from 'lucide-react';
import { useProject } from '../../state/ProjectContext';
import { STANDARD_TX_KVA } from '../../engine/eitTables';
import { Card } from '../common/Card';
import { StatusBadge } from '../common/StatusBadge';
import { OverrideControl } from '../common/OverrideControl';
import { IssueBanner } from '../common/IssueBanner';

export function TransformerCapIscView() {
  const { project, solution, updateProject } = useProject();
  const { source, capacitor } = project;
  const { transformer: txSol, shortCircuit: scSol, capacitor: capSol } = solution;

  const txKvaOptions = STANDARD_TX_KVA.map((t) => ({ value: t.kva, label: `${t.kva} kVA` }));
  const zOptions = [3.5, 4.0, 4.5, 5.0, 5.5, 6.0, 6.5, 7.0].map((z) => ({
    value: z,
    label: `${z.toFixed(1)} %`,
  }));
  const capKvarOptions = [0, 12.5, 25, 50, 75, 100, 125, 150, 200, 250, 300, 400, 500, 600].map(
    (k) => ({ value: k, label: `${k} kVAR` })
  );

  return (
    <div className="space-y-5">
      {/* Section 1: Source Topology & Transformer Sizing */}
      <Card
        title="แหล่งจ่ายต้นทาง & ขนาดหม้อแปลงไฟฟ้า (Transformer / Direct 400V LV)"
        subtitle="รองรับทั้งระบบมีหม้อแปลง 22kV (กฟภ.) / 24kV (กฟน.) และระบบรับไฟแรงต่ำ 400V ตรง"
        action={<StatusBadge status={txSol.status} />}
      >
        <div className="mb-4 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() =>
              updateProject((p) => ({ ...p, source: { ...p.source, type: 'TRANSFORMER' } }))
            }
            className={`rounded-lg border px-4 py-2 text-xs font-semibold transition ${
              source.type === 'TRANSFORMER'
                ? 'border-[#0F2744] bg-[#0F2744] text-white'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            ระบบมีหม้อแปลงไฟฟ้า (MV 22/24kV → LV 400V)
          </button>
          <button
            type="button"
            onClick={() =>
              updateProject((p) => ({ ...p, source: { ...p.source, type: 'DIRECT_LV' } }))
            }
            className={`rounded-lg border px-4 py-2 text-xs font-semibold transition ${
              source.type === 'DIRECT_LV'
                ? 'border-sky-700 bg-sky-700 text-white'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            รับไฟแรงต่ำ 400V ตรง (ไม่มีหม้อแปลงใหม่ / ต่อจาก MDB เดิม)
          </button>
        </div>

        {source.type === 'TRANSFORMER' ? (
          <>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
              <label className="block">
                <span className="text-xs font-medium text-slate-600">แรงดันด้าน HV</span>
                <select
                  value={source.utilityHvKv}
                  onChange={(e) =>
                    updateProject((p) => ({
                      ...p,
                      source: { ...p.source, utilityHvKv: Number(e.target.value) },
                    }))
                  }
                  className="mt-1 w-full rounded border border-slate-300 bg-white px-2 py-1.5 text-xs font-semibold"
                >
                  <option value={22}>22 kV (กฟภ. PEA)</option>
                  <option value={24}>24 kV (กฟน. MEA)</option>
                  <option value={33}>33 kV (กฟภ. PEA)</option>
                  <option value={11}>11 kV</option>
                </select>
              </label>

              <label className="block">
                <span className="text-xs font-medium text-slate-600">Max Loading เป้าหมาย (%)</span>
                <input
                  type="number"
                  min={50}
                  max={100}
                  value={source.maxLoadingPercent}
                  onChange={(e) =>
                    updateProject((p) => ({
                      ...p,
                      source: { ...p.source, maxLoadingPercent: Number(e.target.value) || 80 },
                    }))
                  }
                  className="mt-1 w-full rounded border border-slate-300 px-2 py-1.5 text-xs tabular-nums"
                />
              </label>

              <label className="block">
                <span className="text-xs font-medium text-slate-600">Utility MVAsc (HV)</span>
                <input
                  type="number"
                  min={50}
                  disabled={source.infiniteBus}
                  value={source.utilityMvaSc}
                  onChange={(e) =>
                    updateProject((p) => ({
                      ...p,
                      source: { ...p.source, utilityMvaSc: Number(e.target.value) || 500 },
                    }))
                  }
                  className="mt-1 w-full rounded border border-slate-300 px-2 py-1.5 text-xs tabular-nums disabled:bg-slate-100"
                />
              </label>

              <label className="flex items-end pb-1.5">
                <span className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={source.infiniteBus}
                    onChange={(e) =>
                      updateProject((p) => ({
                        ...p,
                        source: { ...p.source, infiniteBus: e.target.checked },
                      }))
                    }
                  />
                  Infinite Bus (Z_sys = 0)
                </span>
              </label>

              <OverrideControl
                label="พิกัดหม้อแปลง (kVA)"
                field={source.txKvaOverride}
                autoValue={txSol.autoKva}
                options={txKvaOptions}
                onChange={(next) =>
                  updateProject((p) => ({ ...p, source: { ...p.source, txKvaOverride: next } }))
                }
              />

              <OverrideControl
                label="%Impedance (%Z)"
                field={source.txImpedancePercent}
                autoValue={txSol.autoImpedancePercent}
                options={zOptions}
                onChange={(next) =>
                  updateProject((p) => ({
                    ...p,
                    source: { ...p.source, txImpedancePercent: next },
                  }))
                }
              />
            </div>

            <div className="mt-4 grid grid-cols-2 gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs sm:grid-cols-5 tabular-nums">
              <div>
                <div className="text-slate-500">หม้อแปลงที่เลือก</div>
                <div className="text-base font-bold text-[#0F2744]">{txSol.selectedKva} kVA</div>
                <div className="text-[11px] text-slate-500">Reserve {txSol.reserveKva} kVA</div>
              </div>
              <div>
                <div className="text-slate-500">%Loading (ก่อน Cap Bank)</div>
                <div
                  className={`text-base font-bold ${
                    txSol.loadingBeforeCapPercent > 100
                      ? 'text-rose-600'
                      : txSol.loadingBeforeCapPercent > source.maxLoadingPercent
                        ? 'text-amber-700'
                        : 'text-emerald-700'
                  }`}
                >
                  {txSol.loadingBeforeCapPercent}%
                </div>
                <div className="text-[11px] text-slate-500">
                  หลัง Cap Bank: {txSol.loadingAfterCapPercent}%
                </div>
              </div>
              <div>
                <div className="text-slate-500">กระแสพิกัดด้าน HV ({source.utilityHvKv} kV)</div>
                <div className="text-sm font-bold text-slate-900">{txSol.hvRatedCurrentA} A</div>
                <div className="text-[11px] text-sky-800 font-medium">{txSol.hvFuseLinkText}</div>
              </div>
              <div>
                <div className="text-slate-500">กระแสพิกัดด้าน LV ({project.system.voltageLL} V)</div>
                <div className="text-sm font-bold text-slate-900">{txSol.lvRatedCurrentA} A</div>
                <div className="text-[11px] text-slate-500">Demand = {txSol.demandKvaBeforeCap} kVA</div>
              </div>
              <div>
                <div className="text-slate-500">Isc ขั้วแรงต่ำหม้อแปลง</div>
                <div className="text-sm font-bold text-rose-700">
                  {scSol.buses[0]?.iscTotalKa ?? 0} kA
                </div>
                <div className="text-[11px] text-slate-500">
                  S_sc = {scSol.sourceScMva} MVA
                </div>
              </div>
            </div>
            <IssueBanner issues={txSol.issues} />
          </>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 rounded-lg border border-sky-200 bg-sky-50/40 p-4">
            <label className="block sm:col-span-2">
              <span className="text-xs font-medium text-slate-700">ชื่อจุดรับไฟแรงต่ำต้นทาง</span>
              <input
                type="text"
                value={source.directLvSourceName}
                onChange={(e) =>
                  updateProject((p) => ({
                    ...p,
                    source: { ...p.source, directLvSourceName: e.target.value },
                  }))
                }
                className="mt-1 w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-slate-700">ค่า Isc ต้นทางที่จุดรับไฟ (kA)</span>
              <input
                type="number"
                min={3}
                max={100}
                step={1}
                value={source.directLvIscKa}
                onChange={(e) =>
                  updateProject((p) => ({
                    ...p,
                    source: { ...p.source, directLvIscKa: Number(e.target.value) || 25 },
                  }))
                }
                className="mt-1 w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-bold tabular-nums"
              />
            </label>
          </div>
        )}
      </Card>

      {/* Section 2: Point-to-Point Short-Circuit Analysis */}
      <Card
        title="การคำนวณกระแสลัดวงจร 3 เฟส (Point-to-Point Short-Circuit & Breaker IC)"
        subtitle="ลดทอนค่ากระแสลัดวงจรผ่านสายเมนและสายป้อนแต่ละตู้ เพื่อเลือกพิกัดทนกระแสลัดวงจร (IC / kA) ของเบรกเกอร์"
        action={
          <label className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={source.includeMotorContribution}
              onChange={(e) =>
                updateProject((p) => ({
                  ...p,
                  source: { ...p.source, includeMotorContribution: e.target.checked },
                }))
              }
            />
            รวมกระแสลัดวงจรจากมอเตอร์ (≈ 4×FLA เฉพาะมอเตอร์ที่ไม่ใช่ VFD)
          </label>
        }
      >
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-xs tabular-nums">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-left text-slate-600">
                <th className="px-3 py-2">จุดบัสบาร์ (Bus Location)</th>
                <th className="px-3 py-2 text-right">R รวม (Ω)</th>
                <th className="px-3 py-2 text-right">X รวม (Ω)</th>
                <th className="px-3 py-2 text-right">Isc ต้นทาง+สาย (kA)</th>
                <th className="px-3 py-2 text-right">Motor Fault (kA)</th>
                <th className="px-3 py-2 text-right">Isc รวม (kA)</th>
                <th className="px-3 py-2 text-right">แนะนำ Breaker IC ขั้นต่ำ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {scSol.buses.map((b) => (
                <tr key={b.busId}>
                  <td className="px-3 py-2 font-semibold text-slate-900">{b.busName}</td>
                  <td className="px-3 py-2 text-right text-slate-500">{b.rTotalOhm.toFixed(5)}</td>
                  <td className="px-3 py-2 text-right text-slate-500">{b.xTotalOhm.toFixed(5)}</td>
                  <td className="px-3 py-2 text-right">{b.iscSourceOnlyKa.toFixed(2)} kA</td>
                  <td className="px-3 py-2 text-right text-amber-700">
                    +{b.motorContributionKa.toFixed(2)} kA
                  </td>
                  <td className="px-3 py-2 text-right font-bold text-rose-700">
                    {b.iscTotalKa.toFixed(2)} kA
                  </td>
                  <td className="px-3 py-2 text-right">
                    <span className="rounded bg-[#0F2744] px-2 py-0.5 font-bold text-white">
                      ≥ {b.recommendedIcKa} kA
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Section 3: Capacitor Bank & VFD Detuned Reactor */}
      <Card
        title="การคำนวณ Capacitor Bank แก้ค่า Power Factor & ตรวจสอบฮาร์มอนิก VFD"
        subtitle="เกณฑ์ค่าปรับ กฟภ./กฟน. PF ≥ 0.85 • ขนาดสายและเบรกเกอร์ Cap Bank ≥ 1.35×Ic ตาม วสท. 2564"
        action={<StatusBadge status={capSol.status} />}
      >
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
          <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={capacitor.enabled}
              onChange={(e) =>
                updateProject((p) => ({
                  ...p,
                  capacitor: { ...p.capacitor, enabled: e.target.checked },
                }))
              }
            />
            ติดตั้ง Capacitor Bank
          </label>
          <label className="block">
            <span className="text-xs font-medium text-slate-600">Target PF เป้าหมาย</span>
            <input
              type="number"
              min={0.85}
              max={0.99}
              step={0.01}
              value={capacitor.targetPf}
              onChange={(e) =>
                updateProject((p) => ({
                  ...p,
                  capacitor: { ...p.capacitor, targetPf: Number(e.target.value) || 0.95 },
                }))
              }
              className="mt-1 w-full rounded border border-slate-300 px-2 py-1 text-xs tabular-nums"
            />
          </label>
          <label className="block">
            <span className="text-xs font-medium text-slate-600">ขนาดต่อ Step (kVAR)</span>
            <select
              value={capacitor.stepSizeKvar}
              onChange={(e) =>
                updateProject((p) => ({
                  ...p,
                  capacitor: { ...p.capacitor, stepSizeKvar: Number(e.target.value) },
                }))
              }
              className="mt-1 w-full rounded border border-slate-300 bg-white px-2 py-1 text-xs tabular-nums"
            >
              <option value={12.5}>12.5 kVAR / Step</option>
              <option value={25}>25 kVAR / Step</option>
              <option value={50}>50 kVAR / Step</option>
            </select>
          </label>
          <label className="block">
            <span className="text-xs font-medium text-slate-600">เกณฑ์ VFD Share (%)</span>
            <input
              type="number"
              min={5}
              max={50}
              value={capacitor.vfdHarmonicThresholdPercent}
              onChange={(e) =>
                updateProject((p) => ({
                  ...p,
                  capacitor: {
                    ...p.capacitor,
                    vfdHarmonicThresholdPercent: Number(e.target.value) || 15,
                  },
                }))
              }
              className="mt-1 w-full rounded border border-slate-300 px-2 py-1 text-xs tabular-nums"
            />
          </label>
          <OverrideControl
            label="ขนาดรวม (kVAR)"
            field={capacitor.kvarOverride}
            autoValue={capSol.autoKvar}
            options={capKvarOptions}
            onChange={(next) =>
              updateProject((p) => ({ ...p, capacitor: { ...p.capacitor, kvarOverride: next } }))
            }
          />
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs sm:grid-cols-5 tabular-nums">
          <div>
            <div className="text-slate-500">PF เดิม → หลังชดเชย</div>
            <div className="text-sm font-bold text-[#0F2744]">
              {capSol.actualPf.toFixed(3)} → {capSol.projectedPfAfterCap.toFixed(3)}
            </div>
            <div className={`text-[11px] font-semibold ${capSol.peaMeaPenaltyRisk ? 'text-rose-600' : 'text-emerald-700'}`}>
              {capSol.peaMeaPenaltyRisk ? 'เสี่ยงค่าปรับ กฟภ./กฟน. (<0.85)' : 'ผ่านเกณฑ์ กฟภ./กฟน.'}
            </div>
          </div>
          <div>
            <div className="text-slate-500">kVAR คำนวณ / เลือกใช้</div>
            <div className="text-sm font-bold text-slate-900">
              {capSol.requiredKvar} / {capSol.selectedKvar} kVAR
            </div>
            <div className="text-[11px] text-sky-800 font-medium">{capSol.stepsLabel}</div>
          </div>
          <div>
            <div className="text-slate-500">กระแส Cap Bank (Ic / 1.35×Ic)</div>
            <div className="text-sm font-bold text-slate-900">
              {capSol.ratedCurrentA} A / {capSol.designCurrentA} A
            </div>
            <div className="text-[11px] text-slate-500">Main CB: {capSol.breakerAT} AT</div>
          </div>
          <div className="col-span-2">
            <div className="text-slate-500">สายป้อน Capacitor Bank (≥ 1.35×Ic วสท.)</div>
            <div className="font-bold text-slate-900">
              {capSol.selectedKvar > 0 ? capSol.cable.cableSpecText : 'ไม่ต้องติดตั้ง'}
            </div>
            <div className="text-[11px] text-slate-500">
              สัดส่วนโหลด VFD/VSD = <strong>{capSol.vfdSharePercent}%</strong> ของพิกัดระบบ
            </div>
          </div>
        </div>

        {/* Detuned Reactor Alert Banner */}
        <div
          className={`mt-3 flex items-start gap-2.5 rounded-lg border p-3 text-xs ${
            capSol.detunedReactorRecommended
              ? 'border-amber-300 bg-amber-50 text-amber-950'
              : 'border-emerald-200 bg-emerald-50/70 text-emerald-950'
          }`}
        >
          {capSol.detunedReactorRecommended ? (
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
          ) : (
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
          )}
          <div>
            <div className="font-bold flex items-center gap-1.5">
              <Zap className="h-3.5 w-3.5" />
              การประเมินฮาร์มอนิกจากปั๊ม VFD/VSD (Detuned Reactor Check)
            </div>
            <p className="mt-0.5">{capSol.detunedReactorNote}</p>
          </div>
        </div>
        <IssueBanner issues={capSol.issues} />
      </Card>
    </div>
  );
}
