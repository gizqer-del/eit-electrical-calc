import { useState } from 'react';
import { Download, FileSpreadsheet, Printer } from 'lucide-react';
import { useProject } from '../../state/ProjectContext';
import { downloadExcelWorkbook } from '../../export/excelExport';
import { Card } from '../common/Card';
import { PrintReportA4, type ReportSectionFlags } from './PrintReportA4';

export function ReportExportView() {
  const { project, solution } = useProject();
  const [exporting, setExporting] = useState<'boq' | 'formula' | null>(null);
  const [sections, setSections] = useState<ReportSectionFlags>({
    coverAndSld: true,
    transformerIscCap: true,
    mdbBusbar: true,
    mcpPumps: true,
    masterCables: true,
    lighting: true,
  });

  const handleExcel = async (mode: 'boq' | 'formula') => {
    try {
      setExporting(mode);
      await downloadExcelWorkbook(project, solution, mode);
    } finally {
      setExporting(null);
    }
  };

  const toggle = (key: keyof ReportSectionFlags) => {
    setSections((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  return (
    <div className="space-y-5">
      <div className="no-print">
        <Card
          title="ส่งออกรายงานรายการคำนวณ (PDF A4 & Excel .xlsx ทั้ง 2 โหมด)"
          subtitle="เลือกหัวข้อที่ต้องการพิมพ์ลงเอกสาร PDF A4 หรือดาวน์โหลดไฟล์ Excel เพื่อนำไปทำ BOQ / แก้ไขสูตรต่อ"
        >
          <div className="flex flex-wrap items-center gap-3 pb-4 border-b border-slate-100">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-2 rounded-lg bg-[#0F2744] px-4 py-2.5 text-xs font-bold text-white shadow-xs hover:bg-slate-800"
            >
              <Printer className="h-4 w-4" />
              พิมพ์ / บันทึกเป็น PDF (A4 ภาษาไทย)
            </button>
            <button
              type="button"
              disabled={exporting !== null}
              onClick={() => handleExcel('formula')}
              className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-xs font-bold text-white shadow-xs hover:bg-emerald-500 disabled:opacity-60"
            >
              <FileSpreadsheet className="h-4 w-4" />
              {exporting === 'formula' ? 'กำลังสร้างไฟล์...' : 'ส่งออก Excel — ผูกสูตรคำนวณข้ามชีต (.xlsx)'}
            </button>
            <button
              type="button"
              disabled={exporting !== null}
              onClick={() => handleExcel('boq')}
              className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-4 py-2.5 text-xs font-bold text-white shadow-xs hover:bg-teal-600 disabled:opacity-60"
            >
              <Download className="h-4 w-4" />
              {exporting === 'boq' ? 'กำลังสร้างไฟล์...' : 'ส่งออก Excel — รายงาน / BOQ (.xlsx)'}
            </button>
          </div>

          <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-xs text-slate-700">
            <span className="font-semibold text-slate-500">หัวข้อในเอกสาร PDF:</span>
            {(
              [
                ['coverAndSld', '1. หน้าปก & Single-Line'],
                ['transformerIscCap', '2. หม้อแปลง, Isc & Cap Bank'],
                ['mdbBusbar', '3. ตู้ MDB & บัสบาร์'],
                ['mcpPumps', '4. ตู้ MCP & ปั๊มน้ำ'],
                ['masterCables', '5. ตารางสายไฟ & ท่อรวม'],
                ['lighting', '6. ระบบแสงสว่าง'],
              ] as Array<[keyof ReportSectionFlags, string]>
            ).map(([k, label]) => (
              <label key={k} className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={sections[k]}
                  onChange={() => toggle(k)}
                />
                {label}
              </label>
            ))}
          </div>
        </Card>
      </div>

      {/* Live A4 Print Sheet */}
      <PrintReportA4 project={project} solution={solution} sections={sections} />
    </div>
  );
}
