# EIT 3-Phase Electrical Design Calculator Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build an offline-first, project-linked Thai 3-phase electrical engineering design calculator anchored to EIT 2564 (วสท. 2564) for water pumps (DOL, Star-Delta, Soft Starter, VFD/VSD), MCPs, MDBs, transformers/direct LV feeds, short-circuit, capacitor banks, cables, conduits/raceways, and lighting, with A4 Thai PDF export, dual-mode Excel (`.xlsx`) export (BOQ & live cross-sheet formulas), and a zero-install single-file portable HTML build.

**Architecture:** Pure, framework-independent TypeScript engineering engine (`src/engine/`) backed by verified EIT 2564 lookup tables and unit tests, orchestrated by a non-circular two-pass `solveProject()` DAG solver (`Pump/Motor → MCP → MDB → Transformer/Source → Short-Circuit → Capacitor Bank → Pass 2 Starting Voltage Dip → Master Cable Schedule`). A React + Tailwind CSS workbench UI consumes the solved state with uniform `Auto | Manual` equipment overrides, renders an interactive SVG Single-Line Diagram, exports A4 Thai print reports + dual-mode `exceljs` workbooks, and builds to both `dist/` and a self-contained `dist-portable/EIT-Electrical-Calc.html`.

**Tech Stack:** TypeScript 5, React 19, Vite 6, Tailwind CSS 4, Lucide React, ExcelJS, `vite-plugin-singlefile`, Vitest.

**Spec:** [2026-12-20-eit-electrical-design-calc-design.md](file:///d:/AI%20Project/docs/superpowers/specs/2026-12-20-eit-electrical-design-calc-design.md)

## Global Constraints

- Standard reference: **วสท. 2564 (EIT 022001-22)**; authoritative installation groups are `GROUP_2` (conduit in air), `GROUP_5` (buried conduit), `GROUP_6` (direct buried), `GROUP_7` (cable tray/ladder in free air).
- `IEC01_THW` is strictly disallowed in `GROUP_5` and `GROUP_6`; underground requires `NYY` or `CV_XLPE`.
- Core configurations: `1C` (all cable types), `3C` (+ separate G), and `4C` (`NYY` & `CV_XLPE`).
- System defaults: `400/230V` 3-phase 50Hz (selectable `380/220V`, `400/230V`, `415/240V`), ambient air `40°C`, ground `30°C`, HV `22 kV (PEA)` or `24 kV (MEA)`.
- Source topology supports both `TRANSFORMER` and `DIRECT_LV` (400V direct feed with user-entered upstream $I_{sc}$ kA).
- Every major sized equipment item uses `{ mode: 'auto' | 'manual', manualValue?: T }` with immediate downstream propagation and live EIT Pass/Warn/Fail re-validation.
- Zero runtime backend or CDN-only dependencies; offline Thai system font stack (`'Sarabun', 'TH Sarabun New', 'Tahoma', 'Segoe UI', sans-serif`).
- On Windows PowerShell, invoke npm via `npm.cmd` (ExecutionPolicy blocks `npm.ps1`).

## Review Focus

1. **Underground `IEC01_THW` selection:** Selecting `IEC01_THW` with `GROUP_5` or `GROUP_6` must return `status: 'fail'` with an explicit EIT 2564 violation message (never silently compute an ampacity). -> Tested in Task 2.
2. **Manual undersized override propagation:** Overriding a cable, breaker, or transformer manually below EIT requirements must propagate the smaller size into VD, conduit fill, $I_{sc}$, and `%Loading` and emit explicit `fail` issues without throwing. -> Tested in Task 2 & Task 4.
3. **Zero-load / all-standby / empty MCP or empty Lighting list:** An MCP with 0 duty pumps (all standby) or a project with 0 lighting rooms must not divide by zero (`NaN`/`Infinity`) in PF, VD, busbar, transformer, or Excel export. -> Tested in Task 3, Task 4 & Task 5.
4. **High-VFD harmonic share & PF already above target:** When VFD share > 15% of transformer/demand kVA, Capacitor Bank must trigger the 7% Detuned Reactor (189 Hz) warning; when actual PF ≥ target PF (e.g., all-VFD plant at PF 0.95), required kVAR must clamp cleanly to `0` (never negative). -> Tested in Task 4.
5. **`DIRECT_LV` mode end-to-end & portable Excel export:** Switching source mode to `DIRECT_LV` must bypass transformer sizing cleanly across solver, SLD, PDF report, and both Excel export modes (`boq` and `formula`) without broken cell references or `#DIV/0!`. -> Tested in Task 4 & Task 5.

---

## File Structure Map

```text
d:\AI Project\
├── package.json
├── tsconfig.json
├── vite.config.ts
├── vite.config.portable.ts
├── index.html
├── src/
│   ├── main.tsx
│   ├── App.tsx
│   ├── index.css
│   ├── types/
│   │   └── project.ts               # All input/output types, OverrideField, EIT status types
│   ├── engine/
│   │   ├── eitTables.ts             # Verified EIT 2564 ampacity, Ca, Cg, OD, R/X, conduits, busbars, Tx, motors, lighting presets
│   │   ├── cable.ts                 # Cable sizing, parallel runs, VD, EIT Table 4-2 ground wire
│   │   ├── conduit.ts               # Conduit (PVC/EMT/IMC/RSC), Wireway (20%), Cable Tray width
│   │   ├── motor.ts                 # Hydraulic Q/H estimator, DOL/Star-Delta/Softstart/VFD sizing & starting VD
│   │   ├── mcp.ts                   # Multi-motor Duty/Standby MCP aggregation (EIT Ch. 6)
│   │   ├── lighting.ts              # Lumen Method room & project lighting calculations
│   │   ├── mdb.ts                   # MDB aggregation, phase balance, Main CB, copper busbar, incoming cable
│   │   ├── transformer.ts           # Transformer (22/24kV->400V) & Direct 400V LV source solver
│   │   ├── shortCircuit.ts          # Point-to-point Isc (Tx/Source -> MDB -> MCPs) + motor fault contribution
│   │   ├── capacitor.ts             # PF correction, step bank, 1.35x CB/cable, VFD 7% detuned reactor check
│   │   └── projectSolver.ts         # Full non-circular 2-pass project solver + Master Cable Schedule
│   ├── data/
│   │   └── sampleProject.ts         # Default realistic Thai 3-phase pumping station sample & blank factory
│   ├── export/
│   │   └── excelExport.ts           # ExcelJS 5-sheet export in both 'boq' and 'formula' modes
│   ├── state/
│   │   └── ProjectContext.tsx       # React state, localStorage persistence, JSON import/export
│   └── components/
│       ├── common/                  # StatusBadge, OverrideControl, Card, NumberInput
│       ├── layout/                  # AppShell (Top bar + Sidebar)
│       ├── project/                 # OverviewView, SingleLineDiagram, McpPumpsView, MdbBusbarView, TransformerCapIscView, LightingView, MasterCableScheduleView
│       ├── quick/                   # QuickCalculatorsView (5 standalone tools)
│       └── report/                  # ReportExportView, PrintReportA4
└── tests/
    └── engine/
        ├── eitTables.test.ts
        ├── cableConduit.test.ts
        ├── motorMcp.test.ts
        ├── mdbTxIscCapLighting.test.ts
        └── excelExport.test.ts
```

---

### Task 1: Project Scaffold, Core Domain Types & EIT 2564 Lookup Tables

**Files:**
- Create: `package.json`, `tsconfig.json`, `vite.config.ts`, `vite.config.portable.ts`, `index.html`, `src/index.css`, `src/main.tsx`, `src/App.tsx`
- Create: `src/types/project.ts`
- Create: `src/engine/eitTables.ts`
- Test: `tests/engine/eitTables.test.ts`

**Interfaces:**
- Produces in `src/types/project.ts`:
  - `OverrideField<T> = { mode: 'auto' | 'manual'; manualValue?: T }`
  - `ComplianceStatus = 'pass' | 'warn' | 'fail'`
  - `ComplianceIssue = { id: string; level: ComplianceStatus; scope: string; message: string; eitRef?: string }`
  - `CableType = 'IEC01_THW' | 'NYY' | 'CV_XLPE'`
  - `CoreConfig = '1C' | '3C' | '4C'`
  - `InstallationGroup = 'GROUP_2' | 'GROUP_5' | 'GROUP_6' | 'GROUP_7'`
  - `StarterType = 'DOL' | 'STAR_DELTA' | 'SOFT_STARTER' | 'VFD_VSD'`
  - `SourceType = 'TRANSFORMER' | 'DIRECT_LV'`
  - `ConduitType = 'PVC' | 'EMT' | 'IMC' | 'RSC'`
  - `RacewayType = ConduitType | 'WIREWAY' | 'CABLE_TRAY'`
  - `PhaseAssignment = '3P' | 'L1' | 'L2' | 'L3'`
  - Full input & result interfaces (`SystemConfig`, `ProjectMeta`, `PumpInput`, `McpInput`, `MdbFeederInput`, `MdbConfig`, `SourceConfig`, `CapacitorConfig`, `LightingRoomInput`, `ProjectState`, `ProjectSolution`).
- Produces in `src/engine/eitTables.ts`:
  - `STANDARD_WIRE_SIZES: readonly number[]` (`1.5`..`500`)
  - `STANDARD_BREAKER_AT: readonly number[]` (`16`..`4000`)
  - `STANDARD_BREAKER_IC_KA: readonly number[]` (`10, 16, 25, 36, 50, 65, 85`)
  - `STANDARD_TX_KVA: readonly TransformerCatalogItem[]` (`50`..`2500`)
  - `COPPER_BUSBAR_CATALOG: readonly BusbarCatalogItem[]` (`20×5`..`3×100×10`)
  - `MOTOR_KW_CATALOG: readonly MotorCatalogItem[]` (`0.75`..`315 kW` with default `eff`, `pf`, `eit400vFla`)
  - `CONDUIT_CATALOG: Record<ConduitType, readonly ConduitSizeItem[]>`
  - `WIREWAY_CATALOG: readonly WirewaySizeItem[]`
  - `CABLE_TRAY_WIDTHS_MM: readonly number[]`
  - `LIGHTING_PRESETS: readonly LightingPreset[]`
  - `getCableAmpacity(cableType: CableType, coreConfig: CoreConfig, group: InstallationGroup, sizeMm2: number): { ampacity: number | null; eitTableRef: string; disallowedReason?: string }`
  - `getAmbientFactorCa(cableType: CableType, group: InstallationGroup, ambientC: number): number`
  - `getGroupingFactorCg(circuitCount: number, spacedOnTray?: boolean): number`
  - `getCableImpedance(cableType: CableType, sizeMm2: number, magneticConduit?: boolean): { rOhmPerKm: number; xOhmPerKm: number }`
  - `getCableOuterDiameter(cableType: CableType, coreConfig: CoreConfig, sizeMm2: number): number`
  - `getGroundWireSizeEit(breakerAT: number, phaseSizeMm2: number): number`
  - `getLightingUF(roomIndexK: number, reflectance?: '70_50_20' | '50_30_10'): number`

- [ ] **Step 1: Initialize git repo & install dependencies**
  - Run `git init` in `d:\AI Project`, add `.gitignore` (`node_modules/`, `dist/`, `dist-portable/`, `.vite/`), create `package.json` with scripts (`dev`, `build`, `build:portable`, `test`, `typecheck`) and install `react`, `react-dom`, `lucide-react`, `exceljs`, `typescript`, `vite`, `@vitejs/plugin-react`, `vite-plugin-singlefile`, `tailwindcss`, `@tailwindcss/vite`, `vitest`, `@types/react`, `@types/react-dom`.
  - Configure `vite.config.ts` (standard web build) and `vite.config.portable.ts` (uses `viteSingleFile()`, builds single self-contained HTML into `dist-portable/EIT-Electrical-Calc.html`).

- [ ] **Step 2: Write failing tests in `tests/engine/eitTables.test.ts`**
  - Assert `STANDARD_WIRE_SIZES` spans `1.5` to `500` (18 standard sizes).
  - Assert `getCableAmpacity('IEC01_THW', '1C', 'GROUP_2', 16)` returns valid ampacity (`68`–`76` A range per EIT 2564 Table 5-20 at 40°C) and `eitTableRef` mentioning `5-20`.
  - Assert `getCableAmpacity('IEC01_THW', '1C', 'GROUP_5', 16).ampacity === null` and `disallowedReason` is non-empty (EIT 2564 disallows IEC 01 underground).
  - Assert `getCableAmpacity('CV_XLPE', '3C', 'GROUP_7', 35).ampacity > getCableAmpacity('NYY', '3C', 'GROUP_7', 35).ampacity` (90°C XLPE > 70°C PVC).
  - Assert ampacity is strictly increasing with wire size across all allowed `(cableType, coreConfig, group)` combinations.
  - Assert `getAmbientFactorCa('IEC01_THW', 'GROUP_2', 40) === 1.0` and `getAmbientFactorCa('CV_XLPE', 'GROUP_5', 30) === 1.0`.
  - Assert `getGroundWireSizeEit(100, 35) === 10`, `getGroundWireSizeEit(400, 185) === 35`, and `getGroundWireSizeEit(100, 6) === 6` (capped at phase size).

- [ ] **Step 3: Run test to verify it fails**
  - Run: `npm.cmd test -- tests/engine/eitTables.test.ts`
  - Expected: FAIL because `src/engine/eitTables.ts` does not exist yet.

- [ ] **Step 4: Implement `src/types/project.ts` and `src/engine/eitTables.ts`**
  - Define complete domain types in `src/types/project.ts`.
  - Implement verified EIT 2564 lookup tables in `src/engine/eitTables.ts` with exact table citations (`ตารางที่ 5-20`, `5-22`, `5-23`, `5-24`, `5-27`, `5-28`, `5-29`, `5-30`, `5-43`, `5-44`, `4-2`, `6-1`), Thai Yazaki / Bangkok Cable reference ODs and operating-temp $R, X$ values, DIN 43671 copper busbar ratings at 40°C ambient, and Thai lighting presets.

- [ ] **Step 5: Run tests & typecheck**
  - Run: `npm.cmd test -- tests/engine/eitTables.test.ts` and `npm.cmd run typecheck`
  - Expected: PASS (0 TS errors).

- [ ] **Step 6: Commit**
  - Commit scaffold, types, EIT tables, and tests.

---

### Task 2: Cable Sizing, Voltage Drop, Grounding & Conduit/Raceway Engine

**Files:**
- Create: `src/engine/cable.ts`
- Create: `src/engine/conduit.ts`
- Test: `tests/engine/cableConduit.test.ts`

**Interfaces:**
- Consumes: `src/types/project.ts`, `src/engine/eitTables.ts`
- Produces in `src/engine/cable.ts`:
  - `calculateCable(input: CableCalcInput): CableCalcResult`
    - Input includes `designCurrentA`, `loadCurrentA`, `breakerAT`, `isMotorBranch`, `phase: PhaseAssignment`, `voltageLL`, `voltageLN`, `powerFactor`, `lengthM`, `cableType`, `coreConfig`, `group`, `ambientC`, `groupingCount`, `spacedOnTray`, `maxVdPercent`, `sizeOverride: OverrideField<number>`, `parallelOverride: OverrideField<number>`, `groundOverride?: OverrideField<number>`.
    - Result returns `sizeMm2`, `parallelRuns`, `groundSizeMm2`, `baseAmpacityA`, `ca`, `cg`, `effectiveAmpacityA`, `vdVolts`, `vdPercent`, `upsizedForVd`, `rOhmPerKm`, `xOhmPerKm`, `cableSpecText`, `eitRef`, `status`, `issues`.
- Produces in `src/engine/conduit.ts`:
  - `calculateConduit(input: ConduitCalcInput): ConduitCalcResult` (takes `conduitType`, `wires: Array<{ cableType: CableType; coreConfig: CoreConfig; sizeMm2: number; count: number }>`, `sizeOverride?: OverrideField<string>` -> returns `tradeSize`, `internalAreaMm2`, `totalWireAreaMm2`, `fillPercent`, `maxAllowedFillPercent`, `totalWireCount`, `status`, `issues`, `eitRef`).
  - `calculateWireway(input: WirewayCalcInput): WirewayCalcResult` (20% max fill, >30 current-carrying conductors warning).
  - `calculateCableTray(input: CableTrayCalcInput): CableTrayCalcResult` (single-layer OD sum + touching/spaced + spare %, picks next standard tray width).

- [ ] **Step 1: Write failing tests in `tests/engine/cableConduit.test.ts`**
  - Test 3-phase motor branch cable sizing (`designCurrentA = 1.25 * 55A`, `CV_XLPE`, `3C`, `GROUP_7`, 30m, 40°C): passes ampacity & VD ≤ 2%, returns valid `groundSizeMm2`.
  - Test VD auto-upsizing: long 180m run at 40A upsizes conductor beyond ampacity minimum and sets `upsizedForVd: true` with `vdPercent <= maxVdPercent`.
  - Test Review Focus #1: `IEC01_THW` in `GROUP_5` or `GROUP_6` returns `status: 'fail'` with explicit EIT 2564 underground prohibition issue.
  - Test Review Focus #2: Manual override `sizeOverride: { mode: 'manual', manualValue: 4 }` for a 100A feeder propagates `4 mm²` into VD and returns `status: 'fail'` for ampacity & VD without throwing.
  - Test parallel runs auto-selection when design current exceeds single 240 mm² cable (e.g., 650A main feeder selects `parallelRuns >= 2`).
  - Test conduit fill rules: 1 wire ≤ 53%, 2 wires ≤ 31%, 3+ wires ≤ 40%; mixed Star-Delta 6×16mm² + 1×10mm² G in EMT/PVC calculates exact fill % and selects smallest passing trade size; manual undersized conduit returns `status: 'fail'`.
  - Test wireway 20% fill limit and >30 conductors warning; cable tray width calculation with 25% spare.

- [ ] **Step 2: Run test to verify it fails**
  - Run: `npm.cmd test -- tests/engine/cableConduit.test.ts`
  - Expected: FAIL (module not found).

- [ ] **Step 3: Implement `src/engine/cable.ts` and `src/engine/conduit.ts`**
  - Implement ampacity, derating, parallel run search, VD check/upsize, EIT Table 4-2 grounding, and conduit/wireway/cable tray sizing with full `Auto | Manual` override support.

- [ ] **Step 4: Run tests & verify PASS**
  - Run: `npm.cmd test -- tests/engine/cableConduit.test.ts`
  - Expected: PASS.

- [ ] **Step 5: Commit**

---

### Task 3: Pump/Motor & Starter Engine (DOL, Star-Delta, Soft Starter, VFD/VSD) + MCP Aggregation

**Files:**
- Create: `src/engine/motor.ts`
- Create: `src/engine/mcp.ts`
- Test: `tests/engine/motorMcp.test.ts`

**Interfaces:**
- Consumes: `src/types/project.ts`, `src/engine/eitTables.ts`, `src/engine/cable.ts`, `src/engine/conduit.ts`
- Produces in `src/engine/motor.ts`:
  - `estimateHydraulicPump(input: HydraulicPumpInput): HydraulicPumpResult` (`flowM3h`, `headM`, `fluidSg`, `pumpEff`, `safetyMargin` -> `hydraulicKw`, `shaftKw`, `requiredMotorKw`, `recommendedStandardKw`).
  - `calculatePumpMotor(pump: PumpInput, sys: SystemConfig, upstreamImp?: UpstreamImpedanceContext): PumpCalcResult`
    - Computes FLA (`calculated` | `eit_table` | `manual`), `lineInputCurrentA` (uses `1.08 * FLA` for VFD/VSD, `FLA` otherwise), `effectiveLinePf` (`0.95` for VFD/VSD, motor PF otherwise), `breakerAT` (with `Auto | Manual` override and EIT 250% check), starter BOM (`contactors`, `overloadRelayRange`, `softStarterRatingA`, `vfdRatingKw`, `internalLineWireMm2`, `lineReactorRecommended`, `dvDtFilterWarning`), field cable (`calculateCable`, 6-wire `0.58 * FLA` with `Cg` adjustment for Star-Delta), field raceway (`calculateConduit` / `calculateCableTray`), running VD %, starting VD % (full path with upstream impedance when supplied), and EIT issues.
- Produces in `src/engine/mcp.ts`:
  - `calculateMcp(mcp: McpInput, sys: SystemConfig, upstreamImp?: UpstreamImpedanceContext): McpCalcResult`
    - Aggregates all pumps in the MCP (Duty vs. Standby, or `allRunning` toggle) + `auxLoadKva`.
    - Computes Connected kW/kVA, Running Duty kW/kVAR/kVA/Amps/PF (using VFD line-side PF for VFD pumps), `vfdDutyKva`, `nonVfdDutyFlas`, EIT Chapter 6 `designAmpacityA = 1.25 * maxDuty + sumOtherDuty + 1.25 * auxA`, `maxMainBreakerA = maxDutyCb + sumOtherDuty + auxA`, Main CB (with override), MCP Copper Busbar (with override), and MCP Feeder Cable + Raceway (MDB → MCP) with cumulative VD check (≤ 5%).

- [ ] **Step 1: Write failing tests in `tests/engine/motorMcp.test.ts`**
  - Test `estimateHydraulicPump`: $Q = 100\text{ m}^3/\text{h}$, $H = 40\text{ m}$, $\eta_p = 0.70$, margin 15% → $P_{\text{hyd}} \approx 10.90\text{ kW}$, $P_{\text{shaft}} \approx 15.57\text{ kW}$, `requiredMotorKw ≈ 17.91`, `recommendedStandardKw === 18.5`.
  - Test **DOL** 7.5 kW 400V: FLA ~14.8A, `kStart = 6.5`, 3-wire cable ≥ `1.25 × FLA`, `KM >= FLA`, OLR covers `1.0–1.15 × FLA`.
  - Test **Star-Delta** 30 kW 400V: `kStart = 2.5`, internal line wire sized for `1.25 × FLA`, field branch cable is 6 conductors sized for `1.25 × 0.58 × FLA` with grouping factor `Cg = 0.80` (2 circuits in conduit), `KM/KDelta >= 0.58 × FLA`, `KY >= 0.33 × FLA`, OLR at `0.58 × FLA`.
  - Test **Soft Starter** 22 kW 400V: `kStart = 3.5`, Soft Starter rated `>= FLA` (or `1.15 × FLA` heavy duty), optional Bypass Contactor `>= FLA`.
  - Test **VFD/VSD** 15 kW 400V (length 65m): `kStart = 1.2`, `effectiveLinePf === 0.95`, `lineInputCurrentA ≈ 1.08 × FLA`, emits `dvDtFilterWarning` because length > 50m, flags `lineReactorRecommended`.
  - Test `calculateMcp` with `2 Duty + 1 Standby × 30 kW Star-Delta`: running demand sums only 2 Duty motors (excludes 1 Standby), `designAmpacityA === 1.25 * I_1 + I_2 + 1.25 * I_aux`.
  - Test Review Focus #3: MCP with `0` duty pumps (all standby) and `0` aux kVA produces `0` amps, `PF = 1.0`, no `NaN`/`Infinity`.

- [ ] **Step 2: Run test to verify it fails**
  - Run: `npm.cmd test -- tests/engine/motorMcp.test.ts`
  - Expected: FAIL.

- [ ] **Step 3: Implement `src/engine/motor.ts` and `src/engine/mcp.ts`**

- [ ] **Step 4: Run tests & verify PASS**
  - Run: `npm.cmd test -- tests/engine/motorMcp.test.ts`
  - Expected: PASS.

- [ ] **Step 5: Commit**

---

### Task 4: MDB, Transformer/Direct LV, Short-Circuit, Capacitor Bank, Lighting & 2-Pass Project Solver

**Files:**
- Create: `src/engine/lighting.ts`
- Create: `src/engine/mdb.ts`
- Create: `src/engine/transformer.ts`
- Create: `src/engine/shortCircuit.ts`
- Create: `src/engine/capacitor.ts`
- Create: `src/engine/projectSolver.ts`
- Create: `src/data/sampleProject.ts`
- Test: `tests/engine/mdbTxIscCapLighting.test.ts`

**Interfaces:**
- Consumes: Tasks 1–3 (`eitTables`, `cable`, `conduit`, `motor`, `mcp`)
- Produces:
  - `calculateLightingRoom(room: LightingRoomInput): LightingRoomResult`
  - `calculateLightingProject(rooms: LightingRoomInput[]): LightingProjectResult`
  - `calculateMdb(input: MdbCalcInput): MdbCalcResult` (aggregates MCPs + Aux/Lighting/Spare feeders with `3P/L1/L2/L3` phase balance, computes `max(EIT multi-motor, Demand × (1+Spare%))` before Cap Bank, sizes Main CB, Copper Busbar L1-L3/N/G, Incoming Cable/Tray)
  - `calculateSourceAndTransformer(input: TransformerCalcInput): TransformerCalcResult` (supports `TRANSFORMER` with `%Loading ≤ 80%` on `S_demand` before spare/Cap Bank + post-Cap-Bank informational `%Loading`, AND `DIRECT_LV` with user-entered source $I_{sc}$)
  - `calculateShortCircuit(input: ShortCircuitInput): ShortCircuitResult` (radial point-to-point `Source/Tx → MDB → each MCP` + toggleable Non-VFD motor fault contribution $\approx 4 \times I_{FL}$, recommends minimum Breaker IC kA per bus)
  - `calculateCapacitorBank(input: CapacitorCalcInput): CapacitorCalcResult` (PF correction, PEA/MEA < 0.85 warning, step bank, 1.35× CB/Cable, VFD share > 15% → 7% Detuned Reactor 189 Hz alert, clamps kVAR ≥ 0)
  - `solveProject(project: ProjectState): ProjectSolution` (Pass 1 solves Lighting → MCPs → MDB → Source/Tx → Short-Circuit → Capacitor Bank; Pass 2 recomputes Pump Starting Voltage Dip using actual Source/Tx $S_{sc}$, MDB Incoming Cable impedance, and MCP Feeder Cable impedance; builds consolidated `masterCableSchedule` and `allIssues`)
  - `createSampleProject(): ProjectState` & `createEmptyProject(): ProjectState`

- [ ] **Step 1: Write failing tests in `tests/engine/mdbTxIscCapLighting.test.ts`**
  - Test `calculateLightingRoom`: 10m × 8m Pump Room, target 200 Lux, 40W / 4800 lm LED, MF 0.70 → computes Room Index $K$, fixture count $N$, `actualLux >= 200`, `lpdWPerM2`, `status === 'pass'`; empty room list returns `totalWatts === 0`, no `NaN` (Review Focus #3).
  - Test `calculateMdb` phase imbalance: adding 1-phase loads unevenly on `L1` yields non-zero `imbalancePercent` and sizes `designCurrentA` from `max(I_L1, I_L2, I_L3)`.
  - Test `calculateCapacitorBank` Review Focus #4:
    - Low PF (0.78) flags PEA/MEA < 0.85 penalty warning and calculates positive `requiredKvar`, step bank, and CB/cable ≥ `1.35 × Ic`.
    - High PF (0.96 ≥ target 0.95) clamps `requiredKvar === 0`, `selectedKvar === 0` (no negative values).
    - VFD share > 15% sets `detunedReactorRecommended: true` (`7% / 189 Hz`).
  - Test `calculateShortCircuit`: toggling `includeMotorContribution` ON increases MDB `iscTotalKa` relative to `iscSourceOnlyKa` by ~`4 × Σ(non-VFD duty FLA) / 1000` (VFD motors contribute 0).
  - Test `solveProject(createSampleProject())` end-to-end in `TRANSFORMER` mode: valid Transformer kVA (`%Loading <= 80%`), valid MDB Busbar & Main CB, populated `masterCableSchedule`, valid Pass 2 Starting Voltage Dip including Tx + Incoming + MCP + Pump path, zero `NaN` values.
  - Test Review Focus #5: `solveProject` with `source.type = 'DIRECT_LV'` (`directLvIscKa = 25`) skips Transformer kVA selection cleanly, computes MDB & MCP attenuated $I_{sc}$, VFD harmonic share relative to MDB demand kVA, and completes with zero `NaN`.
  - Test Review Focus #2: Manual undersized Transformer override (`50 kVA` for the sample project) sets `%Loading > 100%` and `status: 'fail'`.

- [ ] **Step 2: Run test to verify it fails**
  - Run: `npm.cmd test -- tests/engine/mdbTxIscCapLighting.test.ts`
  - Expected: FAIL.

- [ ] **Step 3: Implement `lighting.ts`, `mdb.ts`, `transformer.ts`, `shortCircuit.ts`, `capacitor.ts`, `projectSolver.ts`, and `sampleProject.ts`**

- [ ] **Step 4: Run entire engine test suite & verify PASS**
  - Run: `npm.cmd test`
  - Expected: All tests PASS.

- [ ] **Step 5: Commit**

---

### Task 5: Dual-Mode Excel (`.xlsx`) Export Engine (BOQ Mode & Cross-Sheet Live Formula Mode)

**Files:**
- Create: `src/export/excelExport.ts`
- Test: `tests/engine/excelExport.test.ts`

**Interfaces:**
- Consumes: `src/types/project.ts`, `src/engine/projectSolver.ts`
- Produces in `src/export/excelExport.ts`:
  - `export type ExcelExportMode = 'boq' | 'formula'`
  - `buildExcelWorkbook(project: ProjectState, solution: ProjectSolution, mode: ExcelExportMode): Promise<ExcelJS.Workbook>`
  - `downloadExcelWorkbook(project: ProjectState, solution: ProjectSolution, mode: ExcelExportMode): Promise<void>` (triggers browser `.xlsx` Blob download with UTF-8 filename).
  - Generates 5 sheets with styled navy headers, borders, Thai labels, number formats (`#,##0.00`, `0.0%`), and auto-sized column widths:
    1. `1_Summary_MDB`
    2. `2_MCP_Pumps`
    3. `3_Cable_Conduit`
    4. `4_Tx_Isc_CapBank`
    5. `5_Lighting`
  - In `'boq'` mode: clean formatted calculated numbers + `SUM` formulas in total rows.
  - In `'formula'` mode: exact dynamic row tracking producing live Excel formulas inside `2_MCP_Pumps` (FLA, Duty kW/kVAR/kVA, MCP SUM & EIT 1.25×MAX+SUM-MAX), `5_Lighting` (Area, K, ROUNDUP Fixtures, Actual Lux, Watts, LPD), `1_Summary_MDB` (cross-sheet refs to `'2_MCP_Pumps'!` and `'5_Lighting'!`, `SQRT(P^2+Q^2)`, `PF = P/S`, Spare Amps), and `4_Tx_Isc_CapBank` (cross-sheet refs to `'1_Summary_MDB'!` for `%Loading`, `HV/LV Amps`, `TAN(ACOS(...))` kVAR, `VFD Share %`), guarding denominators with `IF(..., 0, ...)` to prevent `#DIV/0!`.

- [ ] **Step 1: Write failing tests in `tests/engine/excelExport.test.ts`**
  - Test `buildExcelWorkbook(sample, solution, 'boq')`: verifies all 5 sheet names exist, Thai headers preserved, `SUM` formula present in summary rows, buffer writes cleanly (`workbook.xlsx.writeBuffer()` length > 5000 bytes).
  - Test `buildExcelWorkbook(sample, solution, 'formula')`: verifies `2_MCP_Pumps` contains live FLA formula (`SQRT(3)`), `1_Summary_MDB` contains cross-sheet references to `'2_MCP_Pumps'!` and `'5_Lighting'!`, and `4_Tx_Isc_CapBank` contains cross-sheet references to `'1_Summary_MDB'!` with `TAN(ACOS(`.
  - Test Review Focus #3 & #5: `buildExcelWorkbook` works cleanly on both an empty lighting / zero-duty project AND a `DIRECT_LV` project in both `'boq'` and `'formula'` modes without throwing or emitting invalid/NaN cell values.

- [ ] **Step 2: Run test to verify it fails**
  - Run: `npm.cmd test -- tests/engine/excelExport.test.ts`
  - Expected: FAIL.

- [ ] **Step 3: Implement `src/export/excelExport.ts`**

- [ ] **Step 4: Run tests & verify PASS**
  - Run: `npm.cmd test -- tests/engine/excelExport.test.ts`
  - Expected: PASS.

- [ ] **Step 5: Commit**

---

### Task 6: State Management, Persistence, App Shell, Overview Dashboard & Interactive SVG Single-Line Diagram

**Files:**
- Create: `src/state/ProjectContext.tsx`
- Create: `src/components/common/StatusBadge.tsx`
- Create: `src/components/common/OverrideControl.tsx`
- Create: `src/components/common/Card.tsx`
- Create: `src/components/layout/AppShell.tsx`
- Create: `src/components/project/SingleLineDiagram.tsx`
- Create: `src/components/project/OverviewView.tsx`
- Modify: `src/App.tsx`, `src/index.css`

**Interfaces:**
- Produces in `src/state/ProjectContext.tsx`:
  - `ProjectProvider`, `useProject()` returning `{ project, solution, activeTab, setActiveTab, selectedMcpId, setSelectedMcpId, updateProject, loadSample, createNew, exportProjectJson, importProjectJson }`.
- Produces in `src/components/common/OverrideControl.tsx`:
  - `<OverrideControl label value autoValue options onChange />` — uniform `Auto | Manual` toggle + selector showing "(Auto)" badge or "(Manual)" highlight.
- Produces in `src/components/project/SingleLineDiagram.tsx`:
  - `<SingleLineDiagram project={project} solution={solution} onSelectNode={(target) => void} />` — clean technical SVG diagram (`Utility/Tx or Direct 400V LV → Incoming Cable → MDB Main CB & Busbar → Cap Bank + MCP-1..N + Aux/Lighting → Pumps with Starter badges`), clickable nodes jump directly to that section.

- [ ] **Step 1: Configure engineering theme styles in `src/index.css`**
  - Clean light engineering workbench styling (slate/navy palette, tabular numerals `.tabular-nums`, crisp `@media print` A4 rules hiding app chrome and preserving colors/borders).

- [ ] **Step 2: Implement `ProjectContext.tsx`, common UI controls (`StatusBadge`, `OverrideControl`, `Card`), and `AppShell.tsx`**
  - Include `localStorage` auto-save under `eit_calc_project_v1`, `.json` download & file-input import with validation error feedback, Top Bar with quick PDF / Excel dropdown, and Left Sidebar separating Linked Project tabs from Quick Calculator tabs.

- [ ] **Step 3: Implement `SingleLineDiagram.tsx` and `OverviewView.tsx`**
  - Display KPI summary cards (Demand kVA, Source/Tx kVA & %Loading, MDB Main CB & Busbar, Combined PF & Cap Bank kVAR, Compliance Summary Pass/Warn/Fail), Project Metadata form (Project Name, Client, Location, Engineer, กว. License No., System Voltage, Ambient Temp), Source Mode quick switcher, Compliance Issue table, and interactive SVG SLD.

- [ ] **Step 4: Verify TypeScript build & dev bundle**
  - Run: `npm.cmd run typecheck` and `npm.cmd run build`
  - Expected: Clean build with 0 TypeScript or Vite errors.

- [ ] **Step 5: Commit**

---

### Task 7: Linked Project Engineering Views (MCP/Pumps, MDB/Busbar, Transformer/Isc/CapBank, Lighting, Master Cable Schedule)

**Files:**
- Create: `src/components/project/McpPumpsView.tsx`
- Create: `src/components/project/MdbBusbarView.tsx`
- Create: `src/components/project/TransformerCapIscView.tsx`
- Create: `src/components/project/LightingView.tsx`
- Create: `src/components/project/MasterCableScheduleView.tsx`
- Modify: `src/App.tsx`

**Interfaces:**
- Consumes: `useProject()`, `OverrideControl`, `StatusBadge`, `Card`, `estimateHydraulicPump`, `eitTables` catalogs.
- Each view updates `project` immutably via `useProject().updateProject(...)`, triggering instant full-project re-solve across all panels.

- [ ] **Step 1: Implement `McpPumpsView.tsx`**
  - MCP selector tabs (Add / Rename / Delete MCP, Duty/Standby vs All-Running toggle, MCP Aux kVA, Feeder Length/Cable/Installation/Group).
  - Pump list & editor: Direct kW/HP selector OR collapsible **Hydraulic Pump Estimator ($Q, H, \eta_p$ → Apply kW)**, Quantity & Duty Count, Starter selector (`DOL`, `Star-Delta`, `Soft Starter`, `VFD / VSD`) with starter options (Heavy Duty, Bypass Contactor, Line Reactor), Cable Type/Core/Group/Length/Raceway, and `Auto | Manual` overrides for FLA, Breaker AT, Cable Size, Parallel Runs, and Conduit/Tray Size.
  - Live engineering output panels:
    - Pump Summary Table (FLA, Starter, Cable Spec, Ground, Conduit/Tray, Breaker, Running VD %, Starting VD %, EIT Status).
    - Detailed Starter Equipment BOM Table per pump (Contactors $K_M/K_\Delta/K_Y$, OLR range, Soft Starter / VFD rating, Internal MCP Panel Wire size, dV/dt filter & harmonic notes).
    - MCP Main Feeder, Main CB (with override), Copper Busbar (with override), and EIT Ch. 6 formula breakdown.

- [ ] **Step 2: Implement `MdbBusbarView.tsx`**
  - Linked MCP summary table (read-only links showing each MCP's Duty kW, kVA, Amps, Main CB, Feeder Cable — click to jump to MCP).
  - Editable Additional Feeders table (Lighting auto-linked row + Receptacles/Aux/Spare feeders with `3P / L1 / L2 / L3` phase assignment, Demand Factor, Length, Cable).
  - Phase Balance visualization (`L1`, `L2`, `L3` amps + `%Unbalance` badge).
  - MDB Main Breaker (MCCB/ACB with override), Copper Busbar L1-L3 / Neutral (100% or 50% toggle) / Ground (with override), Future Spare %, and Incoming Main Cable + Cable Tray/Conduit (with overrides).

- [ ] **Step 3: Implement `TransformerCapIscView.tsx`**
  - Source Topology selector (`หม้อแปลงไฟฟ้า 22/24kV → 400V` vs `รับไฟแรงต่ำ 400V ตรง`).
  - Transformer sizing panel (HV 22kV PEA / 24kV MEA, `%Z`, Max Loading Target, Transformer kVA `Auto | Manual` override, HV Fuse/LBS, LV Rated Amps, `%Loading` before & after Cap Bank).
  - Short-Circuit ($I_{sc}$) panel: Utility $MVA_{sc}$ / Direct LV $I_{sc}$ input, **Motor Fault Contribution toggle** (default ON), Point-to-Point bus table (`Source/Tx → MDB → MCP-1..N`) showing `Isc (Source+Cable)` vs `Isc (Total incl. Motors)` and recommended Breaker IC (kA).
  - Capacitor Bank panel: Actual PF vs Target PF (PEA/MEA `< 0.85` penalty alert), Required & Selected kVAR (`Auto | Manual` override), Step bank config, Cap Bank CB & Cable (`1.35×`), and **VFD Harmonic Share % + 7% Detuned Reactor (189 Hz)** recommendation card.

- [ ] **Step 4: Implement `LightingView.tsx` and `MasterCableScheduleView.tsx`**
  - `LightingView.tsx`: Add/edit/delete rooms, Thai Room Preset dropdown (`ห้องปั๊ม`, `ห้องไฟฟ้า MDB`, `ห้องควบคุม`, `สำนักงาน`, `โกดัง`, `ภายนอก`), Lumen Method outputs (`K`, `UF`, `Fixtures`, `Grid Rows×Cols`, `Actual Lux`, `W/m²`, Pass/Fail), total load linked to MDB.
  - `MasterCableScheduleView.tsx`: Consolidated filterable table of every cable run in the project (Incoming, Cap Bank, MCP Feeders, Pump Motor Cables, Aux Feeders) showing From/To, Load/Design Amps, Cable Spec (`Parallel × Core × Size + G`), Length, Conduit/Tray & Fill %, VD %, EIT Table Ref, and Status.

- [ ] **Step 5: Wire all 5 views into `src/App.tsx` and verify TypeScript + Vite build**
  - Run: `npm.cmd run typecheck` and `npm.cmd run build`
  - Expected: PASS (0 errors).

- [ ] **Step 6: Commit**

---

### Task 8: Standalone Quick Calculators, A4 Thai PDF Print Report, Portable Offline Build & Full Verification

**Files:**
- Create: `src/components/quick/QuickCalculatorsView.tsx`
- Create: `src/components/report/PrintReportA4.tsx`
- Create: `src/components/report/ReportExportView.tsx`
- Modify: `src/App.tsx`, `src/index.css`

**Interfaces:**
- Consumes: All `src/engine/*` calculators directly for Quick Mode; `useProject()`, `SingleLineDiagram`, and `downloadExcelWorkbook` for Report/Export.

- [ ] **Step 1: Implement `QuickCalculatorsView.tsx`**
  - 5 standalone quick tools using the exact same verified EIT 2564 engine:
    1. `สายไฟ & แรงดันตก` (1P/3P, IEC 01/NYY/CV, Group 2/5/6/7, $C_a, C_g$, VD, Ground Wire)
    2. `ท่อร้อยสาย & รางสาย` (supports adding custom mixed wire rows — e.g., 3×25mm² + 1×16mm² + 1×10mm² G — for PVC/EMT/IMC/RSC conduit, Wireway, or Cable Tray)
    3. `มอเตอร์/ปั๊มเดี่ยว` (Hydraulic $Q,H$ helper + DOL / Star-Delta / Soft Starter / VFD-VSD complete sizing)
    4. `หม้อแปลง, ลัดวงจร & Cap Bank` (quick standalone sizing)
    5. `ระบบแสงสว่างเดี่ยว` (single room Lumen Method)

- [ ] **Step 2: Implement `PrintReportA4.tsx` and `ReportExportView.tsx`**
  - Section visibility checkboxes (`หน้าปก & Single-Line`, `หม้อแปลง / ลัดวงจร / Cap Bank`, `ตู้ MDB & บัสบาร์`, `ตู้ MCP & เครื่องสูบน้ำ`, `ตารางสายไฟและท่อรวม`, `ระบบแสงสว่าง`).
  - Action buttons:
    - `พิมพ์ / บันทึก PDF (A4)` (`window.print()`)
    - `ส่งออก Excel — รายงาน / BOQ (.xlsx)` (`downloadExcelWorkbook(..., 'boq')`)
    - `ส่งออก Excel — ผูกสูตรคำนวณข้ามชีต (.xlsx)` (`downloadExcelWorkbook(..., 'formula')`)
  - Dedicated A4 print layout with Engineering Title Block (Project, Client, Designer, กว. License No., Date, EIT 2564 Ref), clean page breaks, embedded SVG SLD, and signature block at the bottom of the report.

- [ ] **Step 3: Wire Quick Calculators & Report views in `src/App.tsx` and run full verification**
  - Run: `npm.cmd test` — Expected: 100% PASS across all engine & Excel export tests.
  - Run: `npm.cmd run typecheck` — Expected: 0 errors.
  - Run: `npm.cmd run build` — Expected: `dist/` created cleanly.
  - Run: `npm.cmd run build:portable` — Expected: Single self-contained `dist-portable/EIT-Electrical-Calc.html` created cleanly with zero external script/stylesheet links.
  - Verify live UI, SLD, Manual Overrides, Source Toggle, Quick Calculators, PDF preview, and Excel downloads.

- [ ] **Step 4: Commit final verified release**
