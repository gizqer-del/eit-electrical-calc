import { useState } from 'react';
import { Search } from 'lucide-react';
import { useProject } from '../../state/ProjectContext';
import type { ComplianceStatus } from '../../types/project';
import { Card } from '../common/Card';
import { StatusBadge } from '../common/StatusBadge';

export function MasterCableScheduleView() {
  const { solution } = useProject();
  const [query, setQuery] = useState('');
  const [filterStatus, setFilterStatus] = useState<'all' | ComplianceStatus>('all');

  const rows = solution.masterCableSchedule.filter((r) => {
    if (filterStatus !== 'all' && r.status !== filterStatus) return false;
    if (!query.trim()) return true;
    const q = query.toLowerCase();
    return (
      r.circuitTag.toLowerCase().includes(q) ||
      r.from.toLowerCase().includes(q) ||
      r.to.toLowerCase().includes(q) ||
      r.description.toLowerCase().includes(q) ||
      r.cableSpecText.toLowerCase().includes(q)
    );
  });

  return (
    <Card
      title={`ตารางสายไฟฟ้า สายดิน และท่อร้อยสายรวมทั้งโครงการ (${rows.length} วงจร)`}
      subtitle="อัปเดตอัตโนมัติจากหน้า MDB, Capacitor Bank, MCP และเครื่องสูบน้ำทุกตัว พร้อมอ้างอิงตาราง วสท. 2564"
      action={
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
            <input
              type="text"
              placeholder="ค้นหา Tag / สาย / ตู้..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="rounded-md border border-slate-300 pl-8 pr-3 py-1.5 text-xs focus:border-sky-500 focus:outline-none"
            />
          </div>
          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value as 'all' | ComplianceStatus)}
            className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
          >
            <option value="all">สถานะทั้งหมด</option>
            <option value="pass">ผ่านเกณฑ์ วสท.</option>
            <option value="warn">คำเตือน</option>
            <option value="fail">ไม่ผ่านเกณฑ์</option>
          </select>
        </div>
      }
    >
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-xs tabular-nums">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50 text-left text-slate-600">
              <th className="px-2.5 py-2">Tag</th>
              <th className="px-2.5 py-2">ต้นทาง → ปลายทาง</th>
              <th className="px-2.5 py-2">รายละเอียด</th>
              <th className="px-2.5 py-2 text-right">I_load / I_des (A)</th>
              <th className="px-2.5 py-2">Breaker</th>
              <th className="px-2.5 py-2">สายไฟฟ้า + สายดิน (วสท. 2564)</th>
              <th className="px-2.5 py-2 text-right">ระยะ (m)</th>
              <th className="px-2.5 py-2">ท่อร้อยสาย / รางสาย</th>
              <th className="px-2.5 py-2 text-right">VD (%)</th>
              <th className="px-2.5 py-2">สถานะ</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.map((r) => (
              <tr key={r.id} className="hover:bg-slate-50">
                <td className="px-2.5 py-2 font-bold text-[#0F2744] whitespace-nowrap">{r.circuitTag}</td>
                <td className="px-2.5 py-2">
                  <div className="font-medium text-slate-900">{r.from}</div>
                  <div className="text-[11px] text-slate-500">→ {r.to}</div>
                </td>
                <td className="px-2.5 py-2">
                  <div>{r.description}</div>
                  <div className="text-[10px] text-slate-400">{r.eitRef}</div>
                </td>
                <td className="px-2.5 py-2 text-right whitespace-nowrap">
                  <div>{r.loadCurrentA.toFixed(1)} A</div>
                  <div className="text-[11px] text-slate-500">Des {r.designCurrentA.toFixed(1)} A</div>
                </td>
                <td className="px-2.5 py-2 whitespace-nowrap font-medium">{r.breakerText}</td>
                <td className="px-2.5 py-2 font-semibold text-slate-900">{r.cableSpecText}</td>
                <td className="px-2.5 py-2 text-right">{r.lengthM}</td>
                <td className="px-2.5 py-2">
                  <div>{r.racewayText}</div>
                  <div className="text-[10px] text-slate-400">{r.groupLabel.split('—')[0]}</div>
                </td>
                <td className="px-2.5 py-2 text-right font-semibold">
                  {r.vdPercent.toFixed(2)}%
                </td>
                <td className="px-2.5 py-2"><StatusBadge status={r.status} compact /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}
