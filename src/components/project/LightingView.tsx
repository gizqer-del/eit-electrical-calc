import { Lightbulb, Plus, Trash2 } from 'lucide-react';
import { useProject } from '../../state/ProjectContext';
import { LIGHTING_PRESETS } from '../../engine/eitTables';
import { autoField, type LightingRoomInput } from '../../types/project';
import { Card } from '../common/Card';
import { StatusBadge } from '../common/StatusBadge';
import { IssueBanner } from '../common/IssueBanner';

export function LightingView() {
  const { project, solution, updateProject } = useProject();
  const lSol = solution.lighting;

  const addRoom = (presetKey = 'PUMP_ROOM') => {
    const preset = LIGHTING_PRESETS.find((p) => p.key === presetKey) ?? LIGHTING_PRESETS[0];
    const newRoom: LightingRoomInput = {
      id: `room-${Date.now()}`,
      name: preset.labelTh,
      presetKey: preset.key,
      lengthM: 10,
      widthM: 6,
      ceilingHeightM: 4.0,
      workPlaneHeightM: preset.defaultWorkPlaneM,
      suspensionHeightM: 0.2,
      targetLux: preset.recommendedLux,
      luminaireName: 'LED Highbay / Batten 40W (4800 lm)',
      lumensPerFixture: 4800,
      wattsPerFixture: 40,
      maintenanceFactor: preset.defaultMf,
      reflectance: '70_50_20',
      ufOverride: autoField(),
    };
    updateProject((p) => ({ ...p, lightingRooms: [...p.lightingRooms, newRoom] }));
  };

  const updateRoom = (id: string, updater: (r: LightingRoomInput) => LightingRoomInput) => {
    updateProject((p) => ({
      ...p,
      lightingRooms: p.lightingRooms.map((r) => (r.id === id ? updater(r) : r)),
    }));
  };

  const deleteRoom = (id: string) => {
    updateProject((p) => ({
      ...p,
      lightingRooms: p.lightingRooms.filter((r) => r.id !== id),
    }));
  };

  return (
    <div className="space-y-5">
      {/* Lighting KPI Strip */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 tabular-nums">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs text-slate-500">พื้นที่รวมทั้งหมด</div>
          <div className="mt-1 text-xl font-bold text-[#0F2744]">{lSol.totalAreaM2} m²</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs text-slate-500">จำนวนโคมรวม</div>
          <div className="mt-1 text-xl font-bold text-[#0F2744]">{lSol.totalFixtures} โคม</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs text-slate-500">กำลังไฟฟ้าแสงสว่างรวม (เชื่อม MDB)</div>
          <div className="mt-1 text-xl font-bold text-sky-800">
            {lSol.totalKw.toFixed(2)} kW ({lSol.totalWatts.toFixed(0)} W)
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs text-slate-500">ค่าเฉลี่ย LPD</div>
          <div className="mt-1 text-xl font-bold text-emerald-700">{lSol.averageLpdWPerM2} W/m²</div>
        </div>
      </div>

      <Card
        title="รายการคำนวณความส่องสว่าง (Lumen Method — วสท. / CIE)"
        subtitle="สูตร N = (E × A) / (Φ × UF × MF) — กำลังไฟฟ้ารวมจะถูกส่งไปยังฟีดเดอร์ LP-01 ของตู้ MDB อัตโนมัติ"
        action={
          <div className="flex flex-wrap gap-1.5">
            {LIGHTING_PRESETS.slice(0, 4).map((preset) => (
              <button
                key={preset.key}
                type="button"
                onClick={() => addRoom(preset.key)}
                className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-200"
              >
                <Plus className="h-3.5 w-3.5" /> {preset.labelTh.split(' ')[0]}
              </button>
            ))}
          </div>
        }
      >
        {project.lightingRooms.length === 0 ? (
          <div className="rounded-lg border border-dashed border-slate-300 p-8 text-center text-xs text-slate-500">
            <Lightbulb className="mx-auto mb-2 h-6 w-6 text-slate-400" />
            ยังไม่มีห้องแสงสว่าง — กดปุ่มเพิ่มห้องด้านบนเพื่อคำนวณความส่องสว่างได้เลยครับ
          </div>
        ) : (
          <div className="space-y-4">
            {project.lightingRooms.map((room, idx) => {
              const rSol = lSol.rooms[idx];
              if (!rSol) return null;
              return (
                <div key={room.id} className="rounded-xl border border-slate-200 bg-slate-50/50 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-2.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        type="text"
                        value={room.name}
                        onChange={(e) => updateRoom(room.id, (r) => ({ ...r, name: e.target.value }))}
                        className="w-64 rounded border border-slate-300 bg-white px-2 py-1 text-xs font-bold text-[#0F2744]"
                      />
                      <select
                        value={room.presetKey}
                        onChange={(e) => {
                          const p = LIGHTING_PRESETS.find((x) => x.key === e.target.value);
                          if (p) {
                            updateRoom(room.id, (r) => ({
                              ...r,
                              presetKey: p.key,
                              targetLux: p.recommendedLux,
                              maintenanceFactor: p.defaultMf,
                              workPlaneHeightM: p.defaultWorkPlaneM,
                            }));
                          }
                        }}
                        className="rounded border border-slate-300 bg-white px-2 py-1 text-xs"
                      >
                        {LIGHTING_PRESETS.map((p) => (
                          <option key={p.key} value={p.key}>
                            Preset: {p.labelTh} ({p.recommendedLux} Lux)
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="flex items-center gap-2">
                      <StatusBadge status={rSol.status} />
                      <button
                        type="button"
                        onClick={() => deleteRoom(room.id)}
                        className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-8 tabular-nums">
                    <label className="block">
                      <span className="text-[11px] text-slate-600">ยาว L (m)</span>
                      <input
                        type="number"
                        min={1}
                        step={0.5}
                        value={room.lengthM}
                        onChange={(e) =>
                          updateRoom(room.id, (r) => ({ ...r, lengthM: Number(e.target.value) || 1 }))
                        }
                        className="mt-1 w-full rounded border border-slate-300 bg-white px-2 py-1 text-xs"
                      />
                    </label>
                    <label className="block">
                      <span className="text-[11px] text-slate-600">กว้าง W (m)</span>
                      <input
                        type="number"
                        min={1}
                        step={0.5}
                        value={room.widthM}
                        onChange={(e) =>
                          updateRoom(room.id, (r) => ({ ...r, widthM: Number(e.target.value) || 1 }))
                        }
                        className="mt-1 w-full rounded border border-slate-300 bg-white px-2 py-1 text-xs"
                      />
                    </label>
                    <label className="block">
                      <span className="text-[11px] text-slate-600">สูงเพดาน (m)</span>
                      <input
                        type="number"
                        min={2}
                        step={0.2}
                        value={room.ceilingHeightM}
                        onChange={(e) =>
                          updateRoom(room.id, (r) => ({ ...r, ceilingHeightM: Number(e.target.value) || 3 }))
                        }
                        className="mt-1 w-full rounded border border-slate-300 bg-white px-2 py-1 text-xs"
                      />
                    </label>
                    <label className="block">
                      <span className="text-[11px] text-slate-600">Target Lux</span>
                      <input
                        type="number"
                        min={20}
                        step={50}
                        value={room.targetLux}
                        onChange={(e) =>
                          updateRoom(room.id, (r) => ({ ...r, targetLux: Number(e.target.value) || 200 }))
                        }
                        className="mt-1 w-full rounded border border-slate-300 bg-white px-2 py-1 text-xs font-bold text-sky-900"
                      />
                    </label>
                    <label className="block">
                      <span className="text-[11px] text-slate-600">Lumen / โคม</span>
                      <input
                        type="number"
                        min={500}
                        step={200}
                        value={room.lumensPerFixture}
                        onChange={(e) =>
                          updateRoom(room.id, (r) => ({
                            ...r,
                            lumensPerFixture: Number(e.target.value) || 4000,
                          }))
                        }
                        className="mt-1 w-full rounded border border-slate-300 bg-white px-2 py-1 text-xs"
                      />
                    </label>
                    <label className="block">
                      <span className="text-[11px] text-slate-600">Watts / โคม</span>
                      <input
                        type="number"
                        min={5}
                        step={2}
                        value={room.wattsPerFixture}
                        onChange={(e) =>
                          updateRoom(room.id, (r) => ({
                            ...r,
                            wattsPerFixture: Number(e.target.value) || 36,
                          }))
                        }
                        className="mt-1 w-full rounded border border-slate-300 bg-white px-2 py-1 text-xs"
                      />
                    </label>
                    <label className="block">
                      <span className="text-[11px] text-slate-600">MF</span>
                      <input
                        type="number"
                        min={0.5}
                        max={0.95}
                        step={0.05}
                        value={room.maintenanceFactor}
                        onChange={(e) =>
                          updateRoom(room.id, (r) => ({
                            ...r,
                            maintenanceFactor: Number(e.target.value) || 0.75,
                          }))
                        }
                        className="mt-1 w-full rounded border border-slate-300 bg-white px-2 py-1 text-xs"
                      />
                    </label>
                    <label className="block">
                      <span className="text-[11px] text-slate-600">การสะท้อนห้อง</span>
                      <select
                        value={room.reflectance}
                        onChange={(e) =>
                          updateRoom(room.id, (r) => ({
                            ...r,
                            reflectance: e.target.value as '70_50_20' | '50_30_10',
                          }))
                        }
                        className="mt-1 w-full rounded border border-slate-300 bg-white px-1.5 py-1 text-xs"
                      >
                        <option value="70_50_20">สว่าง (70/50/20)</option>
                        <option value="50_30_10">ปานกลาง (50/30/10)</option>
                      </select>
                    </label>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center gap-x-6 gap-y-1 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs tabular-nums">
                    <span>พื้นที่: <strong>{rSol.areaM2} m²</strong></span>
                    <span>Hm: <strong>{rSol.mountingHeightM} m</strong></span>
                    <span>Room Index K: <strong>{rSol.roomIndexK}</strong></span>
                    <span>UF: <strong>{rSol.uf}</strong></span>
                    <span className="text-[#0F2744]">
                      จำนวนโคม: <strong className="text-sm">{rSol.requiredFixtures} โคม</strong> (จัดผัง {rSol.gridRows} × {rSol.gridCols})
                    </span>
                    <span className="text-emerald-700">
                      Lux จริง: <strong>{rSol.actualLux} Lux</strong>
                    </span>
                    <span>กำลังรวม: <strong>{rSol.totalWatts} W</strong> ({rSol.lpdWPerM2} W/m²)</span>
                  </div>
                  <IssueBanner issues={rSol.issues} />
                </div>
              );
            })}
          </div>
        )}
      </Card>
    </div>
  );
}
