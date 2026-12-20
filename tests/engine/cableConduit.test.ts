import { describe, it, expect } from 'vitest';
import { calculateCable } from '../../src/engine/cable';
import {
  calculateConduit,
  calculateWireway,
  calculateCableTray,
  calculateRaceway,
} from '../../src/engine/conduit';
import { autoField, manualField } from '../../src/types/project';

describe('Cable Sizing & Voltage Drop Engine (EIT 2564)', () => {
  it('sizes a 3-phase motor branch cable (CV_XLPE 3C GROUP_7) passing ampacity and VD <= 2%', () => {
    const res = calculateCable({
      scope: 'P-101',
      designCurrentA: 1.25 * 55,
      loadCurrentA: 55,
      breakerAT: 100,
      isMotorBranch: true,
      phase: '3P',
      voltageLL: 400,
      voltageLN: 230,
      powerFactor: 0.87,
      lengthM: 30,
      cableType: 'CV_XLPE',
      coreConfig: '3C',
      group: 'GROUP_7',
      ambientC: 40,
      groupingCount: 1,
      spacedOnTray: false,
      maxVdPercent: 2.0,
      sizeOverride: autoField(),
      parallelOverride: autoField(),
    });

    expect(res.status).toBe('pass');
    expect(res.effectiveAmpacityA).toBeGreaterThanOrEqual(1.25 * 55);
    expect(res.vdPercent).toBeLessThanOrEqual(2.0);
    expect(res.groundSizeMm2).toBe(10); // EIT Table 4-2 for 100A CB
    expect(res.eitRef).toContain('5-31');
  });

  it('auto-upsizes cable for Voltage Drop on a long feeder and sets upsizedForVd = true', () => {
    const res = calculateCable({
      scope: 'Long Pump',
      designCurrentA: 50,
      loadCurrentA: 40,
      breakerAT: 63,
      isMotorBranch: true,
      phase: '3P',
      voltageLL: 400,
      voltageLN: 230,
      powerFactor: 0.85,
      lengthM: 180,
      cableType: 'CV_XLPE',
      coreConfig: '3C',
      group: 'GROUP_2',
      ambientC: 40,
      groupingCount: 1,
      maxVdPercent: 2.0,
    });

    expect(res.status).toBe('pass');
    expect(res.upsizedForVd).toBe(true);
    expect(res.vdPercent).toBeLessThanOrEqual(2.0);
    expect(res.sizeMm2).toBeGreaterThan(10);
  });

  it('rejects IEC01_THW in underground GROUP_5 and GROUP_6 per EIT 2564 (Review Focus #1)', () => {
    const res = calculateCable({
      scope: 'Underground Pump',
      designCurrentA: 35,
      loadCurrentA: 28,
      breakerAT: 50,
      isMotorBranch: true,
      phase: '3P',
      voltageLL: 400,
      voltageLN: 230,
      powerFactor: 0.85,
      lengthM: 25,
      cableType: 'IEC01_THW',
      coreConfig: '1C',
      group: 'GROUP_5',
      ambientC: 30,
      groupingCount: 1,
      maxVdPercent: 2.0,
    });

    expect(res.status).toBe('fail');
    expect(res.issues.some((i) => i.level === 'fail' && i.message.includes('ห้ามใช้สาย IEC 01'))).toBe(true);
  });

  it('propagates manual undersized cable override into VD and flags fail (Review Focus #2)', () => {
    const res = calculateCable({
      scope: 'MDB->MCP1',
      designCurrentA: 100,
      loadCurrentA: 90,
      breakerAT: 125,
      isMotorBranch: false,
      phase: '3P',
      voltageLL: 400,
      voltageLN: 230,
      powerFactor: 0.85,
      lengthM: 50,
      cableType: 'CV_XLPE',
      coreConfig: '4C',
      group: 'GROUP_2',
      ambientC: 40,
      groupingCount: 1,
      maxVdPercent: 3.0,
      sizeOverride: manualField(4),
      parallelOverride: manualField(1),
    });

    expect(res.sizeMm2).toBe(4);
    expect(res.status).toBe('fail');
    expect(res.vdPercent).toBeGreaterThan(5.0);
    expect(res.issues.filter((i) => i.level === 'fail').length).toBeGreaterThanOrEqual(2);
  });

  it('auto-selects parallel runs for high current main feeders (> 240 mm2 threshold)', () => {
    const res = calculateCable({
      scope: 'MDB Incoming',
      designCurrentA: 720,
      loadCurrentA: 600,
      breakerAT: 800,
      isMotorBranch: false,
      phase: '3P',
      voltageLL: 400,
      voltageLN: 230,
      powerFactor: 0.85,
      lengthM: 20,
      cableType: 'CV_XLPE',
      coreConfig: '1C',
      group: 'GROUP_7',
      ambientC: 40,
      groupingCount: 1,
      spacedOnTray: true,
      maxVdPercent: 1.5,
    });

    expect(res.status).toBe('pass');
    expect(res.parallelRuns).toBeGreaterThanOrEqual(2);
    expect(res.effectiveAmpacityA).toBeGreaterThanOrEqual(800);
  });
});

describe('Conduit, Wireway & Cable Tray Engine (EIT 2564)', () => {
  it('enforces 53% (1 wire), 31% (2 wires), and 40% (3+ wires) conduit fill limits', () => {
    const one = calculateConduit({
      scope: '1W',
      conduitType: 'EMT',
      wires: [{ cableType: 'IEC01_THW', coreConfig: '1C', sizeMm2: 16, count: 1 }],
    });
    expect(one.maxAllowedFillPercent).toBe(53);
    expect(one.status).toBe('pass');

    const two = calculateConduit({
      scope: '2W',
      conduitType: 'EMT',
      wires: [{ cableType: 'IEC01_THW', coreConfig: '1C', sizeMm2: 16, count: 2 }],
    });
    expect(two.maxAllowedFillPercent).toBe(31);
    expect(two.status).toBe('pass');

    // Star-Delta 6x16mm2 + 1x10mm2 G
    const sd = calculateConduit({
      scope: 'StarDelta',
      conduitType: 'PVC',
      wires: [
        { cableType: 'IEC01_THW', coreConfig: '1C', sizeMm2: 16, count: 6 },
        { cableType: 'IEC01_THW', coreConfig: '1C', sizeMm2: 10, count: 1 },
      ],
    });
    expect(sd.maxAllowedFillPercent).toBe(40);
    expect(sd.fillPercent).toBeLessThanOrEqual(40);
    expect(sd.status).toBe('pass');
  });

  it('flags fail when manual conduit override exceeds 40% fill', () => {
    const res = calculateConduit({
      scope: 'Undersized',
      conduitType: 'PVC',
      wires: [{ cableType: 'IEC01_THW', coreConfig: '1C', sizeMm2: 35, count: 4 }],
      sizeOverride: manualField('3/4" (20mm)'),
    });
    expect(res.status).toBe('fail');
    expect(res.fillPercent).toBeGreaterThan(40);
  });

  it('enforces 20% wireway fill limit and warns when >30 current-carrying conductors', () => {
    const ww = calculateWireway({
      scope: 'WW',
      wires: [{ cableType: 'IEC01_THW', coreConfig: '1C', sizeMm2: 4, count: 36 }],
    });
    expect(ww.maxAllowedFillPercent).toBe(20);
    expect(ww.fillPercent).toBeLessThanOrEqual(20);
    expect(ww.status).toBe('warn');
    expect(ww.issues.some((i) => i.message.includes('30'))).toBe(true);
  });

  it('sizes cable tray width with 25% spare and dispatches via calculateRaceway', () => {
    const tray = calculateCableTray({
      scope: 'MDB Tray',
      wires: [{ cableType: 'CV_XLPE', coreConfig: '1C', sizeMm2: 240, count: 8 }],
      spaced: false,
      sparePercent: 25,
    });
    expect(tray.status).toBe('pass');
    expect(Number(tray.recommendedSize.replace(/\D/g, ''))).toBeGreaterThanOrEqual(300);

    const viaDispatcher = calculateRaceway({
      scope: 'Dispatch',
      racewayType: 'CABLE_TRAY',
      wires: [{ cableType: 'CV_XLPE', coreConfig: '3C', sizeMm2: 35, count: 2 }],
    });
    expect(viaDispatcher.racewayType).toBe('CABLE_TRAY');
    expect(viaDispatcher.status).toBe('pass');
  });
});
