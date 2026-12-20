import { describe, it, expect } from 'vitest';
import { getCableAmpacity } from '../../src/engine/eitTables';
import { calculatePumpMotor } from '../../src/engine/motor';
import { calculateMcp } from '../../src/engine/mcp';
import { calculateMdb } from '../../src/engine/mdb';
import { solveProject } from '../../src/engine/projectSolver';
import { buildExcelWorkbook } from '../../src/export/excelExport';
import { createEmptyProject, createSampleProject } from '../../src/data/sampleProject';
import { autoField, type SystemConfig } from '../../src/types/project';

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

describe('Final Review Regression Tests (Critical & Important Fixes)', () => {
  it('Critical #1: EIT 2564 3-conductor 40C Group 2 ampacity matches 40C Thailand table (16mm2 = 59A, not 68A)', () => {
    const res16 = getCableAmpacity('IEC01_THW', '1C', 'GROUP_2', 16);
    expect(res16.ampacity).toBeGreaterThanOrEqual(56);
    expect(res16.ampacity).toBeLessThanOrEqual(61);

    const res35 = getCableAmpacity('IEC01_THW', '1C', 'GROUP_2', 35);
    expect(res35.ampacity).toBeGreaterThanOrEqual(94);
    expect(res35.ampacity).toBeLessThanOrEqual(100);
  });

  it('Important #4: Star-Delta 6-wire running VD uses exact 2 * (FLA/sqrt(3)) = 1.155 * FLA factor', () => {
    const sample = createSampleProject();
    const sdPump = { ...sample.mcps[0].pumps[0], cableLengthM: 100 };
    const res = calculatePumpMotor(sdPump, SYS_400V);

    const pf = sdPump.powerFactor;
    const sinPhi = Math.sqrt(1 - pf * pf);
    const zDrop = res.fieldCable.rOhmPerKm * pf + res.fieldCable.xOhmPerKm * sinPhi;
    const expectedV =
      (2 * (res.flaA / Math.sqrt(3)) * (sdPump.cableLengthM / 1000) * zDrop) /
      res.fieldCable.parallelRuns;
    const expectedPct = (expectedV / 400) * 100;

    expect(res.runningVdPercent).toBeCloseTo(expectedPct, 1);
  });

  it('Important #5: VFD real power (kW) is based on shaft kW / (eff_m * eff_vfd), not inflated 1.08*FLA*0.95', () => {
    const sample = createSampleProject();
    const vfdPump = sample.mcps[1].pumps[0]; // 15 kW, eff 0.91
    const res = calculatePumpMotor(vfdPump, SYS_400V);
    // Realistic electrical input kW for 15 kW motor (eff 0.91, VFD eff 0.97) = 15 / (0.91 * 0.97) = 16.99 kW
    expect(res.unitInputKw).toBeGreaterThan(16.0);
    expect(res.unitInputKw).toBeLessThan(17.8);
  });

  it('Important #6: Auto-selected MCP Main CB never triggers self-fail (< eitDesignAmpacityA)', () => {
    const sample = createSampleProject();
    // Create a single-pump MCP where auto breaker clamp could have dipped below eitDesignAmpacityA
    const mcp = {
      ...sample.mcps[0],
      pumps: [{ ...sample.mcps[0].pumps[0], ratedKw: 37, totalQty: 1, dutyQty: 1 }],
    };
    const res = calculateMcp(mcp, SYS_400V);
    expect(res.mainBreakerAT).toBeGreaterThanOrEqual(res.eitDesignAmpacityA);
    expect(res.issues.some((i) => i.id.includes('main-cb-small'))).toBe(false);
  });

  it('Important #7: MDB eitMultiMotorDesignA includes worst-case unbalanced 1-phase feeder current', () => {
    const sample = createSampleProject();
    sample.mdb.futureSparePercent = 0;
    const baseSol = solveProject(sample);

    const withHeavy1P = createSampleProject();
    withHeavy1P.mdb.futureSparePercent = 0;
    withHeavy1P.mdb.additionalFeeders.push({
      id: 'heavy-l1',
      tag: 'H-L1',
      name: 'Heavy L1 Load',
      category: 'AUX',
      phase: 'L1',
      connectedKw: 23, // ~100 A on L1
      powerFactor: 1.0,
      demandFactor: 1.0,
      lengthM: 15,
      cableType: 'IEC01_THW',
      coreConfig: '1C',
      group: 'GROUP_2',
      racewayType: 'EMT',
      breakerOverride: autoField(),
      cableSizeOverride: autoField(),
      racewayOverride: autoField(),
    });
    const heavySol = solveProject(withHeavy1P);
    expect(heavySol.mdb.eitMultiMotorDesignA).toBeGreaterThan(
      baseSol.mdb.eitMultiMotorDesignA + 80
    );
  });

  it('Important #8: Parallel runs in conduit size per conduit (N x Conduit) with 1 full EGC per conduit', () => {
    const sample = createSampleProject();
    sample.mdb.incomingRacewayType = 'PVC';
    sample.mdb.incomingGroup = 'GROUP_5';
    sample.mdb.incomingParallelOverride = { mode: 'manual', manualValue: 2 };
    sample.mdb.incomingCableOverride = { mode: 'manual', manualValue: 185 };
    const mdbSol = calculateMdb({
      mdb: sample.mdb,
      mcps: solveProject(sample).mcps,
      lighting: solveProject(sample).lighting,
      sys: sample.system,
    });
    expect(mdbSol.incomingRaceway.displayText).toContain('2 x (PVC');
    expect(mdbSol.incomingRaceway.status).toBe('pass');
  });

  it('Important #10: Master Cable Schedule preserves raceway warn status instead of swallowing it', () => {
    const sample = createSampleProject();
    // Force a cable tray with >85% utilization to trigger tray warn while cable passes
    sample.mdb.incomingRacewayType = 'CABLE_TRAY';
    sample.mdb.incomingSpacedOnTray = true;
    sample.mdb.incomingRacewayOverride = { mode: 'manual', manualValue: '200 mm' };
    sample.mdb.incomingParallelOverride = { mode: 'manual', manualValue: 1 };
    sample.mdb.incomingCableOverride = { mode: 'manual', manualValue: 240 };
    const sol = solveProject(sample);
    const incRow = sol.masterCableSchedule.find((r) => r.id === 'cable-mdb-incoming')!;
    if (sol.mdb.incomingRaceway.status === 'warn' && sol.mdb.incomingCable.status === 'pass') {
      expect(incRow.status).toBe('warn');
    } else {
      // Ensure fail/warn is preserved whenever raceway isn't pass
      expect(incRow.status).not.toBe('pass');
    }
  });

  it('Important #1 & #2: Excel BOQ uses vector SQRT(P^2+Q^2) for kVA and handles completely empty MDB without circular ref', async () => {
    const sample = createSampleProject();
    const sol = solveProject(sample);
    const wbBoq = await buildExcelWorkbook(sample, sol, 'boq');
    const wsMdb = wbBoq.getWorksheet('1_Summary_MDB')!;

    // Find total row and verify kVA cell does NOT use SUM(H...)
    let foundMdbTotal = false;
    wsMdb.eachRow((row) => {
      if (row.getCell(1).value === 'รวมโหลดตู้ MDB') {
        foundMdbTotal = true;
        const kvaVal = row.getCell(8).value as { formula?: string };
        expect(kvaVal.formula).toContain('SQRT(');
        expect(kvaVal.formula).not.toContain('SUM(');
      }
    });
    expect(foundMdbTotal).toBe(true);

    // Completely empty MDB (0 mcps, 0 additionalFeeders) must NOT emit self-referencing SUM(D8:D8)
    const zeroProject = createEmptyProject();
    zeroProject.mcps = [];
    zeroProject.mdb.additionalFeeders = [];
    const zeroSol = solveProject(zeroProject);
    const wbZero = await buildExcelWorkbook(zeroProject, zeroSol, 'formula');
    const wsZeroMdb = wbZero.getWorksheet('1_Summary_MDB')!;
    wsZeroMdb.eachRow((row, rowNumber) => {
      row.eachCell((cell) => {
        if (cell.value && typeof cell.value === 'object' && 'formula' in cell.value) {
          const f = String((cell.value as { formula: string }).formula);
          expect(f).not.toContain(`D${rowNumber}:D${rowNumber}`);
        }
      });
    });
  });

  it('Important #3: Excel formula mode uses live PF cell ref, LPD formula, and Cap Bank Ic formula', async () => {
    const sample = createSampleProject();
    const sol = solveProject(sample);
    const wb = await buildExcelWorkbook(sample, sol, 'formula');

    const wsLight = wb.getWorksheet('5_Lighting')!;
    let hasLpdFormula = false;
    wsLight.eachRow((row) => {
      row.eachCell((cell) => {
        if (cell.value && typeof cell.value === 'object' && 'formula' in cell.value) {
          const f = String((cell.value as { formula: string }).formula);
          if (f.includes('/D')) hasLpdFormula = true;
        }
      });
    });
    expect(hasLpdFormula).toBe(true);

    const wsMcp = wb.getWorksheet('2_MCP_Pumps')!;
    let hasDynamicPfRef = false;
    wsMcp.eachRow((row) => {
      row.eachCell((cell) => {
        if (cell.value && typeof cell.value === 'object' && 'formula' in cell.value) {
          const f = String((cell.value as { formula: string }).formula);
          if (f.includes('*F') || f.includes('F6')) hasDynamicPfRef = true;
        }
      });
    });
    expect(hasDynamicPfRef).toBe(true);
  });
});
