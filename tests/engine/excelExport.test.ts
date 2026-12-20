import { describe, it, expect } from 'vitest';
import { buildExcelWorkbook } from '../../src/export/excelExport';
import { createSampleProject, createEmptyProject } from '../../src/data/sampleProject';
import { solveProject } from '../../src/engine/projectSolver';

function getFormulaStrings(ws: { eachRow: (cb: (row: { eachCell: (cb2: (cell: { value: unknown }) => void) => void }) => void) => void }): string[] {
  const formulas: string[] = [];
  ws.eachRow((row) => {
    row.eachCell((cell) => {
      if (cell.value && typeof cell.value === 'object' && 'formula' in cell.value) {
        formulas.push(String((cell.value as { formula: string }).formula));
      }
    });
  });
  return formulas;
}

describe('Dual-Mode Excel (.xlsx) Export Engine', () => {
  it('builds 5 Thai-formatted sheets in BOQ mode with SUM formulas and valid xlsx buffer', async () => {
    const project = createSampleProject();
    const solution = solveProject(project);
    const wb = await buildExcelWorkbook(project, solution, 'boq');

    const names = wb.worksheets.map((w) => w.name);
    expect(names).toEqual([
      '1_Summary_MDB',
      '2_MCP_Pumps',
      '3_Cable_Conduit',
      '4_Tx_Isc_CapBank',
      '5_Lighting',
    ]);

    const s1 = wb.getWorksheet('1_Summary_MDB')!;
    expect(String(s1.getCell('A1').value)).toContain('รายการคำนวณ');
    const s1Formulas = getFormulaStrings(s1);
    expect(s1Formulas.some((f) => f.includes('SUM('))).toBe(true);

    const buf = await wb.xlsx.writeBuffer();
    expect(buf.byteLength).toBeGreaterThan(5000);
  });

  it('builds live cross-sheet Excel formulas in formula mode linking MCP -> MDB -> Tx/CapBank & Lighting', async () => {
    const project = createSampleProject();
    const solution = solveProject(project);
    const wb = await buildExcelWorkbook(project, solution, 'formula');

    const sMcp = wb.getWorksheet('2_MCP_Pumps')!;
    const sMdb = wb.getWorksheet('1_Summary_MDB')!;
    const sTx = wb.getWorksheet('4_Tx_Isc_CapBank')!;
    const sLight = wb.getWorksheet('5_Lighting')!;

    const mcpFormulas = getFormulaStrings(sMcp);
    const mdbFormulas = getFormulaStrings(sMdb);
    const txFormulas = getFormulaStrings(sTx);
    const lightFormulas = getFormulaStrings(sLight);

    expect(mcpFormulas.some((f) => f.includes('SQRT(3)'))).toBe(true);
    expect(mdbFormulas.some((f) => f.includes("'2_MCP_Pumps'!"))).toBe(true);
    expect(mdbFormulas.some((f) => f.includes("'5_Lighting'!"))).toBe(true);
    expect(txFormulas.some((f) => f.includes("'1_Summary_MDB'!"))).toBe(true);
    expect(txFormulas.some((f) => f.includes('TAN(ACOS('))).toBe(true);
    expect(lightFormulas.some((f) => f.includes('ROUNDUP('))).toBe(true);

    const buf = await wb.xlsx.writeBuffer();
    expect(buf.byteLength).toBeGreaterThan(5000);
  });

  it('exports cleanly for DIRECT_LV source mode and empty project in both BOQ and formula modes (Review Focus #3 & #5)', async () => {
    const directLv = createSampleProject();
    directLv.source.type = 'DIRECT_LV';
    const solDirect = solveProject(directLv);
    const wbDirectFormula = await buildExcelWorkbook(directLv, solDirect, 'formula');
    expect((await wbDirectFormula.xlsx.writeBuffer()).byteLength).toBeGreaterThan(5000);

    const empty = createEmptyProject();
    const solEmpty = solveProject(empty);
    const wbEmptyBoq = await buildExcelWorkbook(empty, solEmpty, 'boq');
    const wbEmptyFormula = await buildExcelWorkbook(empty, solEmpty, 'formula');
    expect((await wbEmptyBoq.xlsx.writeBuffer()).byteLength).toBeGreaterThan(3000);
    expect((await wbEmptyFormula.xlsx.writeBuffer()).byteLength).toBeGreaterThan(3000);
  });
});
