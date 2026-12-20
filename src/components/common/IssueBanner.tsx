import { AlertTriangle, XCircle } from 'lucide-react';
import type { ComplianceIssue } from '../../types/project';

export function IssueBanner({ issues }: { issues: ComplianceIssue[] }) {
  if (!issues || issues.length === 0) return null;
  return (
    <div className="mt-3 space-y-1.5">
      {issues.map((issue) => (
        <div
          key={issue.id}
          className={`flex items-start gap-2 rounded-lg border px-3 py-2 text-xs ${
            issue.level === 'fail'
              ? 'border-rose-200 bg-rose-50 text-rose-900'
              : 'border-amber-200 bg-amber-50 text-amber-950'
          }`}
        >
          {issue.level === 'fail' ? (
            <XCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-600" />
          ) : (
            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" />
          )}
          <div>
            <span className="font-semibold">{issue.message}</span>
            {issue.eitRef && (
              <span className="ml-1.5 text-[11px] opacity-75">[{issue.eitRef}]</span>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}
