import type { ProjectSolution, ProjectState } from '../../types/project';
import { SingleLineDiagram } from '../project/SingleLineDiagram';

export interface ReportSectionFlags {
  coverAndSld: boolean;
  transformerIscCap: boolean;
  mdbBusbar: boolean;
  mcpPumps: boolean;
  masterCables: boolean;
  lighting: boolean;
}

export function PrintReportA4({
  project,
  solution,
  sections,
}: {
  project: ProjectState;
  solution: ProjectSolution;
  sections: ReportSectionFlags;
}) {
  return (
    <div className="mx-auto max-w-[210mm] rounded-xl border border-slate-300 bg-white p-6 text-slate-900 shadow-sm print:max-w-none print:rounded-none print:border-0 print:p-0 print:shadow-none">
      {/* Engineering Title Block */}
      <div className="border-2 border-[#0F2744]">
        <div className="bg-[#0F2744] px-4 py-2.5 text-white flex items-center justify-between">
          <div>
            <div className="text-base font-bold">รายการคำนวณออกแบบระบบไฟฟ้า (ELECTRICAL DESIGN CALCULATION SHEET)</div>
            <div className="text-xs text-sky-200">
              อ้างอิงมาตรฐานการติดตั้งทางไฟฟ้าสำหรับประเทศไทย พ.ศ. 2564 (วสท. 022001-22)
            </div>
          </div>
          <div className="text-right text-xs tabular-nums">
            <div className="font-bold">{project.meta.revision || 'Rev.00'}</div>
            <div>วันที่: {project.meta.date}</div>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-x-4 gap-y-1 p-3 text-xs">
          <div><strong>โครงการ:</strong> {project.meta.projectName}</div>
          <div><strong>เจ้าของงาน:</strong> {project.meta.clientName || '-'}</div>
          <div><strong>สถานที่ตั้ง:</strong> {project.meta.location || '-'}</div>
          <div>
            <strong>ระบบไฟฟ้า:</strong> {project.system.voltageLL}/{project.system.voltageLN}V 3P 4W+G {project.system.frequencyHz}Hz (Ta={project.system.ambientAirC}°C / Tg={project.system.ambientGroundC}°C)
          </div>
          <div><strong>วิศวกรผู้ออกแบบ:</strong> {project.meta.engineerName || '-'}</div>
          <div><strong>เลขที่ใบอนุญาต กว.:</strong> {project.meta.licenseNo || '-'}</div>
        </div>
      </div>

      {/* Section 1: Executive Summary & SLD */}
      {sections.coverAndSld && (
        <div className="mt-5 space-y-3 print-avoid-break">
          <h2 className="border-b-2 border-[#0F2744] pb-1 text-sm font-bold text-[#0F2744]">
            1. สรุปภาพรวมระบบไฟฟ้าและแผนผังเส้นเดียว (Executive Summary & Single-Line Diagram)
          </h2>
          <div className="grid grid-cols-4 gap-2 text-xs tabular-nums">
            <div className="rounded border border-slate-300 p-2">
              <div className="text-[10px] text-slate-500">Demand Load รวม</div>
              <div className="font-bold">{solution.mdb.demandKva.toFixed(1)} kVA ({solution.mdb.demandKw.toFixed(1)} kW)</div>
              <div className="text-[10px]">I = {solution.mdb.demandCurrentA.toFixed(1)} A | PF {solution.mdb.combinedPf.toFixed(3)}</div>
            </div>
            <div className="rounded border border-slate-300 p-2">
              <div className="text-[10px] text-slate-500">แหล่งจ่ายต้นทาง</div>
              <div className="font-bold">
                {project.source.type === 'TRANSFORMER'
                  ? `หม้อแปลง ${solution.transformer.selectedKva} kVA`
                  : `รับไฟตรง 400V (${project.source.directLvIscKa} kA)`}
              </div>
              <div className="text-[10px]">
                {project.source.type === 'TRANSFORMER'
                  ? `Load ${solution.transformer.loadingBeforeCapPercent}% | %Z=${solution.transformer.impedancePercent}%`
                  : project.source.directLvSourceName}
              </div>
            </div>
            <div className="rounded border border-slate-300 p-2">
              <div className="text-[10px] text-slate-500">Main CB & บัสบาร์ {solution.mdb.tag}</div>
              <div className="font-bold">{solution.mdb.mainBreakerType} {solution.mdb.mainBreakerAT}AT / {solution.mdb.recommendedIcKa}kA</div>
              <div className="text-[10px]">Cu Busbar {solution.mdb.busbar.spec}</div>
            </div>
            <div className="rounded border border-slate-300 p-2">
              <div className="text-[10px] text-slate-500">Capacitor Bank & VFD</div>
              <div className="font-bold">{solution.capacitor.selectedKvar} kVAR ({solution.capacitor.stepCount}x{solution.capacitor.stepSizeKvar})</div>
              <div className="text-[10px]">VFD {solution.capacitor.vfdSharePercent}% {solution.capacitor.detunedReactorRecommended ? '(Detuned 7%)' : ''}</div>
            </div>
          </div>
          <SingleLineDiagram project={project} solution={solution} compact />
        </div>
      )}

      {/* Section 2: Transformer, Short-Circuit & Capacitor Bank */}
      {sections.transformerIscCap && (
        <div className="mt-6 space-y-3 print-break-before">
          <h2 className="border-b-2 border-[#0F2744] pb-1 text-sm font-bold text-[#0F2744]">
            2. รายการคำนวณหม้อแปลง กระแสลัดวงจร (Isc) และ Capacitor Bank
          </h2>
          {project.source.type === 'TRANSFORMER' ? (
            <table className="w-full border-collapse border border-slate-300 text-[11px] tabular-nums">
              <tbody>
                <tr className="border-b border-slate-300">
                  <td className="bg-slate-50 px-2 py-1.5 font-semibold w-1/3">พิกัดหม้อแปลงที่เลือก</td>
                  <td className="px-2 py-1.5 font-bold">{solution.transformer.selectedKva} kVA ({project.source.utilityHvKv}kV / {project.system.voltageLL}V, %Z = {solution.transformer.impedancePercent}%)</td>
                </tr>
                <tr className="border-b border-slate-300">
                  <td className="bg-slate-50 px-2 py-1.5 font-semibold">โหลดใช้งาน (%Loading)</td>
                  <td className="px-2 py-1.5">ก่อน Cap Bank: <strong>{solution.transformer.loadingBeforeCapPercent}%</strong> (Demand {solution.transformer.demandKvaBeforeCap} kVA) • หลัง Cap Bank: {solution.transformer.loadingAfterCapPercent}%</td>
                </tr>
                <tr className="border-b border-slate-300">
                  <td className="bg-slate-50 px-2 py-1.5 font-semibold">พิกัดกระแส HV / LV & อุปกรณ์ป้องกันแรงสูง</td>
                  <td className="px-2 py-1.5">HV = {solution.transformer.hvRatedCurrentA} A ({solution.transformer.hvFuseLinkText}) | LV = {solution.transformer.lvRatedCurrentA} A</td>
                </tr>
              </tbody>
            </table>
          ) : (
            <p className="text-xs">
              ระบบรับไฟแรงต่ำ 400V ตรงจาก <strong>{project.source.directLvSourceName}</strong> (Isc ต้นทาง = <strong>{project.source.directLvIscKa} kA</strong>)
            </p>
          )}

          <div className="text-xs font-bold text-slate-800 pt-1">ตารางกระแสลัดวงจร 3 เฟสแบบ Point-to-Point (รวม Motor Contribution: {solution.shortCircuit.includeMotorContribution ? 'เปิด' : 'ปิด'})</div>
          <table className="w-full border-collapse border border-slate-300 text-[11px] tabular-nums">
            <thead>
              <tr className="bg-slate-100 border-b border-slate-300">
                <th className="border-r border-slate-300 px-2 py-1 text-left">จุดบัสบาร์</th>
                <th className="border-r border-slate-300 px-2 py-1 text-right">Isc ต้นทาง+สาย (kA)</th>
                <th className="border-r border-slate-300 px-2 py-1 text-right">Motor Fault (kA)</th>
                <th className="border-r border-slate-300 px-2 py-1 text-right">Isc รวม (kA)</th>
                <th className="px-2 py-1 text-right">Breaker IC แนะนำ</th>
              </tr>
            </thead>
            <tbody>
              {solution.shortCircuit.buses.map((b) => (
                <tr key={b.busId} className="border-b border-slate-200">
                  <td className="border-r border-slate-300 px-2 py-1">{b.busName}</td>
                  <td className="border-r border-slate-300 px-2 py-1 text-right">{b.iscSourceOnlyKa.toFixed(2)}</td>
                  <td className="border-r border-slate-300 px-2 py-1 text-right">+{b.motorContributionKa.toFixed(2)}</td>
                  <td className="border-r border-slate-300 px-2 py-1 text-right font-bold">{b.iscTotalKa.toFixed(2)}</td>
                  <td className="px-2 py-1 text-right font-bold">≥ {b.recommendedIcKa} kA</td>
                </tr>
              ))}
            </tbody>
          </table>

          <div className="rounded border border-slate-300 bg-slate-50 p-2.5 text-[11px] tabular-nums">
            <div><strong>Capacitor Bank:</strong> PF เดิม {solution.capacitor.actualPf.toFixed(3)} → เป้าหมาย {solution.capacitor.targetPf} (หลังแก้ {solution.capacitor.projectedPfAfterCap.toFixed(3)}) | คำนวณ {solution.capacitor.requiredKvar} kVAR | เลือกใช้ <strong>{solution.capacitor.stepsLabel}</strong></div>
            <div className="mt-1"><strong>CB & สายป้อน (≥ 1.35×Ic):</strong> MCCB {solution.capacitor.breakerAT} AT | {solution.capacitor.selectedKvar > 0 ? solution.capacitor.cable.cableSpecText : '-'}</div>
            <div className="mt-1"><strong>การประเมินฮาร์มอนิก VFD:</strong> {solution.capacitor.detunedReactorNote}</div>
          </div>
        </div>
      )}

      {/* Section 3: MDB & Copper Busbar */}
      {sections.mdbBusbar && (
        <div className="mt-6 space-y-2 print-avoid-break">
          <h2 className="border-b-2 border-[#0F2744] pb-1 text-sm font-bold text-[#0F2744]">
            3. รายการคำนวณตู้เมนไฟฟ้าหลัก ({solution.mdb.tag} — {solution.mdb.name})
          </h2>
          <div className="grid grid-cols-2 gap-2 rounded border border-slate-300 bg-slate-50 p-2.5 text-[11px] tabular-nums">
            <div><strong>Main Breaker:</strong> {solution.mdb.mainBreakerType} {solution.mdb.mainBreakerAT} AT / {solution.mdb.recommendedIcKa} kA</div>
            <div><strong>กระแสออกแบบควบคุม:</strong> {solution.mdb.governingDesignA.toFixed(1)} A (Future Spare {project.mdb.futureSparePercent}%)</div>
            <div><strong>บัสบาร์ทองแดง:</strong> {solution.mdb.busbar.phaseBarText} | {solution.mdb.busbar.neutralBarText} | {solution.mdb.busbar.groundBarText}</div>
            <div><strong>สมดุลเฟส:</strong> L1={solution.mdb.phaseCurrentsA.l1}A / L2={solution.mdb.phaseCurrentsA.l2}A / L3={solution.mdb.phaseCurrentsA.l3}A (Unbalance {solution.mdb.imbalancePercent}%)</div>
            <div className="col-span-2"><strong>สายเมนเข้าตู้ MDB:</strong> {solution.mdb.incomingCable.cableSpecText} | {solution.mdb.incomingRaceway.displayText} | VD = {solution.mdb.incomingCable.vdPercent}%</div>
          </div>
        </div>
      )}

      {/* Section 4: MCPs & Pumps */}
      {sections.mcpPumps && (
        <div className="mt-6 space-y-4 print-break-before">
          <h2 className="border-b-2 border-[#0F2744] pb-1 text-sm font-bold text-[#0F2744]">
            4. รายการคำนวณตู้ควบคุมเครื่องสูบน้ำ (MCP) และชุดสตาร์ทมอเตอร์ (วสท. 2564 บทที่ 6)
          </h2>
          {solution.mcps.map((mcp) => (
            <div key={mcp.mcpId} className="space-y-1.5 print-avoid-break">
              <div className="rounded bg-slate-100 px-2.5 py-1.5 text-xs font-bold text-[#0F2744] tabular-nums">
                {mcp.tag} — {mcp.name} | Main CB: {mcp.mainBreakerAT}AT/{mcp.recommendedIcKa}kA | Busbar: {mcp.busbar.spec} | Feeder: {mcp.feederCable.cableSpecText} (VD {mcp.feederCable.vdPercent}%)
              </div>
              <table className="w-full border-collapse border border-slate-300 text-[10.5px] tabular-nums">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-300">
                    <th className="border-r border-slate-300 px-1.5 py-1 text-left">Tag / ปั๊ม</th>
                    <th className="border-r border-slate-300 px-1.5 py-1">kW (D/S)</th>
                    <th className="border-r border-slate-300 px-1.5 py-1">สตาร์ท</th>
                    <th className="border-r border-slate-300 px-1.5 py-1 text-right">FLA (A)</th>
                    <th className="border-r border-slate-300 px-1.5 py-1">CB (AT)</th>
                    <th className="border-r border-slate-300 px-1.5 py-1 text-left">อุปกรณ์ควบคุมในตู้ (BOM)</th>
                    <th className="border-r border-slate-300 px-1.5 py-1 text-left">สายสนาม + ท่อ</th>
                    <th className="px-1.5 py-1 text-right">VD Run/Start</th>
                  </tr>
                </thead>
                <tbody>
                  {mcp.pumps.map((p) => (
                    <tr key={p.pumpId} className="border-b border-slate-200">
                      <td className="border-r border-slate-300 px-1.5 py-1">
                        <div className="font-bold">{p.tag}</div>
                        <div className="text-[9.5px] text-slate-600">{p.name}</div>
                      </td>
                      <td className="border-r border-slate-300 px-1.5 py-1 text-center">
                        {p.ratedKw} kW<br />({p.dutyQty}D/{p.standbyQty}S)
                      </td>
                      <td className="border-r border-slate-300 px-1.5 py-1 text-center">{p.starterBom.starterLabelTh}</td>
                      <td className="border-r border-slate-300 px-1.5 py-1 text-right font-semibold">{p.flaA}</td>
                      <td className="border-r border-slate-300 px-1.5 py-1 text-center">{p.breakerAT}</td>
                      <td className="border-r border-slate-300 px-1.5 py-1 text-[9.5px]">
                        {p.starterBom.contactorMainA && `KM:${p.starterBom.contactorMainA}A `}
                        {p.starterBom.contactorDeltaA && `KΔ:${p.starterBom.contactorDeltaA}A `}
                        {p.starterBom.contactorStarA && `KY:${p.starterBom.contactorStarA}A `}
                        {p.starterBom.softStarterRatingA && `SoftStart:${p.starterBom.softStarterRatingA}A `}
                        {p.starterBom.bypassContactorA && `Bypass:${p.starterBom.bypassContactorA}A `}
                        {p.starterBom.vfdRatingKw && `VFD:${p.starterBom.vfdRatingKw}kW `}
                        | สายในตู้ {p.starterBom.internalLineWireMm2}mm²
                      </td>
                      <td className="border-r border-slate-300 px-1.5 py-1 text-[9.5px]">
                        <div>{p.fieldCable.cableSpecText}</div>
                        <div className="text-slate-500">{p.fieldRaceway.displayText}</div>
                      </td>
                      <td className="px-1.5 py-1 text-right">
                        {p.runningVdPercent.toFixed(2)}% / {p.startingVdTotalPercent.toFixed(1)}%
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ))}
        </div>
      )}

      {/* Section 5: Master Cable Schedule */}
      {sections.masterCables && (
        <div className="mt-6 space-y-2 print-break-before">
          <h2 className="border-b-2 border-[#0F2744] pb-1 text-sm font-bold text-[#0F2744]">
            5. ตารางสายไฟฟ้า สายดิน และท่อร้อยสายรวมทั้งโครงการ (Master Cable & Conduit Schedule)
          </h2>
          <table className="w-full border-collapse border border-slate-300 text-[10px] tabular-nums">
            <thead>
              <tr className="bg-slate-100 border-b border-slate-300">
                <th className="border-r border-slate-300 px-1.5 py-1 text-left">Tag</th>
                <th className="border-r border-slate-300 px-1.5 py-1 text-left">ต้นทาง → ปลายทาง</th>
                <th className="border-r border-slate-300 px-1.5 py-1 text-right">I_load (A)</th>
                <th className="border-r border-slate-300 px-1.5 py-1 text-left">Breaker</th>
                <th className="border-r border-slate-300 px-1.5 py-1 text-left">สายไฟ + สายดิน</th>
                <th className="border-r border-slate-300 px-1.5 py-1 text-right">L (m)</th>
                <th className="border-r border-slate-300 px-1.5 py-1 text-left">ท่อ / รางสาย</th>
                <th className="px-1.5 py-1 text-right">VD%</th>
              </tr>
            </thead>
            <tbody>
              {solution.masterCableSchedule.map((r) => (
                <tr key={r.id} className="border-b border-slate-200">
                  <td className="border-r border-slate-300 px-1.5 py-1 font-bold">{r.circuitTag}</td>
                  <td className="border-r border-slate-300 px-1.5 py-1">{r.from} → {r.to}</td>
                  <td className="border-r border-slate-300 px-1.5 py-1 text-right">{r.loadCurrentA.toFixed(1)}</td>
                  <td className="border-r border-slate-300 px-1.5 py-1">{r.breakerText}</td>
                  <td className="border-r border-slate-300 px-1.5 py-1 font-semibold">{r.cableSpecText}</td>
                  <td className="border-r border-slate-300 px-1.5 py-1 text-right">{r.lengthM}</td>
                  <td className="border-r border-slate-300 px-1.5 py-1">{r.racewayText}</td>
                  <td className="px-1.5 py-1 text-right">{r.vdPercent.toFixed(2)}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Section 6: Lighting */}
      {sections.lighting && solution.lighting.rooms.length > 0 && (
        <div className="mt-6 space-y-2 print-avoid-break">
          <h2 className="border-b-2 border-[#0F2744] pb-1 text-sm font-bold text-[#0F2744]">
            6. รายการคำนวณระบบแสงสว่าง (Lumen Method)
          </h2>
          <table className="w-full border-collapse border border-slate-300 text-[10.5px] tabular-nums">
            <thead>
              <tr className="bg-slate-100 border-b border-slate-300">
                <th className="border-r border-slate-300 px-2 py-1 text-left">ห้อง / พื้นที่</th>
                <th className="border-r border-slate-300 px-2 py-1 text-right">พื้นที่ (m²)</th>
                <th className="border-r border-slate-300 px-2 py-1 text-right">K / UF</th>
                <th className="border-r border-slate-300 px-2 py-1 text-right">จำนวนโคม</th>
                <th className="border-r border-slate-300 px-2 py-1 text-right">Lux จริง</th>
                <th className="px-2 py-1 text-right">กำลังรวม (W) / LPD</th>
              </tr>
            </thead>
            <tbody>
              {solution.lighting.rooms.map((rm) => (
                <tr key={rm.roomId} className="border-b border-slate-200">
                  <td className="border-r border-slate-300 px-2 py-1">{rm.name}</td>
                  <td className="border-r border-slate-300 px-2 py-1 text-right">{rm.areaM2}</td>
                  <td className="border-r border-slate-300 px-2 py-1 text-right">{rm.roomIndexK} / {rm.uf}</td>
                  <td className="border-r border-slate-300 px-2 py-1 text-right font-bold">{rm.requiredFixtures} ({rm.gridRows}×{rm.gridCols})</td>
                  <td className="border-r border-slate-300 px-2 py-1 text-right">{rm.actualLux} Lux</td>
                  <td className="px-2 py-1 text-right">{rm.totalWatts} W ({rm.lpdWPerM2} W/m²)</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Engineer Signature Block */}
      <div className="mt-8 grid grid-cols-2 gap-8 border-t border-slate-300 pt-6 text-xs print-avoid-break">
        <div className="text-center">
          <div className="h-12" />
          <div className="mx-auto w-56 border-t border-slate-500 pt-1 font-semibold">
            ({project.meta.engineerName || '...................................................'})
          </div>
          <div className="text-slate-600">วิศวกรไฟฟ้าผู้ออกแบบ / คำนวณ</div>
          <div className="text-slate-500">ใบอนุญาต กว.: {project.meta.licenseNo || '..........................'}</div>
        </div>
        <div className="text-center">
          <div className="h-12" />
          <div className="mx-auto w-56 border-t border-slate-500 pt-1 font-semibold">
            (...................................................)
          </div>
          <div className="text-slate-600">ผู้ตรวจสอบ / ผู้อนุมัติแบบ</div>
          <div className="text-slate-500">วันที่: {project.meta.date}</div>
        </div>
      </div>
    </div>
  );
}
