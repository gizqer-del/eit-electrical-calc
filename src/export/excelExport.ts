import ExcelJS from 'exceljs';
import type { ProjectSolution, ProjectState } from '../types/project';

export type ExcelExportMode = 'boq' | 'formula';

const HEADER_FILL: ExcelJS.Fill = {
  type: 'pattern',
  pattern: 'solid',
  fgColor: { argb: 'FF0F2744' },
};

const SUBHEADER_FILL: ExcelJS.Fill = {
  type: 'pattern',
  pattern: 'solid',
  fgColor: { argb: 'FFE2E8F0' },
};

const TOTAL_FILL: ExcelJS.Fill = {
  type: 'pattern',
  pattern: 'solid',
  fgColor: { argb: 'FFF1F5F9' },
};

const THIN_BORDER: Partial<ExcelJS.Borders> = {
  top: { style: 'thin', color: { argb: 'FFCBD5E1' } },
  left: { style: 'thin', color: { argb: 'FFCBD5E1' } },
  bottom: { style: 'thin', color: { argb: 'FFCBD5E1' } },
  right: { style: 'thin', color: { argb: 'FFCBD5E1' } },
};

function styleTitle(ws: ExcelJS.Worksheet, rowIdx: number, title: string, spanCols: number) {
  ws.mergeCells(rowIdx, 1, rowIdx, spanCols);
  const cell = ws.getCell(rowIdx, 1);
  cell.value = title;
  cell.font = { name: 'Tahoma', size: 13, bold: true, color: { argb: 'FFFFFFFF' } };
  cell.fill = HEADER_FILL;
  cell.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
  ws.getRow(rowIdx).height = 28;
}

function styleTableHeader(row: ExcelJS.Row) {
  row.height = 24;
  row.eachCell((cell) => {
    cell.font = { name: 'Tahoma', size: 10, bold: true, color: { argb: 'FF0F172A' } };
    cell.fill = SUBHEADER_FILL;
    cell.border = THIN_BORDER;
    cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
  });
}

function styleDataRow(row: ExcelJS.Row, isTotal = false) {
  row.height = 20;
  row.eachCell((cell) => {
    cell.font = {
      name: 'Tahoma',
      size: 10,
      bold: isTotal,
      color: { argb: 'FF0F172A' },
    };
    if (isTotal) cell.fill = TOTAL_FILL;
    cell.border = THIN_BORDER;
    if (typeof cell.value === 'number' || (cell.value && typeof cell.value === 'object' && 'formula' in cell.value)) {
      cell.alignment = { vertical: 'middle', horizontal: 'right' };
    } else {
      cell.alignment = { vertical: 'middle', horizontal: 'left' };
    }
  });
}

function setColWidths(ws: ExcelJS.Worksheet, widths: number[]) {
  widths.forEach((w, i) => {
    ws.getColumn(i + 1).width = w;
  });
}

function statusLabelTh(status: 'pass' | 'warn' | 'fail'): string {
  if (status === 'pass') return 'ผ่านเกณฑ์ วสท.';
  if (status === 'warn') return 'คำเตือน';
  return 'ไม่ผ่านเกณฑ์';
}

export async function buildExcelWorkbook(
  project: ProjectState,
  solution: ProjectSolution,
  mode: ExcelExportMode
): Promise<ExcelJS.Workbook> {
  const wb = new ExcelJS.Workbook();
  wb.creator = project.meta.engineerName || 'EIT 2564 Electrical Calculator';
  wb.created = new Date();

  // Create sheets in display order
  const wsMdb = wb.addWorksheet('1_Summary_MDB');
  const wsMcp = wb.addWorksheet('2_MCP_Pumps');
  const wsCable = wb.addWorksheet('3_Cable_Conduit');
  const wsTx = wb.addWorksheet('4_Tx_Isc_CapBank');
  const wsLight = wb.addWorksheet('5_Lighting');

  const isFormula = mode === 'formula';
  const vLL = project.system.voltageLL;

  // =========================================================================
  // SHEET 2: 2_MCP_Pumps (Populate first so MDB can reference exact rows)
  // =========================================================================
  styleTitle(
    wsMcp,
    1,
    `รายการคำนวณเครื่องสูบน้ำ มอเตอร์ และตู้ MCP (มาตรฐาน วสท. 2564) — ${isFormula ? 'โหมดผูกสูตรคำนวณ' : 'โหมดรายงาน/BOQ'}`,
    19
  );
  wsMcp.getCell('A2').value = `แรงดันระบบ (V_LL):`;
  wsMcp.getCell('B2').value = vLL;
  wsMcp.getCell('C2').value = 'V (3 เฟส 50 Hz)';
  wsMcp.getRow(2).font = { name: 'Tahoma', size: 10, bold: true };

  interface McpCellRefs {
    runningKwCell: string;
    runningKvarCell: string;
    runningKvaCell: string;
    runningAmpsCell: string;
    vfdKvaCell: string;
  }
  const mcpRefs: Record<string, McpCellRefs> = {};

  let rMcp = 4;
  for (let mIdx = 0; mIdx < solution.mcps.length; mIdx++) {
    const mcp = solution.mcps[mIdx];
    const mcpIn = project.mcps[mIdx];

    // MCP Banner row
    wsMcp.mergeCells(rMcp, 1, rMcp, 19);
    const banner = wsMcp.getCell(rMcp, 1);
    banner.value = `${mcp.tag} — ${mcp.name} | Main CB: ${mcp.mainBreakerAT}AT / ${mcp.recommendedIcKa}kA | Busbar: ${mcp.busbar.spec} | Feeder: ${mcp.feederCable.cableSpecText}`;
    banner.font = { name: 'Tahoma', size: 10, bold: true, color: { argb: 'FF0F2744' } };
    banner.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFDBEAFE' } };
    wsMcp.getRow(rMcp).height = 22;
    rMcp++;

    const hdrRow = wsMcp.getRow(rMcp);
    hdrRow.values = [
      'Tag',
      'ชื่อเครื่องสูบน้ำ',
      'วิธีสตาร์ท',
      'พิกัด (kW)',
      'Eff',
      'PF มอเตอร์',
      'จำนวนรวม',
      'Duty',
      'FLA/ตัว (A)',
      'I เข้า/ตัว (A)',
      'Duty kW',
      'Duty kVAR',
      'Duty kVA',
      'VFD kVA',
      'Breaker (AT)',
      'สายไฟสนาม (วสท. 2564)',
      'ท่อ/รางสาย',
      'VD Run / Start (%)',
      'สถานะ',
    ];
    styleTableHeader(hdrRow);
    rMcp++;

    const pumpStartRow = rMcp;
    if (mcp.pumps.length === 0) {
      const emptyRow = wsMcp.getRow(rMcp);
      emptyRow.values = ['-', 'ไม่มีเครื่องสูบน้ำในตู้นี้', '-', 0, 0.9, 0.85, 0, 0, 0, 0, 0, 0, 0, 0, 0, '-', '-', '0 / 0', 'ผ่านเกณฑ์ วสท.'];
      styleDataRow(emptyRow);
      rMcp++;
    } else {
      for (let pIdx = 0; pIdx < mcp.pumps.length; pIdx++) {
        const p = mcp.pumps[pIdx];
        const pIn = mcpIn.pumps[pIdx];
        const row = wsMcp.getRow(rMcp);
        const isVfd = p.starterBom.starterType === 'VFD_VSD';
        const linePf = p.effectiveLinePf;

        row.getCell(1).value = p.tag;
        row.getCell(2).value = p.name;
        row.getCell(3).value = p.starterBom.starterLabelTh;
        row.getCell(4).value = p.ratedKw;
        row.getCell(5).value = pIn.efficiency;
        row.getCell(6).value = pIn.powerFactor;
        row.getCell(7).value = p.totalQty;
        row.getCell(8).value = p.dutyQty;

        if (isFormula) {
          // I9: FLA = (D*1000)/(SQRT(3)*$B$2*E*F)
          row.getCell(9).value = {
            formula: `IF(E${rMcp}*F${rMcp}=0,0,(D${rMcp}*1000)/(SQRT(3)*$B$2*E${rMcp}*F${rMcp}))`,
            result: p.flaA,
          };
          // J10: Line Input Current (1.08*FLA for VFD else FLA)
          row.getCell(10).value = {
            formula: isVfd ? `I${rMcp}*1.08` : `I${rMcp}`,
            result: p.lineInputCurrentA,
          };
          // K11: Duty kW = SQRT(3)*$B$2*J*H*linePf/1000
          row.getCell(11).value = {
            formula: `(SQRT(3)*$B$2*J${rMcp}*H${rMcp}*${linePf})/1000`,
            result: p.dutyTotalKw,
          };
          // L12: Duty kVAR
          const sinVal = Number(Math.sqrt(Math.max(0, 1 - linePf * linePf)).toFixed(4));
          row.getCell(12).value = {
            formula: `(SQRT(3)*$B$2*J${rMcp}*H${rMcp}*${sinVal})/1000`,
            result: p.dutyTotalKvar,
          };
          // M13: Duty kVA
          row.getCell(13).value = {
            formula: `SQRT(K${rMcp}^2+L${rMcp}^2)`,
            result: p.dutyTotalKva,
          };
          // N14: VFD kVA
          row.getCell(14).value = {
            formula: isVfd ? `M${rMcp}` : `0`,
            result: isVfd ? p.dutyTotalKva : 0,
          };
        } else {
          row.getCell(9).value = p.flaA;
          row.getCell(10).value = p.lineInputCurrentA;
          row.getCell(11).value = p.dutyTotalKw;
          row.getCell(12).value = p.dutyTotalKvar;
          row.getCell(13).value = p.dutyTotalKva;
          row.getCell(14).value = isVfd ? p.dutyTotalKva : 0;
        }

        row.getCell(15).value = p.breakerAT;
        row.getCell(16).value = p.fieldCable.cableSpecText;
        row.getCell(17).value = p.fieldRaceway.displayText;
        row.getCell(18).value = `${p.runningVdPercent.toFixed(2)}% / ${p.startingVdTotalPercent.toFixed(1)}%`;
        row.getCell(19).value = statusLabelTh(p.status);

        [4, 9, 10, 11, 12, 13, 14].forEach((c) => {
          row.getCell(c).numFmt = '#,##0.00';
        });
        styleDataRow(row);
        rMcp++;
      }
    }
    const pumpEndRow = rMcp - 1;

    // Aux Panel Load row
    const auxRow = wsMcp.getRow(rMcp);
    const auxKw = Number((mcpIn.auxLoadKva * mcpIn.auxPf).toFixed(2));
    const auxKvar = Number(
      (mcpIn.auxLoadKva * Math.sqrt(Math.max(0, 1 - mcpIn.auxPf * mcpIn.auxPf))).toFixed(2)
    );
    auxRow.values = [
      'AUX',
      'โหลดช่วยในตู้ควบคุม (Control/Fan/Heater)',
      '-',
      auxKw,
      1,
      mcpIn.auxPf,
      1,
      1,
      mcp.auxCurrentA,
      mcp.auxCurrentA,
      auxKw,
      auxKvar,
      mcpIn.auxLoadKva,
      0,
      16,
      '-',
      '-',
      '-',
      'ผ่านเกณฑ์ วสท.',
    ];
    styleDataRow(auxRow);
    const auxRowIdx = rMcp;
    rMcp++;

    // MCP Subtotal Row
    const totRow = wsMcp.getRow(rMcp);
    totRow.getCell(1).value = `รวม ${mcp.tag}`;
    totRow.getCell(2).value = `กระแสออกแบบ วสท. บทที่ 6 = ${mcp.eitDesignAmpacityA.toFixed(1)} A | Main CB ${mcp.mainBreakerAT}AT`;
    totRow.getCell(10).value = {
      formula: `IF(M${rMcp}=0,0,(M${rMcp}*1000)/(SQRT(3)*$B$2))`,
      result: mcp.runningCurrentA,
    };
    totRow.getCell(11).value = {
      formula: `SUM(K${pumpStartRow}:K${auxRowIdx})`,
      result: mcp.runningKw,
    };
    totRow.getCell(12).value = {
      formula: `SUM(L${pumpStartRow}:L${auxRowIdx})`,
      result: mcp.runningKvar,
    };
    totRow.getCell(13).value = isFormula
      ? { formula: `SQRT(K${rMcp}^2+L${rMcp}^2)`, result: mcp.runningKva }
      : { formula: `SUM(M${pumpStartRow}:M${auxRowIdx})`, result: mcp.runningKva };
    totRow.getCell(14).value = {
      formula: `SUM(N${pumpStartRow}:N${pumpEndRow})`,
      result: mcp.vfdDutyKva,
    };
    totRow.getCell(15).value = mcp.mainBreakerAT;
    totRow.getCell(16).value = mcp.feederCable.cableSpecText;
    totRow.getCell(17).value = mcp.feederRaceway.displayText;
    totRow.getCell(18).value = `VD ${mcp.feederCable.vdPercent.toFixed(2)}%`;
    totRow.getCell(19).value = statusLabelTh(mcp.status);

    [10, 11, 12, 13, 14].forEach((c) => {
      totRow.getCell(c).numFmt = '#,##0.00';
    });
    styleDataRow(totRow, true);

    mcpRefs[mcp.mcpId] = {
      runningKwCell: `'2_MCP_Pumps'!K${rMcp}`,
      runningKvarCell: `'2_MCP_Pumps'!L${rMcp}`,
      runningKvaCell: `'2_MCP_Pumps'!M${rMcp}`,
      runningAmpsCell: `'2_MCP_Pumps'!J${rMcp}`,
      vfdKvaCell: `'2_MCP_Pumps'!N${rMcp}`,
    };

    rMcp += 2;
  }
  setColWidths(wsMcp, [14, 28, 22, 11, 8, 10, 9, 8, 12, 12, 12, 12, 12, 11, 12, 32, 24, 18, 16]);

  // =========================================================================
  // SHEET 5: 5_Lighting (Populate before MDB so MDB can reference Total kW)
  // =========================================================================
  styleTitle(wsLight, 1, 'รายการคำนวณระบบแสงสว่าง (Lumen Method — วสท. / CIE)', 13);
  const lHdr = wsLight.getRow(3);
  lHdr.values = [
    'ห้อง / พื้นที่',
    'กว้าง (m)',
    'ยาว (m)',
    'พื้นที่ (m²)',
    'Hm (m)',
    'Room Index (K)',
    'UF',
    'MF',
    'Target Lux',
    'Lumen/โคม',
    'จำนวนโคม',
    'Lux เฉลี่ยจริง',
    'กำลังไฟรวม (W)',
  ];
  styleTableHeader(lHdr);

  let rLight = 4;
  const lightStartRow = rLight;
  if (solution.lighting.rooms.length === 0) {
    const emptyR = wsLight.getRow(rLight);
    emptyR.values = ['ไม่มีรายการห้องแสงสว่าง', 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
    styleDataRow(emptyR);
    rLight++;
  } else {
    for (let i = 0; i < solution.lighting.rooms.length; i++) {
      const rm = solution.lighting.rooms[i];
      const rmIn = project.lightingRooms[i];
      const row = wsLight.getRow(rLight);
      row.getCell(1).value = rm.name;
      row.getCell(2).value = rmIn.widthM;
      row.getCell(3).value = rmIn.lengthM;
      row.getCell(4).value = isFormula
        ? { formula: `B${rLight}*C${rLight}`, result: rm.areaM2 }
        : rm.areaM2;
      row.getCell(5).value = rm.mountingHeightM;
      row.getCell(6).value = isFormula
        ? {
            formula: `IF(E${rLight}*(B${rLight}+C${rLight})=0,0,D${rLight}/(E${rLight}*(B${rLight}+C${rLight})))`,
            result: rm.roomIndexK,
          }
        : rm.roomIndexK;
      row.getCell(7).value = rm.uf;
      row.getCell(8).value = rmIn.maintenanceFactor;
      row.getCell(9).value = rmIn.targetLux;
      row.getCell(10).value = rmIn.lumensPerFixture;
      row.getCell(11).value = isFormula
        ? {
            formula: `IF(J${rLight}*G${rLight}*H${rLight}=0,0,ROUNDUP((I${rLight}*D${rLight})/(J${rLight}*G${rLight}*H${rLight}),0))`,
            result: rm.requiredFixtures,
          }
        : rm.requiredFixtures;
      row.getCell(12).value = isFormula
        ? {
            formula: `IF(D${rLight}=0,0,(K${rLight}*J${rLight}*G${rLight}*H${rLight})/D${rLight})`,
            result: rm.actualLux,
          }
        : rm.actualLux;
      row.getCell(13).value = isFormula
        ? { formula: `K${rLight}*${rmIn.wattsPerFixture}`, result: rm.totalWatts }
        : rm.totalWatts;

      [4, 6, 12, 13].forEach((c) => {
        row.getCell(c).numFmt = '#,##0.00';
      });
      styleDataRow(row);
      rLight++;
    }
  }
  const lightEndRow = rLight - 1;
  const lTotRow = wsLight.getRow(rLight);
  lTotRow.getCell(1).value = 'รวมระบบแสงสว่างทั้งหมด';
  lTotRow.getCell(4).value = { formula: `SUM(D${lightStartRow}:D${lightEndRow})`, result: solution.lighting.totalAreaM2 };
  lTotRow.getCell(11).value = { formula: `SUM(K${lightStartRow}:K${lightEndRow})`, result: solution.lighting.totalFixtures };
  lTotRow.getCell(13).value = { formula: `SUM(M${lightStartRow}:M${lightEndRow})`, result: solution.lighting.totalWatts };
  lTotRow.getCell(13).numFmt = '#,##0.00';
  styleDataRow(lTotRow, true);

  // Total kW row for clean cross-sheet reference
  const lKwRowIdx = rLight + 1;
  const lKwRow = wsLight.getRow(lKwRowIdx);
  lKwRow.getCell(1).value = 'รวมกำลังไฟฟ้าแสงสว่าง (kW)';
  lKwRow.getCell(13).value = { formula: `M${rLight}/1000`, result: solution.lighting.totalKw };
  lKwRow.getCell(13).numFmt = '#,##0.00';
  styleDataRow(lKwRow, true);
  const lightingTotalKwRef = `'5_Lighting'!M${lKwRowIdx}`;
  setColWidths(wsLight, [30, 10, 10, 12, 10, 14, 9, 9, 12, 12, 12, 14, 15]);

  // =========================================================================
  // SHEET 1: 1_Summary_MDB
  // =========================================================================
  styleTitle(
    wsMdb,
    1,
    `รายการคำนวณออกแบบระบบไฟฟ้า 3 เฟส & ตารางโหลดตู้ ${project.mdb.tag} (มาตรฐาน วสท. 2564)`,
    12
  );

  const metaRows: Array<[string, string | number, string, string | number]> = [
    ['ชื่อโครงการ:', project.meta.projectName, 'มาตรฐานอ้างอิง:', 'วสท. พ.ศ. 2564 (EIT 022001-22)'],
    ['เจ้าของงาน / สถานที่:', `${project.meta.clientName} ${project.meta.location}`.trim(), 'ระบบไฟฟ้า:', `${vLL}/${project.system.voltageLN}V 3P 4W+G ${project.system.frequencyHz}Hz`],
    ['วิศวกรผู้ออกแบบ:', `${project.meta.engineerName} (${project.meta.licenseNo})`, 'แหล่งจ่ายต้นทาง:', project.source.type === 'TRANSFORMER' ? `หม้อแปลง ${solution.transformer.selectedKva} kVA (${project.source.utilityHvKv}kV/${vLL}V)` : `รับไฟแรงต่ำ 400V ตรง (${project.source.directLvIscKa} kA)`],
    ['วันที่ / Revision:', `${project.meta.date} (${project.meta.revision})`, 'Future Spare (%):', project.mdb.futureSparePercent],
  ];
  metaRows.forEach((m, idx) => {
    const r = wsMdb.getRow(idx + 2);
    r.getCell(1).value = m[0];
    r.getCell(2).value = m[1];
    wsMdb.mergeCells(idx + 2, 2, idx + 2, 6);
    r.getCell(7).value = m[2];
    r.getCell(8).value = m[3];
    wsMdb.mergeCells(idx + 2, 8, idx + 2, 12);
    r.getCell(1).font = { name: 'Tahoma', size: 10, bold: true };
    r.getCell(7).font = { name: 'Tahoma', size: 10, bold: true };
    r.height = 19;
  });

  const mdbHdr = wsMdb.getRow(7);
  mdbHdr.values = [
    'Feeder Tag',
    'รายการโหลด / ตู้ย่อย',
    'เฟส',
    'Connected (kW)',
    'Demand Factor',
    'Demand (kW)',
    'Demand (kVAR)',
    'Demand (kVA)',
    'VFD (kVA)',
    'กระแส (A)',
    'Breaker (AT)',
    'สายป้อน (วสท. 2564)',
  ];
  styleTableHeader(mdbHdr);

  let rMdb = 8;
  const mdbStartRow = rMdb;

  // Linked MCP Feeders
  for (const mcp of solution.mcps) {
    const row = wsMdb.getRow(rMdb);
    const ref = mcpRefs[mcp.mcpId];
    row.getCell(1).value = mcp.tag;
    row.getCell(2).value = `${mcp.name} (เชื่อมจาก 2_MCP_Pumps)`;
    row.getCell(3).value = '3P';
    row.getCell(4).value = mcp.connectedKw;
    row.getCell(5).value = 1.0;

    if (isFormula && ref) {
      row.getCell(6).value = { formula: ref.runningKwCell, result: mcp.runningKw };
      row.getCell(7).value = { formula: ref.runningKvarCell, result: mcp.runningKvar };
      row.getCell(8).value = { formula: ref.runningKvaCell, result: mcp.runningKva };
      row.getCell(9).value = { formula: ref.vfdKvaCell, result: mcp.vfdDutyKva };
      row.getCell(10).value = { formula: ref.runningAmpsCell, result: mcp.runningCurrentA };
    } else {
      row.getCell(6).value = mcp.runningKw;
      row.getCell(7).value = mcp.runningKvar;
      row.getCell(8).value = mcp.runningKva;
      row.getCell(9).value = mcp.vfdDutyKva;
      row.getCell(10).value = mcp.runningCurrentA;
    }

    row.getCell(11).value = mcp.mainBreakerAT;
    row.getCell(12).value = mcp.feederCable.cableSpecText;
    [4, 6, 7, 8, 9, 10].forEach((c) => {
      row.getCell(c).numFmt = '#,##0.00';
    });
    styleDataRow(row);
    rMdb++;
  }

  // Additional MDB Feeders
  for (let i = 0; i < solution.mdb.additionalFeeders.length; i++) {
    const f = solution.mdb.additionalFeeders[i];
    const fIn = project.mdb.additionalFeeders[i];
    const row = wsMdb.getRow(rMdb);
    row.getCell(1).value = f.tag;
    row.getCell(2).value = f.name;
    row.getCell(3).value = f.phase;
    if (isFormula && f.category === 'LIGHTING_AUTO') {
      row.getCell(4).value = { formula: lightingTotalKwRef, result: f.connectedKw };
    } else {
      row.getCell(4).value = f.connectedKw;
    }
    row.getCell(5).value = fIn.demandFactor;

    if (isFormula) {
      const pf = fIn.powerFactor || 0.9;
      const tanVal = Number(Math.tan(Math.acos(Math.min(1, Math.max(0.5, pf)))).toFixed(4));
      row.getCell(6).value = { formula: `D${rMdb}*E${rMdb}`, result: f.demandKw };
      row.getCell(7).value = { formula: `F${rMdb}*${tanVal}`, result: f.demandKvar };
      row.getCell(8).value = { formula: `SQRT(F${rMdb}^2+G${rMdb}^2)`, result: f.demandKva };
      row.getCell(9).value = 0;
      row.getCell(10).value = {
        formula:
          f.phase === '3P'
            ? `(H${rMdb}*1000)/(SQRT(3)*${vLL})`
            : `(H${rMdb}*1000)/${project.system.voltageLN}`,
        result: f.demandCurrentA,
      };
    } else {
      row.getCell(6).value = f.demandKw;
      row.getCell(7).value = f.demandKvar;
      row.getCell(8).value = f.demandKva;
      row.getCell(9).value = 0;
      row.getCell(10).value = f.demandCurrentA;
    }

    row.getCell(11).value = f.breakerAT;
    row.getCell(12).value = f.cable.cableSpecText;
    [4, 6, 7, 8, 9, 10].forEach((c) => {
      row.getCell(c).numFmt = '#,##0.00';
    });
    styleDataRow(row);
    rMdb++;
  }

  const mdbEndRow = Math.max(mdbStartRow, rMdb - 1);
  const mdbTotRowIdx = rMdb;
  const mdbTotRow = wsMdb.getRow(mdbTotRowIdx);
  mdbTotRow.getCell(1).value = 'รวมโหลดตู้ MDB';
  mdbTotRow.getCell(2).value = `Combined PF = ${solution.mdb.combinedPf.toFixed(3)} | Imbalance = ${solution.mdb.imbalancePercent}%`;
  mdbTotRow.getCell(4).value = { formula: `SUM(D${mdbStartRow}:D${mdbEndRow})`, result: solution.mdb.connectedKw };
  mdbTotRow.getCell(6).value = { formula: `SUM(F${mdbStartRow}:F${mdbEndRow})`, result: solution.mdb.demandKw };
  mdbTotRow.getCell(7).value = { formula: `SUM(G${mdbStartRow}:G${mdbEndRow})`, result: solution.mdb.demandKvar };
  mdbTotRow.getCell(8).value = isFormula
    ? { formula: `SQRT(F${mdbTotRowIdx}^2+G${mdbTotRowIdx}^2)`, result: solution.mdb.demandKva }
    : { formula: `SUM(H${mdbStartRow}:H${mdbEndRow})`, result: solution.mdb.demandKva };
  mdbTotRow.getCell(9).value = { formula: `SUM(I${mdbStartRow}:I${mdbEndRow})`, result: solution.mdb.totalVfdDutyKva };
  mdbTotRow.getCell(10).value = isFormula
    ? { formula: `IF(H${mdbTotRowIdx}=0,0,(H${mdbTotRowIdx}*1000)/(SQRT(3)*${vLL}))`, result: solution.mdb.demandCurrentA }
    : solution.mdb.demandCurrentA;
  mdbTotRow.getCell(11).value = solution.mdb.mainBreakerAT;
  mdbTotRow.getCell(12).value = solution.mdb.incomingCable.cableSpecText;
  [4, 6, 7, 8, 9, 10].forEach((c) => {
    mdbTotRow.getCell(c).numFmt = '#,##0.00';
  });
  styleDataRow(mdbTotRow, true);

  // MDB Key Summary Block (Combined PF, Main CB, Busbar, Incoming Cable)
  const pfRowIdx = mdbTotRowIdx + 2;
  const pfRow = wsMdb.getRow(pfRowIdx);
  pfRow.getCell(1).value = 'Combined PF (ก่อน Cap Bank)';
  pfRow.getCell(2).value = isFormula
    ? { formula: `IF(H${mdbTotRowIdx}=0,1,MIN(1,F${mdbTotRowIdx}/H${mdbTotRowIdx}))`, result: solution.mdb.combinedPf }
    : solution.mdb.combinedPf;
  pfRow.getCell(2).numFmt = '0.000';
  pfRow.getCell(4).value = 'Main Breaker MDB:';
  pfRow.getCell(5).value = `${solution.mdb.mainBreakerType} ${solution.mdb.mainBreakerAT}AT / ${solution.mdb.recommendedIcKa}kA`;
  wsMdb.mergeCells(pfRowIdx, 5, pfRowIdx, 8);
  styleDataRow(pfRow, true);

  const bbRowIdx = pfRowIdx + 1;
  const bbRow = wsMdb.getRow(bbRowIdx);
  bbRow.getCell(1).value = 'ขนาดบัสบาร์ทองแดง MDB';
  bbRow.getCell(2).value = `${solution.mdb.busbar.phaseBarText} | ${solution.mdb.busbar.neutralBarText} | ${solution.mdb.busbar.groundBarText}`;
  wsMdb.mergeCells(bbRowIdx, 2, bbRowIdx, 12);
  styleDataRow(bbRow);

  const incRowIdx = bbRowIdx + 1;
  const incRow = wsMdb.getRow(incRowIdx);
  incRow.getCell(1).value = 'สายเมนเข้าตู้ MDB & รางสาย';
  incRow.getCell(2).value = `${solution.mdb.incomingCable.cableSpecText} | ${solution.mdb.incomingRaceway.displayText} | VD = ${solution.mdb.incomingCable.vdPercent}%`;
  wsMdb.mergeCells(incRowIdx, 2, incRowIdx, 12);
  styleDataRow(incRow);

  setColWidths(wsMdb, [15, 32, 8, 15, 13, 14, 14, 14, 12, 13, 13, 34]);

  // =========================================================================
  // SHEET 3: 3_Cable_Conduit (Master Schedule)
  // =========================================================================
  styleTitle(wsCable, 1, 'ตารางสายไฟฟ้า สายดิน และท่อร้อยสาย / รางสายรวมทั้งโครงการ (วสท. 2564)', 14);
  const cHdr = wsCable.getRow(3);
  cHdr.values = [
    'Circuit Tag',
    'ต้นทาง (From)',
    'ปลายทาง (To)',
    'รายละเอียด',
    'เฟส',
    'I Load (A)',
    'I Design (A)',
    'Breaker',
    'ชนิดและขนาดสายไฟ + สายดิน',
    'ระยะ (m)',
    'ท่อร้อยสาย / รางสาย',
    'Fill (%)',
    'VD (%)',
    'อ้างอิง วสท. / สถานะ',
  ];
  styleTableHeader(cHdr);

  let rCab = 4;
  for (const item of solution.masterCableSchedule) {
    const row = wsCable.getRow(rCab);
    row.values = [
      item.circuitTag,
      item.from,
      item.to,
      item.description,
      item.phase,
      item.loadCurrentA,
      item.designCurrentA,
      item.breakerText,
      item.cableSpecText,
      item.lengthM,
      item.racewayText,
      item.fillPercent,
      item.vdPercent,
      `${item.eitRef} [${statusLabelTh(item.status)}]`,
    ];
    [6, 7, 12, 13].forEach((c) => {
      row.getCell(c).numFmt = '#,##0.00';
    });
    styleDataRow(row);
    rCab++;
  }
  setColWidths(wsCable, [14, 22, 26, 30, 7, 12, 12, 22, 34, 10, 26, 10, 10, 34]);

  // =========================================================================
  // SHEET 4: 4_Tx_Isc_CapBank (Cross-sheet references to 1_Summary_MDB)
  // =========================================================================
  styleTitle(wsTx, 1, 'รายการคำนวณหม้อแปลงไฟฟ้า, กระแสลัดวงจร (Isc) และ Capacitor Bank', 7);

  const mdbKwRef = `'1_Summary_MDB'!F${mdbTotRowIdx}`;
  const mdbKvaRef = `'1_Summary_MDB'!H${mdbTotRowIdx}`;
  const mdbVfdRef = `'1_Summary_MDB'!I${mdbTotRowIdx}`;
  const mdbPfRef = `'1_Summary_MDB'!B${pfRowIdx}`;

  // Section A: Source / Transformer
  const txHdr = wsTx.getRow(3);
  txHdr.values = ['หัวข้อหม้อแปลง / แหล่งจ่ายต้นทาง', 'ค่าที่คำนวณได้', 'หน่วย', 'หมายเหตุ / อ้างอิง'];
  wsTx.mergeCells(3, 4, 3, 7);
  styleTableHeader(txHdr);

  const isTx = project.source.type === 'TRANSFORMER';
  let rTx = 4;
  const addKvRow = (label: string, val: ExcelJS.CellValue, unit: string, note: string, numFmt?: string) => {
    const row = wsTx.getRow(rTx);
    row.getCell(1).value = label;
    row.getCell(2).value = val;
    if (numFmt) row.getCell(2).numFmt = numFmt;
    row.getCell(3).value = unit;
    row.getCell(4).value = note;
    wsTx.mergeCells(rTx, 4, rTx, 7);
    styleDataRow(row);
    rTx++;
    return rTx - 1;
  };

  addKvRow(
    'รูปแบบแหล่งจ่ายต้นทาง',
    isTx ? 'หม้อแปลงไฟฟ้า MV/LV (3 เฟส)' : 'รับไฟแรงต่ำ 400V ตรง (Direct LV)',
    '-',
    isTx ? `${project.source.utilityHvKv} kV / ${vLL} V` : project.source.directLvSourceName
  );
  const demandKvaTxRow = addKvRow(
    'Demand Load รวม (ก่อน Cap Bank)',
    isFormula ? { formula: mdbKvaRef, result: solution.transformer.demandKvaBeforeCap } : solution.transformer.demandKvaBeforeCap,
    'kVA',
    'อ้างอิงจากตู้ MDB (1_Summary_MDB)',
    '#,##0.00'
  );
  const txKvaRow = addKvRow(
    'พิกัดหม้อแปลงที่เลือก',
    isTx ? solution.transformer.selectedKva : 0,
    'kVA',
    isTx ? `Auto แนะนำ ${solution.transformer.autoKva} kVA (%Z = ${solution.transformer.impedancePercent}%)` : 'ไม่ใช้หม้อแปลงใหม่',
    '#,##0'
  );
  addKvRow(
    '%Loading หม้อแปลง (ก่อน Cap Bank)',
    isFormula && isTx
      ? { formula: `IF(B${txKvaRow}=0,0,(B${demandKvaTxRow}/B${txKvaRow})*100)`, result: solution.transformer.loadingBeforeCapPercent }
      : solution.transformer.loadingBeforeCapPercent,
    '%',
    isTx ? `เกณฑ์ออกแบบ ≤ ${project.source.maxLoadingPercent}% (หลัง Cap Bank = ${solution.transformer.loadingAfterCapPercent}%)` : '-',
    '0.0'
  );
  addKvRow(
    'กระแสพิกัดด้านแรงสูง (HV) / อุปกรณ์ป้องกัน',
    isFormula && isTx
      ? { formula: `B${txKvaRow}/(SQRT(3)*${project.source.utilityHvKv})`, result: solution.transformer.hvRatedCurrentA }
      : solution.transformer.hvRatedCurrentA,
    'A',
    solution.transformer.hvFuseLinkText,
    '#,##0.00'
  );
  addKvRow(
    'กระแสพิกัดด้านแรงต่ำ (LV)',
    isFormula && isTx
      ? { formula: `(B${txKvaRow}*1000)/(SQRT(3)*${vLL})`, result: solution.transformer.lvRatedCurrentA }
      : solution.transformer.lvRatedCurrentA,
    'A',
    `ที่แรงดัน ${vLL} V`,
    '#,##0.0'
  );

  // Section B: Short-Circuit Table
  rTx++;
  const scHdr = wsTx.getRow(rTx);
  scHdr.values = ['จุดบัสบาร์ (Bus)', 'Isc ต้นทาง+สาย (kA)', 'Motor Contribution (kA)', 'Isc รวม (kA)', 'แนะนำ Breaker IC (kA)', 'R รวม (Ω)', 'X รวม (Ω)'];
  styleTableHeader(scHdr);
  rTx++;
  for (const b of solution.shortCircuit.buses) {
    const row = wsTx.getRow(rTx);
    row.values = [b.busName, b.iscSourceOnlyKa, b.motorContributionKa, b.iscTotalKa, b.recommendedIcKa, b.rTotalOhm, b.xTotalOhm];
    [2, 3, 4].forEach((c) => { row.getCell(c).numFmt = '#,##0.00'; });
    [6, 7].forEach((c) => { row.getCell(c).numFmt = '0.00000'; });
    styleDataRow(row);
    rTx++;
  }

  // Section C: Capacitor Bank
  rTx++;
  const capHdr = wsTx.getRow(rTx);
  capHdr.values = ['หัวข้อ Capacitor Bank & Harmonic', 'ค่าที่คำนวณได้', 'หน่วย', 'หมายเหตุ / ข้อแนะนำ วสท.'];
  wsTx.mergeCells(rTx, 4, rTx, 7);
  styleTableHeader(capHdr);
  rTx++;

  const pfActualRow = addKvRow(
    'Power Factor เดิม (ก่อนแก้ PF)',
    isFormula ? { formula: mdbPfRef, result: solution.capacitor.actualPf } : solution.capacitor.actualPf,
    '-',
    solution.capacitor.peaMeaPenaltyRisk ? 'เตือน: PF < 0.85 เสี่ยงโดนค่าปรับ กฟภ./กฟน.' : 'ผ่านเกณฑ์ กฟภ./กฟน. (≥ 0.85)',
    '0.000'
  );
  const pfTargetRow = addKvRow('Power Factor เป้าหมาย', solution.capacitor.targetPf, '-', 'ค่าแนะนำ 0.95', '0.000');
  const reqKvarRow = addKvRow(
    'kVAR ที่ต้องชดเชย (คำนวณ)',
    isFormula
      ? {
          formula: `MAX(0,${mdbKwRef}*(TAN(ACOS(B${pfActualRow}))-TAN(ACOS(B${pfTargetRow}))))`,
          result: solution.capacitor.requiredKvar,
        }
      : solution.capacitor.requiredKvar,
    'kVAR',
    'สูตร Qc = P * (tan(acos(PF1)) - tan(acos(PF2)))',
    '#,##0.0'
  );
  void reqKvarRow;
  addKvRow('ชุด Capacitor Bank ที่เลือก', solution.capacitor.selectedKvar, 'kVAR', solution.capacitor.stepsLabel, '#,##0');
  addKvRow(
    'Main CB & สายป้อน Cap Bank (1.35×Ic)',
    solution.capacitor.breakerAT,
    'AT',
    solution.capacitor.selectedKvar > 0 ? solution.capacitor.cable.cableSpecText : '-'
  );
  addKvRow(
    'สัดส่วนโหลด VFD/VSD (% ของพิกัดระบบ)',
    isFormula
      ? {
          formula: isTx
            ? `IF(B${txKvaRow}=0,0,(${mdbVfdRef}/B${txKvaRow})*100)`
            : `IF(B${demandKvaTxRow}=0,0,(${mdbVfdRef}/B${demandKvaTxRow})*100)`,
          result: solution.capacitor.vfdSharePercent,
        }
      : solution.capacitor.vfdSharePercent,
    '%',
    solution.capacitor.detunedReactorNote,
    '0.0'
  );

  setColWidths(wsTx, [36, 22, 16, 16, 20, 14, 14]);

  return wb;
}

export async function downloadExcelWorkbook(
  project: ProjectState,
  solution: ProjectSolution,
  mode: ExcelExportMode
): Promise<void> {
  const wb = await buildExcelWorkbook(project, solution, mode);
  const buffer = await wb.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const safeName = (project.meta.projectName || 'EIT-Project').replace(/[\\/:*?"<>|]/g, '_');
  const suffix = mode === 'formula' ? 'LiveFormulas' : 'BOQ_Report';
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${safeName}_${suffix}.xlsx`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
