import { describe, it, expect } from 'vitest';
import { estimateHydraulicPump, calculatePumpMotor } from '../../src/engine/motor';
import { calculateMcp } from '../../src/engine/mcp';
import { autoField, type McpInput, type PumpInput, type SystemConfig } from '../../src/types/project';

const SYS_400V: SystemConfig = {
  voltageLL: 400,
  voltageLN: 230,
  frequencyHz: 50,
  ambientAirC: 40,
  ambientGroundC: 30,
  branchMaxVdPercent: 2.0,
  feederMaxVdPercent: 3.0,
  totalMaxVdPercent: 5.0,
};

function makeBasePump(overrides: Partial<PumpInput> = {}): PumpInput {
  return {
    id: 'p1',
    tag: 'P-101',
    name: 'Raw Water Pump',
    ratedKw: 30,
    efficiency: 0.92,
    powerFactor: 0.87,
    flaSource: 'calculated',
    totalQty: 3,
    dutyQty: 2,
    starterType: 'STAR_DELTA',
    cableLengthM: 35,
    cableType: 'CV_XLPE',
    coreConfig: '1C',
    group: 'GROUP_2',
    groupingCount: 1,
    spacedOnTray: false,
    racewayType: 'EMT',
    breakerOverride: autoField(),
    cableSizeOverride: autoField(),
    parallelOverride: autoField(),
    groundOverride: autoField(),
    racewayOverride: autoField(),
    ...overrides,
  };
}

describe('Pump Hydraulic Estimator & Motor Starter Engine (EIT Ch. 6)', () => {
  it('estimates hydraulic power, shaft power, and next standard IEC motor kW', () => {
    const res = estimateHydraulicPump({
      flowValue: 100,
      flowUnit: 'm3h',
      headM: 40,
      fluidSg: 1.0,
      pumpEfficiency: 0.70,
      safetyMarginPercent: 15,
    });
    expect(res.hydraulicKw).toBeCloseTo(10.9, 1);
    expect(res.shaftKw).toBeCloseTo(15.57, 1);
    expect(res.requiredMotorKw).toBeCloseTo(17.91, 1);
    expect(res.recommendedStandardKw).toBe(18.5);
  });

  it('sizes a 7.5 kW DOL pump motor correctly', () => {
    const res = calculatePumpMotor(
      makeBasePump({
        id: 'dol1',
        tag: 'P-301',
        ratedKw: 7.5,
        efficiency: 0.89,
        powerFactor: 0.85,
        totalQty: 1,
        dutyQty: 1,
        starterType: 'DOL',
        coreConfig: '3C',
        group: 'GROUP_7',
        racewayType: 'CABLE_TRAY',
      }),
      SYS_400V
    );

    expect(res.flaA).toBeCloseTo(14.3, 0);
    expect(res.starterBom.kStart).toBe(6.5);
    expect(res.starterBom.contactorMainA).toBeGreaterThanOrEqual(res.flaA);
    expect(res.starterBom.overloadRangeText).toBeTruthy();
    expect(res.fieldCable.effectiveAmpacityA).toBeGreaterThanOrEqual(1.25 * res.flaA);
    expect(res.breakerAT).toBeLessThanOrEqual(res.eitMaxBreakerA);
    expect(res.status).toBe('pass');
  });

  it('sizes a 30 kW Star-Delta pump with 6-wire 0.58xFLA motor cables, Cg=0.80, KM/KD/KY & OLR', () => {
    const res = calculatePumpMotor(makeBasePump(), SYS_400V);

    expect(res.starterBom.kStart).toBe(2.5);
    expect(res.starterBom.contactorMainA).toBeGreaterThanOrEqual(0.58 * res.flaA);
    expect(res.starterBom.contactorDeltaA).toBeGreaterThanOrEqual(0.58 * res.flaA);
    expect(res.starterBom.contactorStarA).toBeGreaterThanOrEqual(0.33 * res.flaA);
    expect(res.starterBom.internalLineWireMm2).toBeGreaterThanOrEqual(16);
    // 6-wire Star-Delta branch applies Cg for at least 2 circuits in same conduit
    expect(res.fieldCable.cg).toBeLessThanOrEqual(0.8);
    expect(res.fieldCable.cableSpecText).toContain('6-1C');
    expect(res.fieldRaceway.totalWireCount).toBe(7); // 6 phase + 1 ground
  });

  it('sizes a 22 kW Soft Starter pump with rated current and optional bypass contactor', () => {
    const res = calculatePumpMotor(
      makeBasePump({
        ratedKw: 22,
        efficiency: 0.92,
        powerFactor: 0.86,
        totalQty: 1,
        dutyQty: 1,
        starterType: 'SOFT_STARTER',
        heavyDutyStart: true,
        includeBypassContactor: true,
        coreConfig: '3C',
      }),
      SYS_400V
    );

    expect(res.starterBom.kStart).toBe(3.5);
    expect(res.starterBom.softStarterRatingA).toBeGreaterThanOrEqual(1.15 * res.flaA);
    expect(res.starterBom.bypassContactorA).toBeGreaterThanOrEqual(res.flaA);
    expect(res.status).toBe('pass');
  });

  it('sizes a 15 kW VFD/VSD pump with line-side PF 0.95, 1.08xFLA input current, and >50m dV/dt warning', () => {
    const res = calculatePumpMotor(
      makeBasePump({
        ratedKw: 15,
        efficiency: 0.91,
        powerFactor: 0.86,
        totalQty: 3,
        dutyQty: 2,
        starterType: 'VFD_VSD',
        cableLengthM: 65,
        coreConfig: '3C',
        group: 'GROUP_7',
        racewayType: 'CABLE_TRAY',
      }),
      SYS_400V
    );

    expect(res.starterBom.kStart).toBe(1.2);
    expect(res.effectiveLinePf).toBeCloseTo(0.95, 2);
    expect(res.lineInputCurrentA).toBeCloseTo(res.flaA * 1.08, 1);
    expect(res.starterBom.dvDtFilterWarning).toBe(true);
    expect(res.starterBom.lineReactorRecommended).toBe(true);
    expect(res.issues.some((i) => i.level === 'warn' && i.message.includes('dV/dt'))).toBe(true);
  });
});

describe('MCP Multi-Motor Aggregation Engine (EIT Ch. 6)', () => {
  it('sums Duty pumps only (2 Duty + 1 Standby) and applies EIT 1.25x largest motor rule', () => {
    const mcp: McpInput = {
      id: 'mcp1',
      tag: 'MCP-1',
      name: 'Raw Water MCP',
      allRunningOverride: false,
      auxLoadKva: 1.0,
      auxPf: 0.85,
      pumps: [makeBasePump({ totalQty: 3, dutyQty: 2 })],
      feederLengthM: 25,
      feederCableType: 'CV_XLPE',
      feederCoreConfig: '4C',
      feederGroup: 'GROUP_7',
      feederGroupingCount: 1,
      feederSpacedOnTray: false,
      feederRacewayType: 'CABLE_TRAY',
      mainBreakerOverride: autoField(),
      busbarOverride: autoField(),
      feederCableOverride: autoField(),
      feederParallelOverride: autoField(),
      feederGroundOverride: autoField(),
      feederRacewayOverride: autoField(),
    };

    const res = calculateMcp(mcp, SYS_400V);
    const p = res.pumps[0];
    expect(p.dutyQty).toBe(2);
    expect(p.standbyQty).toBe(1);
    // 2 duty pumps running, 1 standby excluded from running current
    const expectedDesign = 1.25 * p.lineInputCurrentA + p.lineInputCurrentA + 1.25 * res.auxCurrentA;
    expect(res.eitDesignAmpacityA).toBeCloseTo(expectedDesign, 1);
    expect(res.mainBreakerAT).toBeGreaterThanOrEqual(res.eitDesignAmpacityA);
    expect(res.busbar.ampacityA).toBeGreaterThanOrEqual(res.mainBreakerAT);
    expect(res.feederCable.effectiveAmpacityA).toBeGreaterThanOrEqual(res.mainBreakerAT);
  });

  it('handles zero-duty (all standby) and zero-aux MCP without NaN or Infinity (Review Focus #3)', () => {
    const mcp: McpInput = {
      id: 'mcp-empty',
      tag: 'MCP-STBY',
      name: 'Standby Only MCP',
      allRunningOverride: false,
      auxLoadKva: 0,
      auxPf: 0.85,
      pumps: [makeBasePump({ totalQty: 2, dutyQty: 0 })],
      feederLengthM: 20,
      feederCableType: 'CV_XLPE',
      feederCoreConfig: '4C',
      feederGroup: 'GROUP_2',
      feederGroupingCount: 1,
      feederSpacedOnTray: false,
      feederRacewayType: 'EMT',
      mainBreakerOverride: autoField(),
      busbarOverride: autoField(),
      feederCableOverride: autoField(),
      feederParallelOverride: autoField(),
      feederGroundOverride: autoField(),
      feederRacewayOverride: autoField(),
    };

    const res = calculateMcp(mcp, SYS_400V);
    expect(Number.isFinite(res.runningCurrentA)).toBe(true);
    expect(res.runningCurrentA).toBe(0);
    expect(res.runningPf).toBe(1.0);
    expect(Number.isFinite(res.feederCable.vdPercent)).toBe(true);
  });
});
