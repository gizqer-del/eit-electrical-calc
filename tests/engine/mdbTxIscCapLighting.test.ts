import { describe, it, expect } from 'vitest';
import { calculateLightingRoom, calculateLightingProject } from '../../src/engine/lighting';
import { calculateCapacitorBank } from '../../src/engine/capacitor';
import { calculateShortCircuit } from '../../src/engine/shortCircuit';
import { solveProject } from '../../src/engine/projectSolver';
import { createSampleProject, createEmptyProject } from '../../src/data/sampleProject';
import { autoField, manualField } from '../../src/types/project';

describe('Lighting Lumen Method Engine', () => {
  it('calculates fixtures, grid layout, actual lux, and LPD for a Pump Room', () => {
    const res = calculateLightingRoom({
      id: 'r1',
      name: 'ห้องเครื่องสูบน้ำ',
      presetKey: 'PUMP_ROOM',
      lengthM: 10,
      widthM: 8,
      ceilingHeightM: 4.5,
      workPlaneHeightM: 0.85,
      suspensionHeightM: 0.3,
      targetLux: 200,
      luminaireName: 'LED Highbay 40W',
      lumensPerFixture: 4800,
      wattsPerFixture: 40,
      maintenanceFactor: 0.70,
      reflectance: '70_50_20',
      ufOverride: autoField(),
    });

    expect(res.areaM2).toBe(80);
    expect(res.roomIndexK).toBeGreaterThan(1.0);
    expect(res.requiredFixtures).toBeGreaterThanOrEqual(6);
    expect(res.actualLux).toBeGreaterThanOrEqual(200);
    expect(res.lpdWPerM2).toBeGreaterThan(0);
    expect(res.status).toBe('pass');
  });

  it('handles empty lighting room list without NaN (Review Focus #3)', () => {
    const proj = calculateLightingProject([]);
    expect(proj.totalWatts).toBe(0);
    expect(proj.totalKw).toBe(0);
    expect(proj.averageLpdWPerM2).toBe(0);
    expect(Number.isFinite(proj.totalKva)).toBe(true);
  });
});

describe('Capacitor Bank Engine (Review Focus #4)', () => {
  const sys = createSampleProject().system;
  const baseCap = createSampleProject().capacitor;

  it('flags PEA/MEA <0.85 penalty, sizes step bank, and recommends 7% detuned reactor when VFD > 15%', () => {
    const res = calculateCapacitorBank({
      config: baseCap,
      sys,
      demandKw: 200,
      actualPf: 0.78,
      vfdDutyKva: 90,
      referenceCapacityKva: 400, // 22.5% VFD share > 15%
    });

    expect(res.peaMeaPenaltyRisk).toBe(true);
    expect(res.requiredKvar).toBeGreaterThan(80);
    expect(res.selectedKvar).toBeGreaterThanOrEqual(res.requiredKvar);
    expect(res.breakerAT).toBeGreaterThanOrEqual(1.35 * res.ratedCurrentA);
    expect(res.vfdSharePercent).toBeCloseTo(22.5, 1);
    expect(res.detunedReactorRecommended).toBe(true);
    expect(res.detunedReactorNote).toContain('7%');
  });

  it('clamps required kVAR to 0 when actual PF is already >= target PF', () => {
    const res = calculateCapacitorBank({
      config: { ...baseCap, targetPf: 0.95 },
      sys,
      demandKw: 150,
      actualPf: 0.96,
      vfdDutyKva: 140,
      referenceCapacityKva: 250,
    });

    expect(res.requiredKvar).toBe(0);
    expect(res.selectedKvar).toBe(0);
    expect(res.peaMeaPenaltyRisk).toBe(false);
  });
});

describe('Short-Circuit Motor Contribution & Full Project Solver', () => {
  it('increases MDB Isc when motor fault contribution toggle is ON (and ignores VFD motors)', () => {
    const sample = createSampleProject();
    const solOn = solveProject({
      ...sample,
      source: { ...sample.source, includeMotorContribution: true },
    });
    const solOff = solveProject({
      ...sample,
      source: { ...sample.source, includeMotorContribution: false },
    });

    expect(solOn.shortCircuit.mdbBus.motorContributionKa).toBeGreaterThan(0);
    expect(solOn.shortCircuit.mdbBus.iscTotalKa).toBeGreaterThan(
      solOn.shortCircuit.mdbBus.iscSourceOnlyKa
    );
    expect(solOff.shortCircuit.mdbBus.motorContributionKa).toBe(0);
    expect(solOff.shortCircuit.mdbBus.iscTotalKa).toBeCloseTo(
      solOff.shortCircuit.mdbBus.iscSourceOnlyKa,
      2
    );

    // Direct check via calculateShortCircuit with 0 non-VFD motors
    const scOnlyVfd = calculateShortCircuit({
      source: sample.source,
      sys: sample.system,
      transformer: solOn.transformer,
      mdb: solOn.mdb,
      mcps: solOn.mcps.map((m) => ({ ...m, nonVfdDutyFlas: [] })),
    });
    expect(scOnlyVfd.mdbBus.motorContributionKa).toBe(0);
  });

  it('solves the sample pumping station end-to-end in TRANSFORMER mode with valid Pass 2 Starting VD and Master Cable Schedule', () => {
    const sample = createSampleProject();
    const sol = solveProject(sample);

    expect(sol.transformer.sourceType).toBe('TRANSFORMER');
    expect(sol.transformer.selectedKva).toBeGreaterThanOrEqual(160);
    expect(sol.transformer.loadingBeforeCapPercent).toBeLessThanOrEqual(80);
    expect(sol.mdb.mainBreakerAT).toBeGreaterThanOrEqual(sol.mdb.governingDesignA);
    expect(sol.mdb.busbar.ampacityA).toBeGreaterThanOrEqual(sol.mdb.mainBreakerAT);
    expect(sol.masterCableSchedule.length).toBeGreaterThanOrEqual(6);

    // Pass 2 upstream starting dip must be populated (> 0) for DOL/Star-Delta pump
    const rawPump = sol.mcps[0].pumps[0];
    expect(rawPump.startingVdUpstreamPercent).toBeGreaterThan(0);
    expect(Number.isFinite(rawPump.startingVdTotalPercent)).toBe(true);
  });

  it('handles phase imbalance on MDB by sizing from worst-case phase current', () => {
    const sample = createSampleProject();
    sample.mdb.additionalFeeders.push({
      id: 'unbal-l1',
      tag: 'AUX-L1',
      name: 'Heavy 1P Heater on L1',
      category: 'AUX',
      phase: 'L1',
      connectedKw: 15,
      powerFactor: 0.95,
      demandFactor: 1.0,
      lengthM: 20,
      cableType: 'CV_XLPE',
      coreConfig: '1C',
      group: 'GROUP_2',
      racewayType: 'EMT',
      breakerOverride: autoField(),
      cableSizeOverride: autoField(),
      racewayOverride: autoField(),
    });
    const sol = solveProject(sample);
    expect(sol.mdb.imbalancePercent).toBeGreaterThan(5);
    expect(sol.mdb.maxPhaseCurrentA).toBeGreaterThan(sol.mdb.demandCurrentA);
  });

  it('solves cleanly in DIRECT_LV mode without NaN (Review Focus #5)', () => {
    const sample = createSampleProject();
    sample.source.type = 'DIRECT_LV';
    sample.source.directLvIscKa = 25;
    const sol = solveProject(sample);

    expect(sol.transformer.sourceType).toBe('DIRECT_LV');
    expect(sol.transformer.selectedKva).toBe(0);
    expect(sol.shortCircuit.mdbBus.iscSourceOnlyKa).toBeGreaterThan(0);
    expect(sol.shortCircuit.mdbBus.iscSourceOnlyKa).toBeLessThanOrEqual(25);
    expect(Number.isFinite(sol.capacitor.vfdSharePercent)).toBe(true);
    expect(sol.mcps[0].pumps[0].startingVdUpstreamPercent).toBeGreaterThan(0);
  });

  it('flags fail when manual Transformer kVA override is undersized (Review Focus #2)', () => {
    const sample = createSampleProject();
    sample.source.txKvaOverride = manualField(50);
    const sol = solveProject(sample);

    expect(sol.transformer.selectedKva).toBe(50);
    expect(sol.transformer.loadingBeforeCapPercent).toBeGreaterThan(100);
    expect(sol.transformer.status).toBe('fail');
  });

  it('solves an empty new project cleanly without NaN', () => {
    const empty = createEmptyProject();
    const sol = solveProject(empty);
    expect(Number.isFinite(sol.mdb.demandKva)).toBe(true);
    expect(Number.isFinite(sol.mdb.combinedPf)).toBe(true);
    expect(Number.isFinite(sol.capacitor.requiredKvar)).toBe(true);
  });
});
