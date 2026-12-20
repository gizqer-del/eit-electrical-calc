import { describe, it, expect } from 'vitest';
import {
  STANDARD_WIRE_SIZES,
  STANDARD_BREAKER_AT,
  STANDARD_TX_KVA,
  COPPER_BUSBAR_CATALOG,
  MOTOR_KW_CATALOG,
  getCableAmpacity,
  getAmbientFactorCa,
  getGroupingFactorCg,
  getCableImpedance,
  getCableOuterDiameter,
  getGroundWireSizeEit,
  getLightingUF,
} from '../../src/engine/eitTables';
import type { CableType, CoreConfig, InstallationGroup } from '../../src/types/project';

describe('EIT 2564 Lookup Tables', () => {
  it('provides 18 standard IEC copper wire sizes from 1.5 to 500 mm2', () => {
    expect(STANDARD_WIRE_SIZES).toHaveLength(18);
    expect(STANDARD_WIRE_SIZES[0]).toBe(1.5);
    expect(STANDARD_WIRE_SIZES[STANDARD_WIRE_SIZES.length - 1]).toBe(500);
  });

  it('returns valid EIT 2564 Table 5-20 ampacity for IEC01_THW 1C in GROUP_2 (3-cond 40C)', () => {
    const res = getCableAmpacity('IEC01_THW', '1C', 'GROUP_2', 16);
    expect(res.ampacity).not.toBeNull();
    expect(res.ampacity!).toBeGreaterThanOrEqual(56);
    expect(res.ampacity!).toBeLessThanOrEqual(61);
    expect(res.eitTableRef).toContain('5-20');
  });

  it('disallows IEC01_THW in underground GROUP_5 and GROUP_6 per EIT 2564', () => {
    const g5 = getCableAmpacity('IEC01_THW', '1C', 'GROUP_5', 16);
    const g6 = getCableAmpacity('IEC01_THW', '1C', 'GROUP_6', 16);
    expect(g5.ampacity).toBeNull();
    expect(g5.disallowedReason).toBeTruthy();
    expect(g6.ampacity).toBeNull();
    expect(g6.disallowedReason).toBeTruthy();
  });

  it('gives higher ampacity for 90C CV_XLPE than 70C NYY on cable tray GROUP_7', () => {
    const xlpe = getCableAmpacity('CV_XLPE', '3C', 'GROUP_7', 35);
    const nyy = getCableAmpacity('NYY', '3C', 'GROUP_7', 35);
    expect(xlpe.ampacity).not.toBeNull();
    expect(nyy.ampacity).not.toBeNull();
    expect(xlpe.ampacity!).toBeGreaterThan(nyy.ampacity!);
  });

  it('has strictly increasing ampacity with wire size for all valid cable/core/group combos', () => {
    const combos: Array<[CableType, CoreConfig, InstallationGroup]> = [
      ['IEC01_THW', '1C', 'GROUP_2'],
      ['IEC01_THW', '1C', 'GROUP_7'],
      ['NYY', '1C', 'GROUP_2'],
      ['NYY', '3C', 'GROUP_5'],
      ['NYY', '4C', 'GROUP_6'],
      ['NYY', '3C', 'GROUP_7'],
      ['CV_XLPE', '1C', 'GROUP_2'],
      ['CV_XLPE', '3C', 'GROUP_5'],
      ['CV_XLPE', '4C', 'GROUP_6'],
      ['CV_XLPE', '1C', 'GROUP_7'],
    ];

    for (const [cable, core, group] of combos) {
      let prev = 0;
      for (const size of STANDARD_WIRE_SIZES) {
        const res = getCableAmpacity(cable, core, group, size);
        expect(res.ampacity).not.toBeNull();
        expect(res.ampacity!).toBeGreaterThan(prev);
        prev = res.ampacity!;
      }
    }
  });

  it('returns exact EIT 2564 Ca reference factors (40C air = 1.00, 30C ground = 1.00)', () => {
    expect(getAmbientFactorCa('IEC01_THW', 'GROUP_2', 40)).toBe(1.0);
    expect(getAmbientFactorCa('CV_XLPE', 'GROUP_7', 40)).toBe(1.0);
    expect(getAmbientFactorCa('CV_XLPE', 'GROUP_5', 30)).toBe(1.0);
    expect(getAmbientFactorCa('NYY', 'GROUP_6', 30)).toBe(1.0);
    expect(getAmbientFactorCa('IEC01_THW', 'GROUP_2', 45)).toBeCloseTo(0.91, 2);
  });

  it('returns EIT 2564 Cg grouping factors and spaced tray override', () => {
    expect(getGroupingFactorCg(1)).toBe(1.0);
    expect(getGroupingFactorCg(2)).toBe(0.8);
    expect(getGroupingFactorCg(3)).toBe(0.7);
    expect(getGroupingFactorCg(6, true)).toBe(1.0);
  });

  it('sizes equipment grounding conductor per EIT Table 4-2 and caps at phase conductor size', () => {
    expect(getGroundWireSizeEit(100, 35)).toBe(10);
    expect(getGroundWireSizeEit(400, 185)).toBe(35);
    expect(getGroundWireSizeEit(100, 6)).toBe(6);
    expect(getGroundWireSizeEit(1600, 400)).toBe(120);
  });

  it('provides valid impedance, outer diameters, breakers, transformers, busbars, motors, and UF', () => {
    const imp = getCableImpedance('CV_XLPE', 35, false);
    expect(imp.rOhmPerKm).toBeGreaterThan(0.5);
    expect(imp.xOhmPerKm).toBeGreaterThan(0.05);
    expect(getCableOuterDiameter('CV_XLPE', '3C', 35)).toBeGreaterThan(20);
    expect(STANDARD_BREAKER_AT).toContain(400);
    expect(STANDARD_TX_KVA.some((t) => t.kva === 400)).toBe(true);
    expect(COPPER_BUSBAR_CATALOG.length).toBeGreaterThan(10);
    expect(MOTOR_KW_CATALOG.some((m) => m.kw === 30)).toBe(true);
    expect(getLightingUF(2.0, '70_50_20')).toBeGreaterThan(0.5);
  });
});
