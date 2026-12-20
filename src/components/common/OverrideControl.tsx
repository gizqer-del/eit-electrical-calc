import type { OverrideField } from '../../types/project';

interface OptionItem<T> {
  value: T;
  label: string;
}

interface OverrideControlProps<T extends string | number> {
  label?: string;
  field: OverrideField<T>;
  autoValue: T;
  autoLabel?: string;
  options: Array<OptionItem<T>>;
  onChange: (next: OverrideField<T>) => void;
  compact?: boolean;
}

export function OverrideControl<T extends string | number>({
  label,
  field,
  autoValue,
  autoLabel,
  options,
  onChange,
  compact = false,
}: OverrideControlProps<T>) {
  const isManual = field.mode === 'manual';
  const currentValue = isManual && field.manualValue !== undefined ? field.manualValue : autoValue;

  return (
    <div className={compact ? 'flex items-center gap-1' : 'space-y-1'}>
      {label && (
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-medium text-slate-600">{label}</span>
          <button
            type="button"
            onClick={() =>
              onChange(
                isManual
                  ? { mode: 'auto' }
                  : { mode: 'manual', manualValue: autoValue }
              )
            }
            className={`rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide transition ${
              isManual
                ? 'bg-amber-100 text-amber-800 ring-1 ring-amber-300 hover:bg-amber-200'
                : 'bg-sky-100 text-sky-800 ring-1 ring-sky-200 hover:bg-sky-200'
            }`}
            title={isManual ? 'คลิกเพื่อกลับเป็นคำนวณอัตโนมัติ (Auto)' : 'คลิกเพื่อปรับค่าเอง (Manual)'}
          >
            {isManual ? 'Manual' : 'Auto'}
          </button>
        </div>
      )}

      <div className="flex items-center gap-1">
        {!label && (
          <button
            type="button"
            onClick={() =>
              onChange(
                isManual
                  ? { mode: 'auto' }
                  : { mode: 'manual', manualValue: autoValue }
              )
            }
            className={`shrink-0 rounded px-1.5 py-1 text-[10px] font-semibold uppercase ${
              isManual
                ? 'bg-amber-100 text-amber-800 ring-1 ring-amber-300'
                : 'bg-sky-50 text-sky-700 ring-1 ring-sky-200'
            }`}
            title={isManual ? 'กำลังกำหนดเอง — คลิกกลับ Auto' : 'กำลังคำนวณ Auto — คลิกปรับเอง'}
          >
            {isManual ? 'M' : 'A'}
          </button>
        )}

        <select
          value={String(currentValue)}
          onChange={(e) => {
            const raw = e.target.value;
            const matched = options.find((o) => String(o.value) === raw);
            if (matched) {
              onChange({ mode: 'manual', manualValue: matched.value });
            }
          }}
          className={`w-full rounded border px-2 py-1 text-xs tabular-nums focus:outline-none focus:ring-2 focus:ring-sky-500 ${
            isManual
              ? 'border-amber-400 bg-amber-50/60 font-semibold text-slate-900'
              : 'border-slate-300 bg-white text-slate-800'
          }`}
        >
          {options.map((opt) => (
            <option key={String(opt.value)} value={String(opt.value)}>
              {opt.label}
              {!isManual && String(opt.value) === String(autoValue)
                ? ` (${autoLabel ?? 'Auto'})`
                : ''}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}
