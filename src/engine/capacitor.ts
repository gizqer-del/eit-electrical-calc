import type {
  CapacitorCalcResult,
  CapacitorConfig,
  ComplianceIssue,
  ComplianceStatus,
  SystemConfig,
} from '../types/project';
import { selectNextStandardBreakerAT } from './eitTables';
import { calculateCable } from './cable';

function worstStatus(issues: ComplianceIssue[]): ComplianceStatus {
  if (issues.some((i) => i.level === 'fail')) return 'fail';
  if (issues.some((i) => i.level === 'warn')) return 'warn';
  return 'pass';
}

export interface CapacitorCalcInput {
  config: CapacitorConfig;
  sys: SystemConfig;
  demandKw: number;
  actualPf: number;
  vfdDutyKva: number;
  referenceCapacityKva: number; // Transformer kVA (or MDB Demand kVA in DIRECT_LV)
}

export function calculateCapacitorBank(input: CapacitorCalcInput): CapacitorCalcResult {
  const { config, sys, demandKw, actualPf, vfdDutyKva, referenceCapacityKva } = input;
  const issues: ComplianceIssue[] = [];
  const scope = 'Capacitor Bank';

  const safePf1 = Math.min(1.0, Math.max(0.4, actualPf || 1.0));
  const safePf2 = Math.min(0.99, Math.max(0.85, config.targetPf || 0.95));
  const peaMeaPenaltyRisk = demandKw > 0 && safePf1 < 0.85;

  if (peaMeaPenaltyRisk) {
    issues.push({
      id: 'cap-pea-penalty-warn',
      level: 'warn',
      scope,
      message: `ค่า Power Factor เดิม (${safePf1.toFixed(2)}) ต่ำกว่า 0.85 — มีความเสี่ยงถูกเรียกเก็บค่าปรับ Power Factor จาก กฟภ./กฟน.`,
      eitRef: 'ข้อกำหนดค่าตัวประกอบกำลังไฟฟ้า กฟภ./กฟน. (PF ≥ 0.85)',
    });
  }

  // Q_c = P * (tan(acos(pf1)) - tan(acos(pf2))), clamped >= 0
  const tan1 = Math.tan(Math.acos(safePf1));
  const tan2 = Math.tan(Math.acos(safePf2));
  const rawRequiredKvar =
    demandKw > 0 && safePf1 < safePf2 ? demandKw * (tan1 - tan2) : 0;
  const requiredKvar = Number(Math.max(0, rawRequiredKvar).toFixed(1));

  const stepSize = Math.max(5, config.stepSizeKvar || 25);
  const autoKvar =
    requiredKvar > 0 ? Math.ceil(requiredKvar / stepSize) * stepSize : 0;

  const selectedKvar = !config.enabled
    ? 0
    : config.kvarOverride.mode === 'manual' && config.kvarOverride.manualValue !== undefined
      ? Math.max(0, config.kvarOverride.manualValue)
      : autoKvar;

  const stepCount = selectedKvar > 0 ? Math.max(1, Math.round(selectedKvar / stepSize)) : 0;
  const stepsLabel =
    selectedKvar > 0 ? `${stepCount} Steps x ${stepSize} kVAR = ${selectedKvar} kVAR` : 'ไม่ต้องติดตั้ง (0 kVAR)';

  // EIT Capacitor Bank sizing: I_c = Q_c / (sqrt(3) * V_LL), CB & Cable >= 1.35 * I_c
  const ratedCurrentA =
    selectedKvar > 0 && sys.voltageLL > 0
      ? Number(((selectedKvar * 1000) / (Math.sqrt(3) * sys.voltageLL)).toFixed(2))
      : 0;
  const designCurrentA = Number((1.35 * ratedCurrentA).toFixed(2));
  const breakerAT = selectedKvar > 0 ? selectNextStandardBreakerAT(Math.max(16, designCurrentA)) : 0;

  const ambientC =
    config.group === 'GROUP_5' || config.group === 'GROUP_6'
      ? sys.ambientGroundC
      : sys.ambientAirC;

  const cable = calculateCable({
    scope: 'สายป้อน Capacitor Bank',
    designCurrentA: Math.max(designCurrentA, breakerAT),
    loadCurrentA: ratedCurrentA,
    breakerAT: Math.max(16, breakerAT),
    isMotorBranch: false,
    phase: '3P',
    voltageLL: sys.voltageLL,
    voltageLN: sys.voltageLN,
    powerFactor: 1.0,
    lengthM: config.cableLengthM,
    cableType: config.cableType,
    coreConfig: config.cableType === 'IEC01_THW' ? '1C' : '3C',
    group: config.group,
    ambientC,
    groupingCount: 1,
    maxVdPercent: 1.5,
  });

  if (selectedKvar > 0) {
    issues.push(...cable.issues);
  }

  // VFD Harmonic Share & 7% Detuned Reactor Check
  const vfdSharePercent =
    referenceCapacityKva > 0
      ? Number(((vfdDutyKva / referenceCapacityKva) * 100).toFixed(1))
      : 0;
  const threshold = config.vfdHarmonicThresholdPercent || 15;
  const detunedReactorRecommended = selectedKvar > 0 && vfdSharePercent > threshold;
  const detunedReactorNote = detunedReactorRecommended
    ? `สัดส่วนโหลด VFD/VSD = ${vfdSharePercent}% (> ${threshold}%) — แนะนำติดตั้ง 7% Detuned Reactor (189 Hz) ร่วมกับ Capacitor พิกัด 440V/480V เพื่อป้องกัน Harmonic Resonance`
    : vfdDutyKva > 0
      ? `สัดส่วนโหลด VFD/VSD = ${vfdSharePercent}% (≤ ${threshold}%) — สามารถใช้ชุด Capacitor มาตรฐานได้ (หรือพิจารณา Detuned Reactor 7% หากมี VFD เพิ่มเติมในอนาคต)`
      : 'ไม่มีโหลด VFD/VSD — ใช้ชุด Capacitor Bank มาตรฐานได้';

  if (detunedReactorRecommended) {
    issues.push({
      id: 'cap-detuned-reactor-warn',
      level: 'warn',
      scope,
      message: detunedReactorNote,
      eitRef: 'แนวทางออกแบบ Capacitor Bank ที่มีโหลด VFD (Detuned 7% / 189 Hz)',
    });
  }

  // Projected PF after installing selectedKvar
  let projectedPfAfterCap = safePf1;
  if (demandKw > 0 && selectedKvar > 0) {
    const qBefore = demandKw * tan1;
    const qAfter = Math.max(0, qBefore - selectedKvar);
    const sAfter = Math.sqrt(demandKw * demandKw + qAfter * qAfter);
    projectedPfAfterCap = sAfter > 0 ? Number(Math.min(1, demandKw / sAfter).toFixed(3)) : 1.0;

    if (selectedKvar > qBefore * 1.05) {
      issues.push({
        id: 'cap-overcomp-warn',
        level: 'warn',
        scope,
        message: `ขนาด Capacitor Bank (${selectedKvar} kVAR) สูงกว่าค่า Reactive Power รวม (${qBefore.toFixed(1)} kVAR) — เสี่ยงเกิด Leading PF`,
        eitRef: 'มาตรฐานควบคุม PF (ป้องกัน Leading PF)',
      });
    }
  }

  return {
    enabled: config.enabled,
    actualPf: Number(safePf1.toFixed(3)),
    targetPf: safePf2,
    peaMeaPenaltyRisk,
    requiredKvar,
    selectedKvar,
    autoKvar,
    stepSizeKvar: stepSize,
    stepCount,
    stepsLabel,
    ratedCurrentA,
    designCurrentA,
    breakerAT,
    cable,
    vfdSharePercent,
    detunedReactorRecommended,
    detunedReactorNote,
    projectedPfAfterCap,
    status: worstStatus(issues),
    issues,
  };
}
