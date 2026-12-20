import React, { useRef, useState } from 'react';
import {
  Activity,
  Cable,
  Cpu,
  Download,
  FileSpreadsheet,
  FileText,
  FolderOpen,
  Gauge,
  LayoutDashboard,
  Lightbulb,
  PlusCircle,
  Printer,
  RotateCcw,
  Save,
  Server,
  Sliders,
  Zap,
} from 'lucide-react';
import { useProject, type NavTabId } from '../../state/ProjectContext';
import { downloadExcelWorkbook } from '../../export/excelExport';

interface NavItem {
  id: NavTabId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: string;
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const {
    project,
    solution,
    activeTab,
    setActiveTab,
    loadSample,
    createNew,
    exportProjectJson,
    importProjectJson,
  } = useProject();

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [importMsg, setImportMsg] = useState<string | null>(null);
  const [exportingExcel, setExportingExcel] = useState(false);

  const projectNav: NavItem[] = [
    { id: 'overview', label: 'ภาพรวม & Single-Line', icon: LayoutDashboard },
    { id: 'mcp', label: 'เครื่องสูบน้ำ & ตู้ MCP', icon: Cpu, badge: `${project.mcps.length}` },
    { id: 'mdb', label: 'ตู้ MDB & บัสบาร์', icon: Server },
    { id: 'transformer', label: 'หม้อแปลง, Isc & Cap Bank', icon: Zap },
    { id: 'lighting', label: 'ระบบแสงสว่าง', icon: Lightbulb, badge: `${project.lightingRooms.length}` },
    { id: 'cables', label: 'ตารางสายไฟ & ท่อรวม', icon: Cable, badge: `${solution.masterCableSchedule.length}` },
    { id: 'report', label: 'รายงาน & ส่งออก PDF/Excel', icon: FileText },
  ];

  const quickNav: NavItem[] = [
    { id: 'quick_cable', label: 'สายไฟ & แรงดันตก', icon: Cable },
    { id: 'quick_conduit', label: 'ท่อร้อยสาย & รางสาย', icon: Sliders },
    { id: 'quick_pump', label: 'มอเตอร์ / ปั๊มเดี่ยว', icon: Gauge },
    { id: 'quick_tx', label: 'หม้อแปลง & Cap Bank', icon: Activity },
    { id: 'quick_lighting', label: 'แสงสว่างเดี่ยว', icon: Lightbulb },
  ];

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const res = importProjectJson(String(reader.result ?? ''));
      if (!res.ok) {
        setImportMsg(res.error ?? 'ไฟล์ไม่ถูกต้อง');
      } else {
        setImportMsg(null);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleQuickExcel = async (mode: 'boq' | 'formula') => {
    try {
      setExportingExcel(true);
      await downloadExcelWorkbook(project, solution, mode);
    } finally {
      setExportingExcel(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900">
      {/* Top Engineering Header */}
      <header className="no-print sticky top-0 z-30 border-b border-slate-800 bg-[#0F2744] text-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-sky-500/20 text-sky-300 ring-1 ring-sky-400/30">
              <Zap className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-sm font-bold tracking-tight">
                  EIT 2564 Electrical Design Suite
                </h1>
                <span className="rounded bg-sky-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-sky-200 ring-1 ring-sky-400/30">
                  วสท. 2564 • 3-Phase
                </span>
                <span className="rounded bg-slate-700 px-1.5 py-0.5 text-[10px] font-medium text-slate-200">
                  {project.source.type === 'TRANSFORMER'
                    ? `หม้อแปลง ${solution.transformer.selectedKva} kVA`
                    : `รับไฟตรง 400V (${project.source.directLvIscKa} kA)`}
                </span>
              </div>
              <p className="text-xs text-slate-300 truncate max-w-md">
                {project.meta.projectName || 'ยังไม่ตั้งชื่อโปรเจกต์'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={createNew}
              className="inline-flex items-center gap-1 rounded-md bg-slate-800 px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-700"
              title="สร้างโปรเจกต์ว่างใหม่"
            >
              <PlusCircle className="h-3.5 w-3.5" />
              ใหม่
            </button>
            <button
              type="button"
              onClick={loadSample}
              className="inline-flex items-center gap-1 rounded-md bg-slate-800 px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-700"
              title="โหลดโปรเจกต์ตัวอย่างสถานีสูบน้ำ 3 เฟส"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              ตัวอย่างปั๊มน้ำ
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1 rounded-md bg-slate-800 px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-700"
            >
              <FolderOpen className="h-3.5 w-3.5" />
              เปิด .json
            </button>
            <button
              type="button"
              onClick={exportProjectJson}
              className="inline-flex items-center gap-1 rounded-md bg-slate-800 px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-700"
            >
              <Save className="h-3.5 w-3.5" />
              บันทึก .json
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".json"
              onChange={handleFileChange}
              className="hidden"
            />

            <div className="mx-1 h-5 w-px bg-slate-700" />

            <button
              type="button"
              onClick={() => setActiveTab('report')}
              className="inline-flex items-center gap-1 rounded-md bg-sky-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-sky-500"
            >
              <Printer className="h-3.5 w-3.5" />
              PDF A4
            </button>
            <button
              type="button"
              disabled={exportingExcel}
              onClick={() => handleQuickExcel('formula')}
              className="inline-flex items-center gap-1 rounded-md bg-emerald-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-60"
              title="ส่งออก Excel แบบผูกสูตรคำนวณข้ามชีต"
            >
              <FileSpreadsheet className="h-3.5 w-3.5" />
              Excel สูตร
            </button>
            <button
              type="button"
              disabled={exportingExcel}
              onClick={() => handleQuickExcel('boq')}
              className="inline-flex items-center gap-1 rounded-md bg-teal-700 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-teal-600 disabled:opacity-60"
              title="ส่งออก Excel แบบรายงาน/BOQ"
            >
              <Download className="h-3.5 w-3.5" />
              Excel BOQ
            </button>
          </div>
        </div>
        {importMsg && (
          <div className="bg-rose-600 px-4 py-1.5 text-xs font-medium text-white flex justify-between">
            <span>{importMsg}</span>
            <button type="button" onClick={() => setImportMsg(null)} className="underline">
              ปิด
            </button>
          </div>
        )}
      </header>

      <div className="flex flex-1">
        {/* Left Navigation Sidebar */}
        <aside className="no-print w-64 shrink-0 border-r border-slate-200 bg-white">
          <div className="sticky top-[57px] flex h-[calc(100vh-57px)] flex-col overflow-y-auto p-3">
            <div className="mb-1.5 px-2 text-[11px] font-bold uppercase tracking-wider text-slate-400">
              โหมดโปรเจกต์เชื่อมระบบ
            </div>
            <nav className="space-y-1">
              {projectNav.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActiveTab(item.id)}
                    className={`flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs font-medium transition ${
                      active
                        ? 'bg-sky-50 font-semibold text-[#0F2744] ring-1 ring-sky-200'
                        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      <Icon className={`h-4 w-4 ${active ? 'text-sky-600' : 'text-slate-400'}`} />
                      {item.label}
                    </span>
                    {item.badge && (
                      <span className="rounded-full bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600 tabular-nums">
                        {item.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>

            <div className="my-4 border-t border-slate-100" />

            <div className="mb-1.5 px-2 text-[11px] font-bold uppercase tracking-wider text-slate-400">
              คำนวณด่วนแยกเดี่ยว (Quick)
            </div>
            <nav className="space-y-1">
              {quickNav.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActiveTab(item.id)}
                    className={`flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium transition ${
                      active
                        ? 'bg-amber-50 font-semibold text-amber-900 ring-1 ring-amber-200'
                        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                    }`}
                  >
                    <Icon className={`h-4 w-4 ${active ? 'text-amber-600' : 'text-slate-400'}`} />
                    {item.label}
                  </button>
                );
              })}
            </nav>

            {/* Live Compliance Pill Footer */}
            <div className="mt-auto pt-4">
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-2.5 text-xs">
                <div className="mb-1 font-semibold text-slate-700">สถานะตรวจสอบ วสท. 2564</div>
                <div className="flex items-center justify-between gap-1 text-[11px] tabular-nums">
                  <span className="text-emerald-700 font-semibold">
                    ผ่าน {solution.summaryCounts.pass}
                  </span>
                  <span className="text-amber-700 font-semibold">
                    เตือน {solution.summaryCounts.warn}
                  </span>
                  <span className="text-rose-700 font-semibold">
                    ไม่ผ่าน {solution.summaryCounts.fail}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </aside>

        {/* Main Workspace */}
        <main className="flex-1 overflow-x-hidden p-5">{children}</main>
      </div>
    </div>
  );
}
