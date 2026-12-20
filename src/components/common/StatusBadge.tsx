import { CheckCircle2, AlertTriangle, XCircle } from 'lucide-react';
import type { ComplianceStatus } from '../../types/project';

export function StatusBadge({
  status,
  compact = false,
}: {
  status: ComplianceStatus;
  compact?: boolean;
}) {
  if (status === 'pass') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-700 ring-1 ring-emerald-200">
        <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
        {compact ? 'ผ่าน' : 'ผ่านเกณฑ์ วสท.'}
      </span>
    );
  }
  if (status === 'warn') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-800 ring-1 ring-amber-200">
        <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
        {compact ? 'เตือน' : 'คำเตือน'}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2 py-0.5 text-xs font-medium text-rose-700 ring-1 ring-rose-200">
      <XCircle className="h-3.5 w-3.5 shrink-0" />
      {compact ? 'ไม่ผ่าน' : 'ไม่ผ่านเกณฑ์'}
    </span>
  );
}
