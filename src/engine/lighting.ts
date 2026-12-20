import type {
  ComplianceIssue,
  ComplianceStatus,
  LightingProjectResult,
  LightingRoomInput,
  LightingRoomResult,
} from '../types/project';
import { getLightingUF } from './eitTables';

function worstStatus(issues: ComplianceIssue[]): ComplianceStatus {
  if (issues.some((i) => i.level === 'fail')) return 'fail';
  if (issues.some((i) => i.level === 'warn')) return 'warn';
  return 'pass';
}

export function calculateLightingRoom(room: LightingRoomInput): LightingRoomResult {
  const issues: ComplianceIssue[] = [];
  const scope = `แสงสว่าง: ${room.name}`;
  const length = Math.max(0.5, room.lengthM);
  const width = Math.max(0.5, room.widthM);
  const areaM2 = Number((length * width).toFixed(2));

  const mountingHeightM = Math.max(
    0.5,
    Number((room.ceilingHeightM - room.workPlaneHeightM - room.suspensionHeightM).toFixed(2))
  );
  const roomIndexK = Number(((length * width) / (mountingHeightM * (length + width))).toFixed(2));
  const autoUf = getLightingUF(roomIndexK, room.reflectance);
  const uf =
    room.ufOverride.mode === 'manual' && room.ufOverride.manualValue && room.ufOverride.manualValue > 0
      ? Math.min(1.0, Math.max(0.1, room.ufOverride.manualValue))
      : autoUf;
  const mf = Math.min(1.0, Math.max(0.3, room.maintenanceFactor));
  const lumens = Math.max(100, room.lumensPerFixture);
  const targetLux = Math.max(10, room.targetLux);

  const exactN = (targetLux * areaM2) / (lumens * uf * mf);
  const requiredFixtures = Math.max(1, Math.ceil(exactN));

  // Suggest grid layout proportional to room aspect ratio
  const aspect = length / width;
  const cols = Math.max(1, Math.round(Math.sqrt(requiredFixtures * aspect)));
  const rows = Math.max(1, Math.ceil(requiredFixtures / cols));
  const layoutFixtures = rows * cols;
  const finalFixtures = layoutFixtures >= requiredFixtures ? layoutFixtures : requiredFixtures;

  const actualLux = Number(((finalFixtures * lumens * uf * mf) / areaM2).toFixed(1));
  const totalWatts = Number((finalFixtures * Math.max(1, room.wattsPerFixture)).toFixed(1));
  const totalVa = Number((totalWatts / 0.9).toFixed(1)); // LED driver PF ~0.90
  const lpdWPerM2 = Number((totalWatts / areaM2).toFixed(2));

  if (actualLux < targetLux) {
    issues.push({
      id: `${room.id}-lux-fail`,
      level: 'fail',
      scope,
      message: `ความส่องสว่างเฉลี่ย ${actualLux} Lux ต่ำกว่าเกณฑ์เป้าหมาย (${targetLux} Lux)`,
      eitRef: 'มาตรฐานความส่องสว่าง วสท. / CIE',
    });
  }

  if (lpdWPerM2 > 14) {
    issues.push({
      id: `${room.id}-lpd-warn`,
      level: 'warn',
      scope,
      message: `ค่ากำลังไฟฟ้าแสงสว่างต่อพื้นที่ (LPD) = ${lpdWPerM2} W/m² ค่อนข้างสูง — แนะนำเลือกโคม LED ประสิทธิภาพสูงขึ้น (≥ 120 lm/W)`,
      eitRef: 'เกณฑ์อนุรักษ์พลังงานอาคาร (BEC / LPD)',
    });
  }

  return {
    roomId: room.id,
    name: room.name,
    areaM2,
    mountingHeightM,
    roomIndexK,
    uf,
    autoUf,
    requiredFixtures: finalFixtures,
    gridRows: rows,
    gridCols: cols,
    actualLux,
    totalWatts,
    totalVa,
    lpdWPerM2,
    status: worstStatus(issues),
    issues,
  };
}

export function calculateLightingProject(rooms: LightingRoomInput[]): LightingProjectResult {
  const results = rooms.map(calculateLightingRoom);
  const issues = results.flatMap((r) => r.issues);
  const totalAreaM2 = Number(results.reduce((s, r) => s + r.areaM2, 0).toFixed(2));
  const totalFixtures = results.reduce((s, r) => s + r.requiredFixtures, 0);
  const totalWatts = Number(results.reduce((s, r) => s + r.totalWatts, 0).toFixed(1));
  const totalKw = Number((totalWatts / 1000).toFixed(2));
  const totalKva = Number((results.reduce((s, r) => s + r.totalVa, 0) / 1000).toFixed(2));
  const averageLpdWPerM2 = totalAreaM2 > 0 ? Number((totalWatts / totalAreaM2).toFixed(2)) : 0;

  return {
    rooms: results,
    totalAreaM2,
    totalFixtures,
    totalWatts,
    totalKw,
    totalKva,
    averageLpdWPerM2,
    status: worstStatus(issues),
    issues,
  };
}
