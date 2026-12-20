import { AlertTriangle, CheckCircle2, XCircle, Zap } from 'lucide-react';
import { useProject } from '../../state/ProjectContext';
import { Card } from '../common/Card';
import { StatusBadge } from '../common/StatusBadge';
import { SingleLineDiagram } from './SingleLineDiagram';

export function OverviewView() {
  const { project, solution, updateProject, setActiveTab, setSelectedMcpId } = useProject();

  const handleSelectNode = (target: {
    tab: 'transformer' | 'mdb' | 'mcp' | 'lighting';
    mcpId?: string;
  }) => {
    if (target.mcpId) setSelectedMcpId(target.mcpId);
    setActiveTab(target.tab);
  };

  return (
    <div className="space-y-5">
      {/* Top KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="text-xs font-medium text-slate-500">Demand Load รวม (MDB)</div>
          <div className="mt-1 flex items-baseline gap-2 tabular-nums">
            <span className="text-2xl font-bold text-[#0F2744]">
              {solution.mdb.demandKva.toFixed(1)}
            </span>
            <span className="text-xs font-semibold text-slate-500">kVA</span>
            <span className="text-xs text-slate-500">
              ({solution.mdb.demandKw.toFixed(1)} kW)
            </span>
          </div>
          <div className="mt-1.5 text-xs text-slate-600 tabular-nums">
            กระแสใช้งาน {solution.mdb.demandCurrentA.toFixed(1)} A • PF {solution.mdb.combinedPf.toFixed(3)}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">
              {project.source.type === 'TRANSFORMER' ? 'หม้อแปลงไฟฟ้า' : 'รับไฟแรงต่ำ 400V ตรง'}
            </span>
            <StatusBadge status={solution.transformer.status} compact />
          </div>
          {project.source.type === 'TRANSFORMER' ? (
            <>
              <div className="mt-1 flex items-baseline gap-2 tabular-nums">
                <span className="text-2xl font-bold text-[#0F2744]">
                  {solution.transformer.selectedKva}
                </span>
                <span className="text-xs font-semibold text-slate-500">kVA</span>
                <span className="text-xs text-sky-700 font-semibold">
                  ({solution.transformer.loadingBeforeCapPercent}% Load)
                </span>
              </div>
              <div className="mt-1.5 text-xs text-slate-600">
                {project.source.utilityHvKv}kV / {project.system.voltageLL}V • %Z={solution.transformer.impedancePercent}%
              </div>
            </>
          ) : (
            <>
              <div className="mt-1 flex items-baseline gap-2 tabular-nums">
                <span className="text-2xl font-bold text-sky-800">
                  {project.source.directLvIscKa}
                </span>
                <span className="text-xs font-semibold text-slate-500">kA Isc ต้นทาง</span>
              </div>
              <div className="mt-1.5 text-xs text-slate-600 truncate">
                {project.source.directLvSourceName}
              </div>
            </>
          )}
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Main CB & บัสบาร์ MDB</span>
            <StatusBadge status={solution.mdb.status} compact />
          </div>
          <div className="mt-1 flex items-baseline gap-2 tabular-nums">
            <span className="text-2xl font-bold text-[#0F2744]">
              {solution.mdb.mainBreakerAT}
            </span>
            <span className="text-xs font-semibold text-slate-500">
              AT ({solution.mdb.mainBreakerType}) / {solution.mdb.recommendedIcKa}kA
            </span>
          </div>
          <div className="mt-1.5 text-xs text-amber-800 font-medium">
            Cu Busbar: {solution.mdb.busbar.spec} ({solution.mdb.busbar.ampacityA} A)
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Capacitor Bank & VFD</span>
            <StatusBadge status={solution.capacitor.status} compact />
          </div>
          <div className="mt-1 flex items-baseline gap-2 tabular-nums">
            <span className="text-2xl font-bold text-[#0F2744]">
              {solution.capacitor.selectedKvar}
            </span>
            <span className="text-xs font-semibold text-slate-500">kVAR</span>
            <span className="text-xs text-slate-500">
              (PF → {solution.capacitor.projectedPfAfterCap.toFixed(2)})
            </span>
          </div>
          <div className="mt-1.5 text-xs text-slate-600">
            VFD Share {solution.capacitor.vfdSharePercent}%{' '}
            {solution.capacitor.detunedReactorRecommended ? '• แนะนำ Detuned 7%' : '• ปกติ'}
          </div>
        </div>
      </div>

      {/* Interactive Single-Line Diagram */}
      <Card
        title="แผนผังเส้นเดียวสรุประบบไฟฟ้า (Interactive Single-Line Diagram)"
        subtitle="คลิกที่หม้อแปลง, ตู้ MDB, Capacitor Bank หรือตู้ MCP เพื่อเข้าไปแก้ไขรายละเอียดได้ทันที"
      >
        <SingleLineDiagram
          project={project}
          solution={solution}
          onSelectNode={handleSelectNode}
        />
      </Card>

      {/* Project Settings & Compliance Issues Side-by-Side */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <Card
          title="ข้อมูลโครงการและพารามิเตอร์ระบบ (วสท. 2564)"
          subtitle="ข้อมูลส่วนนี้จะแสดงบนหัวกระดาษ PDF รายการคำนวณและไฟล์ Excel"
          className="lg:col-span-7"
        >
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="block sm:col-span-2">
              <span className="text-xs font-medium text-slate-600">ชื่อโครงการ (Project Name)</span>
              <input
                type="text"
                value={project.meta.projectName}
                onChange={(e) =>
                  updateProject((p) => ({ ...p, meta: { ...p.meta, projectName: e.target.value } }))
                }
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm focus:border-sky-500 focus:outline-none"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-slate-600">เจ้าของโครงการ (Client)</span>
              <input
                type="text"
                value={project.meta.clientName}
                onChange={(e) =>
                  updateProject((p) => ({ ...p, meta: { ...p.meta, clientName: e.target.value } }))
                }
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm focus:border-sky-500 focus:outline-none"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-slate-600">สถานที่ตั้ง (Location)</span>
              <input
                type="text"
                value={project.meta.location}
                onChange={(e) =>
                  updateProject((p) => ({ ...p, meta: { ...p.meta, location: e.target.value } }))
                }
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm focus:border-sky-500 focus:outline-none"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-slate-600">วิศวกรผู้ออกแบบ (Designer)</span>
              <input
                type="text"
                value={project.meta.engineerName}
                onChange={(e) =>
                  updateProject((p) => ({ ...p, meta: { ...p.meta, engineerName: e.target.value } }))
                }
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm focus:border-sky-500 focus:outline-none"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-slate-600">เลขที่ใบอนุญาต กว.</span>
              <input
                type="text"
                value={project.meta.licenseNo}
                onChange={(e) =>
                  updateProject((p) => ({ ...p, meta: { ...p.meta, licenseNo: e.target.value } }))
                }
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm focus:border-sky-500 focus:outline-none"
              />
            </label>
          </div>

          <div className="my-4 border-t border-slate-100" />

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <label className="block">
              <span className="text-xs font-medium text-slate-600">ระบบแหล่งจ่าย</span>
              <select
                value={project.source.type}
                onChange={(e) =>
                  updateProject((p) => ({
                    ...p,
                    source: { ...p.source, type: e.target.value as 'TRANSFORMER' | 'DIRECT_LV' },
                  }))
                }
                className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2 py-1.5 text-xs font-medium"
              >
                <option value="TRANSFORMER">หม้อแปลง (MV/LV)</option>
                <option value="DIRECT_LV">รับไฟตรง 400V</option>
              </select>
            </label>

            <label className="block">
              <span className="text-xs font-medium text-slate-600">แรงดันระบบ (V)</span>
              <select
                value={project.system.voltageLL}
                onChange={(e) => {
                  const vLL = Number(e.target.value);
                  const vLN = vLL === 380 ? 220 : vLL === 415 ? 240 : 230;
                  updateProject((p) => ({
                    ...p,
                    system: { ...p.system, voltageLL: vLL, voltageLN: vLN },
                  }));
                }}
                className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2 py-1.5 text-xs font-medium tabular-nums"
              >
                <option value={380}>380 / 220 V</option>
                <option value={400}>400 / 230 V</option>
                <option value={415}>415 / 240 V</option>
              </select>
            </label>

            <label className="block">
              <span className="text-xs font-medium text-slate-600">อุณหภูมิอากาศ (°C)</span>
              <input
                type="number"
                min={25}
                max={60}
                value={project.system.ambientAirC}
                onChange={(e) =>
                  updateProject((p) => ({
                    ...p,
                    system: { ...p.system, ambientAirC: Number(e.target.value) || 40 },
                  }))
                }
                className="mt-1 w-full rounded-md border border-slate-300 px-2 py-1.5 text-xs tabular-nums"
              />
            </label>

            <label className="block">
              <span className="text-xs font-medium text-slate-600">อุณหภูมิดิน (°C)</span>
              <input
                type="number"
                min={15}
                max={45}
                value={project.system.ambientGroundC}
                onChange={(e) =>
                  updateProject((p) => ({
                    ...p,
                    system: { ...p.system, ambientGroundC: Number(e.target.value) || 30 },
                  }))
                }
                className="mt-1 w-full rounded-md border border-slate-300 px-2 py-1.5 text-xs tabular-nums"
              />
            </label>
          </div>
        </Card>

        {/* Compliance Checklist & Warnings */}
        <Card
          title="รายการตรวจสอบตามมาตรฐาน วสท. 2564"
          subtitle={`พบข้อควรระวัง ${solution.summaryCounts.warn} รายการ • ไม่ผ่านเกณฑ์ ${solution.summaryCounts.fail} รายการ`}
          className="lg:col-span-5"
        >
          {solution.allIssues.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-lg border border-emerald-200 bg-emerald-50/70 p-6 text-center">
              <CheckCircle2 className="h-8 w-8 text-emerald-600" />
              <div className="mt-2 text-sm font-bold text-emerald-900">
                ผ่านเกณฑ์มาตรฐาน วสท. 2564 ทุกรายการ
              </div>
              <p className="mt-1 text-xs text-emerald-700">
                ขนาดสายไฟ, แรงดันตก, ท่อร้อยสาย, เบรกเกอร์, บัสบาร์ และหม้อแปลงผ่านเกณฑ์ทั้งหมด
              </p>
            </div>
          ) : (
            <ul className="max-h-72 space-y-2 overflow-y-auto pr-1">
              {solution.allIssues.map((issue) => (
                <li
                  key={issue.id}
                  className={`rounded-lg border p-2.5 text-xs ${
                    issue.level === 'fail'
                      ? 'border-rose-200 bg-rose-50 text-rose-900'
                      : 'border-amber-200 bg-amber-50 text-amber-900'
                  }`}
                >
                  <div className="flex items-start gap-2">
                    {issue.level === 'fail' ? (
                      <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                    ) : (
                      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                    )}
                    <div>
                      <div className="font-bold">{issue.scope}</div>
                      <p className="mt-0.5 leading-relaxed">{issue.message}</p>
                      {issue.eitRef && (
                        <div className="mt-1 inline-flex items-center gap-1 text-[10px] font-semibold opacity-80">
                          <Zap className="h-3 w-3" />
                          อ้างอิง: {issue.eitRef}
                        </div>
                      )}
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}
