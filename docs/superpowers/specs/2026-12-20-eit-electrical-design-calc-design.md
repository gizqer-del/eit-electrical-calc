# EIT 3-Phase Electrical Design Calculator (Pump / MCP / MDB Suite) — Design Specification

**Date:** 2026-12-20
**Standard Reference:** มาตรฐานการติดตั้งทางไฟฟ้าสำหรับประเทศไทย พ.ศ. 2564 (วสท. 022001-22 / EIT 2564)
**Target Users:** Thai Electrical Engineers designing 3-phase (380/400V, 50Hz) systems for water pumping stations, Motor Control Panels (MCP), Main Distribution Boards (MDB), transformers, cable/conduit schedules, and lighting.

---

## 1. Intent & Why

Electrical engineers designing pumping stations and industrial/building 3-phase distribution panels repeatedly size interdependent components: pump motors and their starters (DOL, Star-Delta, Soft Starter, VFD/VSD), Duty/Standby MCP panels, MDB main breakers and copper busbars, transformers (or direct LV feeds), short-circuit ratings, capacitor banks, cables, conduits/raceways, and facility lighting. Doing this in disconnected spreadsheets leads to manual transcription errors whenever a pump rating, cable length, or starting method changes, and requires manual formatting to produce engineering calculation sheets for submission.

This software provides an **offline-first, project-linked electrical design calculator** anchored to **EIT 2564 (วสท. 2564)** where editing any pump/load propagates automatically through the entire hierarchy (`Pump/Motor → MCP → MDB → Source/Transformer / Short-Circuit / Capacitor Bank → Master Cable & Conduit Schedule → Reports`), supports full **Auto / Manual Override** with live EIT re-validation on every equipment item, offers standalone quick calculators, and exports **A4 Thai PDF calculation reports** plus **two Excel (`.xlsx`) export modes** (clean BOQ/Report mode & interactive live-formula cross-sheet mode).

---

## 2. Goals, Non-Goals & Anti-Goals

### Goals
1. **Linked Project Hierarchy with Dual Source Topology:** Support both **`MV/LV Transformer (22kV PEA / 24kV MEA → 400V) → MDB`** and **`Direct 400V LV Utility / Existing MDB Feed`** (with user-entered source $I_{sc}$), linking down to `Multiple MCPs + Aux/Lighting/Spare Feeders → Pumps/Motors` with real-time recalculation.
2. **Comprehensive Pump & Motor Starter Engineering:** Support **DOL**, **Star-Delta ($Y-\Delta$)**, **Soft Starter**, and **VFD/VSD** with starter-specific cable sizing, contactor ratings, overload relay settings, breaker sizing, Duty/Standby grouping, and both **running** and **starting** voltage drop checks.
3. **Uniform Auto / Manual Override:** Allow engineers to override **any** auto-selected equipment rating (cable size, parallel runs, core config, conduit/tray size, breaker AT/IC, copper busbar, transformer kVA, capacitor bank kVAR) while propagating overrides downstream and re-evaluating EIT Pass/Warn/Fail checks in real time.
4. **Verified EIT 2564 Compliance & Transparency:** Embed accurate EIT 2564 installation groups (Groups 2, 5, 6, 7), ampacity tables (IEC 01/THW, NYY, CV/XLPE 90°C in 1C/3C/4C), derating factors ($C_a, C_g$), grounding Table 4-2, conduit/raceway fill limits, and motor circuit rules (Chapter 6), displaying Pass/Warn/Fail status and explicit EIT table/clause references on every calculation.
5. **Interactive Single-Line Diagram (SLD) Summary:** Auto-generate an interactive SVG single-line summary tree from the project data showing source type (Transformer or Direct LV), MDB busbar/main CB, incoming cable, Capacitor Bank, MCPs, and Pumps/Starters.
6. **Standalone Quick Calculators:** Provide direct single-purpose calculators (Cable & VD, Conduit/Raceway, Pump/Starter, Transformer & Cap Bank, Lighting) usable without creating a full project.
7. **Dual Professional Exports:**
   - **PDF (A4 Thai Calculation Sheet):** Crisp printable engineering report with project metadata, engineer/license block, SLD summary, and detailed calculation tables with EIT references.
   - **Excel (`.xlsx`) — Both Modes:**
     - **Mode A (BOQ / Report Mode):** Clean formatted static values + `SUM` summary rows ready for BOQ / submission.
     - **Mode B (Live Formula Mode):** Dynamic cross-sheet Excel formulas linking `2_MCP_Pumps` → `1_Summary_MDB` → `4_Tx_Isc_CapBank` & `5_Lighting` so editing kW/qty/duty/PF/efficiency/length inside Excel recalculates FLA, demand kW/kVA, MDB load, Transformer %Loading, and Capacitor kVAR live.
8. **Zero-Install Portability:** Build as a standard TypeScript + React + Vite web application **plus** a single-file portable offline HTML build (`dist-portable/EIT-Electrical-Calc.html`) that runs via double-click in Chrome/Edge on any Windows or Mac computer without Node.js or internet access, with `.json` project save/load.

### Non-Goals
- Full CAD/DWG drawing editor or AutoCAD `.dwg`/`.dxf` export.
- Transient harmonic spectrum simulation (ETAP/SKM-level IEEE 519 modeling) — replaced by practical engineering rules (VFD share % threshold → 7% detuned reactor recommendation).
- Cloud backend, user accounts, or multi-user live collaboration.
- HV transmission (>33 kV), Solar PV, or DC battery systems in v1.

### Anti-Goals
- **Black-box outputs:** Never display a recommended size without showing design current, derating factors, voltage drop %, pass/fail criteria, and EIT reference.
- **Broken Thai typography:** Never produce garbled Thai text in PDF or Excel exports, or rely on online-only fonts that break offline.
- **Stale cross-module data:** Never require manual copy-pasting between Pump/MCP, MDB, Transformer, Capacitor Bank, and Master Cable Schedule in Project Mode.

---

## 3. Architectural Approaches Considered

| Approach | Description | Trade-offs | Decision |
|---|---|---|---|
| **1. Offline-First Web App (React + TypeScript + Vite) + Portable Single-File Build** | Modular TypeScript engineering engine (unit-tested) + React UI. Builds to both standard web app (`dist/`) for LAN/web hosting and a self-contained portable HTML file (`dist-portable/EIT-Electrical-Calc.html`) via `vite-plugin-singlefile` for zero-install USB distribution. | Opens in browser rather than native window, but zero runtime installation on target PCs, rock-solid Thai PDF printing, real `.xlsx` generation (both BOQ & live-formula modes), maintainable architecture, and future Electron `.exe` wrap possible without rewrite. | **Selected by user** |
| **2. Raw Single-File HTML/JS** | Author everything directly inside one `.html` file. | Easy to copy, but unmaintainable for multi-module linked state, large EIT lookup tables, automated unit tests, and rich `.xlsx` exports. | Rejected |
| **3. Electron Desktop `.exe`** | Wrap web app into a standalone Windows installer. | Native window feel, but heavy build (~150–200 MB), slower iteration, unnecessary when portable HTML runs directly in Edge/Chrome. | Rejected (future option) |

---

## 4. Constraints, System Defaults & Override Model

- **Runtime Environment:** Node.js v24 + npm for development/build; zero backend required at runtime; target browsers are Chromium-based browsers (Chrome, Edge) on Windows 10/11 and macOS.
- **UI Language:** Thai primary UI with standard English electrical engineering terms in parentheses.
- **Electrical System Defaults (Configurable per Project):**
  - Low Voltage: **400V / 230V**, 3-Phase 4-Wire + Ground, 50 Hz (selectable: `380/220V`, `400/230V`, `415/240V`).
  - Top-Level Source Topology (Selectable):
    1. `TRANSFORMER`: Dedicated MV/LV Transformer (`22 kV PEA` or `24 kV MEA` or custom kV → LV 400V), with configurable Utility $MVA_{sc}$ (default 500 MVA or Infinite Bus) and Transformer `%Z`.
    2. `DIRECT_LV`: Direct 400V LV supply from PEA/MEA or existing upstream MDB (no new transformer sized; engineer inputs upstream $I_{sc}$ in kA, default 25 kA, and incoming feeder length/type).
  - Ambient Temperature Reference: **40°C** in air (Thailand EIT 2564 standard), **30°C** in ground.
  - Project Metadata: Project Name, Location, Client, Designer Name, License No. (เลขที่ใบอนุญาต กว.), Revision, Date.
- **Uniform Auto / Manual Override Pattern:**
  - Every equipment field that the engine sizes automatically uses a consistent schema: `{ mode: 'auto' | 'manual', manualValue?: T }`.
  - In `auto` mode, the engine picks the optimal EIT-compliant standard rating.
  - In `manual` mode, the engineer picks any standard rating from the catalog; the engine immediately propagates that value downstream (e.g., manual cable size updates $R, X$, VD, conduit fill, and $I_{sc}$ attenuation; manual transformer kVA updates `%Loading`, $I_{sc}$, and VFD harmonic share) and displays live `ผ่านเกณฑ์ วสท. / คำเตือน / ไม่ผ่านเกณฑ์` validation with explicit reasons if the manual selection violates EIT rules.

---

## 5. Engineering Calculation Specification (EIT / วสท. 2564)

All calculation functions live in a pure, framework-independent TypeScript engine (`src/engine/`) with comprehensive unit tests verifying EIT 2564 tables, formulas, overrides, and edge cases.

### 5.1 Cable Sizing, Ampacity & Voltage Drop (`cable.ts`)
- **Conductor:** Copper (Cu) standard IEC sizes (`mm²`): `1.5, 2.5, 4, 6, 10, 16, 25, 35, 50, 70, 95, 120, 150, 185, 240, 300, 400, 500`.
- **Cable Types & Core Configurations:**
  - `IEC01_THW`: PVC 70°C (450/750V) — `1C` only. **Strictly disallowed in underground Groups 5 & 6 per EIT 2564** (engine blocks/flags error if selected underground).
  - `NYY`: PVC 70°C (0.6/1 kV) — supports `1C`, `3C` (+ separate G for 3-phase motors without neutral), and `4C` (3P+N or 3P+G).
  - `CV_XLPE`: XLPE 90°C (0.6/1 kV) — supports `1C`, `3C` (+ separate G), and `4C`.
- **Authoritative EIT 2564 Installation Groups (กลุ่มการติดตั้งตาม วสท. 2564):**
  - `GROUP_2`: สายแกนเดียวหรือสายหลายแกนในท่อร้อยสาย เดินลอยในอากาศ/เกาะผนัง (Conduit in air / on wall — EIT 2564 Table 5-20 for 70°C PVC, Table 5-27 for 90°C XLPE).
  - `GROUP_5`: สายเดินในท่อฝังดิน (Underground in buried conduit/duct — NYY / CV XLPE only; EIT 2564 Table 5-23/5-24 for PVC, Table 5-29/5-30 for XLPE; ground ref 30°C).
  - `GROUP_6`: สายเดินฝังดินโดยตรง (Direct buried in ground — NYY / CV XLPE only; EIT 2564 Table 5-23/5-24 for PVC, Table 5-29/5-30 for XLPE; ground ref 30°C).
  - `GROUP_7`: สายเดินบนรางเคเบิล / เคเบิลแลดเดอร์ อากาศถ่ายเท (Cable Tray / Ladder in free air — EIT 2564 Table 5-22/5-25 for PVC, Table 5-28/5-31 for XLPE; air ref 40°C).
- **Verified Lookup Dataset:** Transcribed and unit-tested directly against published **EIT 2564 (วสท. 022001-22)** ampacity/derating tables plus standard Thai cable manufacturer catalogs (Thai Yazaki / Bangkok Cable) for conductor OD ($\text{mm}$) and operating-temperature $R, X$ ($\Omega/\text{km}$ at 70°C PVC and 90°C XLPE).
- **Derating Factors (EIT 2564 Tables 5-43, 5-44, 5-45):**
  - $C_a$ (Ambient Temperature):
    - Air (ref 40°C = 1.00): 70°C PVC (`30°C: 1.15, 35°C: 1.08, 40°C: 1.00, 45°C: 0.91, 50°C: 0.82, 55°C: 0.70`); 90°C XLPE (`30°C: 1.10, 35°C: 1.05, 40°C: 1.00, 45°C: 0.95, 50°C: 0.90, 55°C: 0.84`).
    - Ground (ref 30°C = 1.00): 70°C PVC (`20°C: 1.12, 25°C: 1.06, 30°C: 1.00, 35°C: 0.94, 40°C: 0.87`); 90°C XLPE (`20°C: 1.08, 25°C: 1.04, 30°C: 1.00, 35°C: 0.96, 40°C: 0.91`).
  - $C_g$ (Grouping Factor): 1–9 circuits bundled/touching (`1: 1.00, 2: 0.80, 3: 0.70, 4: 0.65, 5: 0.60, 6: 0.57, 7: 0.54, 8: 0.52, 9: 0.50`), plus spaced single-layer on tray option ($C_g = 1.00$ when spacing $\ge 2 \times \text{OD}$).
  - **Parallel Runs per Phase ($N_p$):** 1 to 6 parallel runs (auto-suggested when single run > 240 mm² or exceeds single cable ampacity; manually overridable).
- **Ampacity & Protection Criterion:**
  - Effective Ampacity: $I_{z,\text{eff}} = I_z \cdot N_p \cdot C_a \cdot C_g$.
  - Non-motor feeders/circuits: $I_{z,\text{eff}} \ge I_{\text{AT}}$ (Breaker AT) and $I_{z,\text{eff}} \ge I_{\text{design}}$.
  - Motor branch circuits (EIT Chapter 6): $I_{z,\text{eff}} \ge 1.25 \times I_{FL}$ (breaker AT may exceed cable ampacity up to 250% $I_{FL}$ because overload protection is provided by OLR/Softstart/VFD).
- **Voltage Drop Criterion:**
  - 3-Phase: $\Delta V = \frac{\sqrt{3} \cdot I \cdot L_{\text{km}} \cdot (R \cos\phi + X \sin\phi)}{N_p}$, $\%VD = \frac{\Delta V}{V_{LL}} \times 100$
  - 1-Phase: $\Delta V = \frac{2 \cdot I \cdot L_{\text{km}} \cdot (R \cos\phi + X \sin\phi)}{N_p}$, $\%VD = \frac{\Delta V}{V_{LN}} \times 100$
  - EIT Limits: Branch ≤ 2% (configurable up to 3%), Feeder ≤ 3%, Cumulative Total (Incoming + MCP Feeder + Branch) ≤ 5%. In `auto` mode, engine upsizes cable until both ampacity and VD pass (flagging "ขยายขนาดสายเพื่อคุม Voltage Drop").
- **Equipment Grounding Conductor ($G$) — EIT 2564 Table 4-2:**
  - Auto-sized by upstream protective device AT (`≤15A→1.5, 20A→2.5, 30–40A→4, 50–60A→6, 80–100A→10, 125–200A→16, 250–300A→25, 400A→35, 500–600A→50, 800A→70, 1000–1200A→95, 1600A→120, 2000A→150, 2500–3000A→185, 4000A→240 mm²`, capped at phase conductor size).

### 5.2 Conduit & Raceway Sizing (`conduit.ts`)
- **Conduits:** `PVC` (TIS Class 8.5), `EMT`, `IMC`, `RSC`. Trade sizes `1/2" (15mm)` through `6" (150mm)` with exact internal area ($\text{mm}^2$).
- **EIT Fill Factor Rules:** 1 conductor ≤ 53%, 2 conductors ≤ 31%, ≥ 3 conductors ≤ 40%. Supports mixed wire sizes in one conduit (e.g., 3P+N+G, 6P+G for Star-Delta, or custom mixed list in Quick Calc).
- **Wireway:** Standard sizes (`50×50` to `300×100 mm`), EIT limit ≤ 20% cross-sectional fill (warns if > 30 current-carrying conductors).
- **Cable Tray / Cable Ladder:** Standard widths (`100` to `1000 mm`), calculated from single-layer cable OD sum (touching or spaced 1×OD) + configurable spare % (default 25%).

### 5.3 Pump / Motor & Starter Sizing (`motor.ts`)
- **Input Modes:**
  1. **Direct Motor Rating:** Standard IEC kW (`0.75` to `315 kW`) or HP equivalent, with typical default $\eta_m$ and $\cos\phi$ per rating (editable) + FLA source selector (`Calculated` / `EIT Table 6-1` / `Custom Nameplate`).
  2. **Hydraulic Pump Estimator Helper:** Input $Q$ ($\text{m}^3/\text{h}$ or L/s), Head $H$ (m), SG (default 1.0), Pump Efficiency $\eta_p$ (default 70%), Safety Margin (default 15%) → computes hydraulic/shaft power and recommends next standard IEC kW motor.
- **Starter Modes & Exact Sizing (EIT Chapter 6):**
  - **[Engineering Call — Internal vs. Field Cable Topology]:** For Star-Delta and VFD/VSD, the line-side run (`CB → Starter/VFD`) is modeled as **internal MCP panel wiring** (wire size calculated and printed in the MCP equipment BOM, 0 m field VD, excluded from field conduit/tray runs), while the motor run (`Starter/VFD → Motor`) is the **field cable segment** (with length, installation group, VD, conduit/tray, and Master Cable Schedule row).
  - **DOL:** $I_{start} = 6.5 \times I_{FL}$ ($\cos\phi_{start} = 0.35$); Field cable (3C+G or 3×1C+G) $\ge 1.25 \times I_{FL}$; CB 150–250% $I_{FL}$ (EIT max 250%); $K_M \ge 1.0 \times I_{FL}$ (AC-3); OLR covering $1.0\text{–}1.15 \times I_{FL}$.
  - **Star-Delta ($Y-\Delta$):** $I_{start} = 2.5 \times I_{FL}$ ($\cos\phi_{start} = 0.35$); Internal line wire (CB→Starter) $\ge 1.25 \times I_{FL}$; Field motor cables (**6 conductors + G**: U1-V1-W1, U2-V2-W2) carry $0.58 \times I_{FL}$, sized $\ge 1.25 \times 0.58 \times I_{FL}$ (applying $C_g = 0.80$ for 2 grouped 3-phase circuits in the same conduit); $K_M, K_\Delta \ge 0.58 \times I_{FL}$ (AC-3); $K_Y \ge 0.33 \times I_{FL}$ (AC-3); OLR in phase branch set at $0.58 \times I_{FL}$; CB 150–250% $I_{FL}$.
  - **Soft Starter:** $I_{start} = 3.5 \times I_{FL}$ ($\cos\phi_{start} = 0.45$); Field cable $\ge 1.25 \times I_{FL}$; Soft Starter rated $\ge 1.0 \times I_{FL}$ (Normal) or $1.15 \times I_{FL}$ (Heavy Duty); Optional Bypass Contactor $\ge 1.0 \times I_{FL}$; CB 150–200% $I_{FL}$.
  - **VFD / VSD:** $I_{start} = 1.2 \times I_{FL}$ ($\cos\phi_{start} = 0.90$); Internal input wire (CB→VFD) $\ge 1.25 \times I_{\text{VFD,in}}$ ($I_{\text{VFD,in}} \approx 1.08 \times I_{FL}$); Field output cable (VFD→Motor) $\ge 1.25 \times I_{FL}$ (recommends XLPE/shielded cable + warns if length > 50 m for dV/dt filter/choke); VFD rating $\ge$ Motor kW & $1.0\text{–}1.1 \times I_{FL}$; Optional 3–5% AC Line Reactor; CB 125–175% $I_{\text{VFD,in}}$.
  - **[Engineering Call — VFD PF Propagation]:** When aggregating VFD/VSD pumps into MCP, MDB, and Capacitor Bank sizing, the engine uses **VFD line-side displacement PF (~0.95)** and $I_{\text{VFD,in}}$ rather than motor nameplate PF, preventing Capacitor Bank oversizing and harmonic resonance.
- **Starting Voltage Dip Check:**
  - **[Engineering Call — Full-Path Worst-Case Starting Dip]:** Calculated across the full radial path `Source/Transformer (short-circuit MVA method: S_start / (S_sc + S_start)) + MDB Incoming Cable + MCP Feeder Cable + Pump Branch Cable`, accounting for background load of all other running Duty pumps. Thresholds: Pass ≤ 10%, Warn 10–15%, Fail > 15%.
- **Duty / Standby Support:** Each pump entry defines `Total Quantity` and `Duty Count` (e.g., `Total = 3, Duty = 2 → 1 Standby`).

### 5.4 MCP Aggregation (`mcp.ts`)
- Aggregates all pumps/motors inside an MCP + optional panel auxiliary load (default 1.0 kVA, PF 0.85).
- Uses Duty pumps for simultaneous running load (Standby excluded from running sum; optional "All Running" toggle available per MCP).
- **EIT Chapter 6 Multi-Motor Feeder Rules:**
  - $I_{\text{MCP,design}} = 1.25 \times I_{\text{largest duty}} + \sum_{\text{other duty}} I_{\text{duty}} + 1.25 \times I_{\text{aux}}$
  - $I_{CB,\text{max}} = I_{CB,\text{largest duty}} + \sum_{\text{other duty}} I_{\text{duty}} + I_{\text{aux}}$
  - Auto-selects standard MCCB AT ($\ge I_{\text{MCP,design}}$, $\le I_{CB,\text{max}}$), MCP Main Copper Busbar, and MCP Feeder Cable + Conduit/Tray (MDB → MCP) with VD ≤ 3% (cumulative ≤ 5%).

### 5.5 MDB, Copper Busbar & Coupling Order (`mdb.ts`)
- Aggregates all linked MCPs + additional MDB feeders (auto-linked Lighting Panel, Receptacles, Aux, Spare).
- **[Engineering Call — 1-Phase Feeder Granularity]:** Non-MCP feeders are modeled as flat MDB feeders assigned to `3P | L1 | L2 | L3` (with a phase-imbalance % indicator); MDB Main CB and incoming cable size on worst-case phase current $\max(I_{L1}, I_{L2}, I_{L3})$ when unbalanced.
- **[Engineering Call — Non-Circular Upstream Sizing & Spare Coupling]:**
  - **MDB Demand ($S_{\text{demand}}$):** Vector sum ($\sqrt{P^2 + Q^2}$) of all running MCPs (using VFD line-side PF for VFD pumps) + non-MCP feeders × Demand Factor, evaluated **before** Capacitor Bank reduction.
  - **MDB Main CB, Copper Busbar & Incoming Cable:** Sized from $\max(I_{\text{EIT multi-motor}}, I_{\text{demand}} \times (1 + \text{Future Spare\%}))$ **before** Cap Bank reduction (fail-safe if Cap Bank is offline; default Future Spare = 20%, editable).
  - **Transformer Sizing (when `sourceType === 'TRANSFORMER'`):** Sized on $S_{\text{demand}}$ (before Cap Bank and **before** MDB Future Spare%) such that $\%Loading = (S_{\text{demand}} / S_{\text{tx}}) \times 100 \le 80\%$ (the 80% loading target inherently provides 25% reserve without double-counting the MDB spare factor; post-Cap-Bank `%Loading` is also displayed as informational).
- **Copper Busbar Sizing (DIN 43671 / EIT Practice, 40°C ambient):**
  - Phase bars (`20×5` through `3×100×10 mm`), Neutral bar (100% default, 50% selectable for balanced motor-only boards), Ground bar (≥ 50% phase cross-section, min `25×5 mm`).

### 5.6 Source/Transformer, Short-Circuit & Capacitor Bank (`transformer.ts`, `shortCircuit.ts`, `capacitor.ts`)
- **Transformer Mode (`TRANSFORMER`):** Standard 3-phase kVA (`50` to `2500 kVA`), editable `%Z`, HV rated current (`22kV PEA` / `24kV MEA`), HV Drop-out Fuse (K-type) / LBS recommendation, LV rated current, `%Loading`.
- **Direct LV Mode (`DIRECT_LV`):** Skips MV/LV transformer sizing; engineer enters upstream source $I_{sc}$ (kA) and utility/existing MDB feeder details; MDB incoming cable, busbar, short-circuit attenuation, and Capacitor Bank continue to work seamlessly.
- **Short-Circuit Analysis (`shortCircuit.ts`):**
  - Radial point-to-point 3-phase symmetrical fault attenuation (`Source/Tx → MDB Busbar → each MCP Busbar`).
  - **[Engineering Call — Motor Fault Contribution Toggle]:** Includes a toggleable **Running Non-VFD Motor Short-Circuit Contribution** (default ON, $\approx 4 \times I_{FL}$ per running DOL/Star-Delta/Softstart motor; VFD motors = 0) and displays both `Isc (Source + Cable)` and `Isc (Total incl. Motors)` to select minimum Breaker Breaking Capacity ($I_{cu}$ / IC: `10, 16, 25, 36, 50, 65, 85 kA`).
- **Capacitor Bank (`capacitor.ts`):**
  - Uses MDB Demand $P_{\text{demand}}$ and actual $\cos\phi_1$ vs. target $\cos\phi_2$ (default 0.95; flags PEA/MEA penalty warning if $\cos\phi_1 < 0.85$).
  - Calculates $Q_c = P_{\text{demand}}(\tan\phi_1 - \tan\phi_2)$, recommends standard step bank (e.g., 6 × 25 kVAR), sizes Cap Bank Main CB & Cable per EIT ($\ge 1.35 \times I_c$).
  - **VFD Harmonic Check:** Computes `VFD Share % = (Total VFD kVA / Reference Capacity kVA) × 100` (using Transformer kVA in Transformer mode or MDB Demand kVA in Direct LV mode). If > 15%, recommends **7% Detuned Reactor (189 Hz)** + 440V/480V capacitors.

### 5.7 Lighting Calculation — Lumen Method (`lighting.ts`)
- Multi-room Lumen Method table auto-linked to MDB Lighting Feeder, with Thai/EIT room presets (`Pump Room 200 Lux`, `MDB/Electrical Room 300 Lux`, `Control Room 500 Lux`, `Office 400 Lux`, `Storage 150 Lux`, `Outdoor Yard 50 Lux`), Room Index $K$, UF lookup/override, MF, Fixture count $N$, Grid layout (`Rows × Cols`), Actual Lux, Total W/VA, and LPD ($\text{W/m}^2$).

---

## 6. User Interface & Workflow Structure

- **Top Bar:** Project Name, Source Mode indicator (`หม้อแปลง` / `รับไฟ 400V ตรง`), Actions (`โปรเจกต์ใหม่`, `เปิด .json`, `บันทึก .json`, `โหลดตัวอย่างสถานีสูบน้ำ`), quick `ส่งออก PDF` and `ส่งออก Excel` buttons.
- **Left Sidebar Navigation:**
  - **โหมดโปรเจกต์เชื่อมระบบ (Linked Project):**
    1. `ภาพรวม & Single-Line` — KPI summary cards, Project/Source settings, overall EIT compliance summary, and **Interactive SVG Single-Line Diagram** (clickable nodes jump to respective modules).
    2. `เครื่องสูบน้ำ & ตู้ MCP` — Multi-MCP manager; Pump table with Hydraulic $Q,H$ helper, starter selector (`DOL / Star-Delta / Soft Starter / VFD-VSD`), Duty/Standby, `Auto / Manual` overrides for cable/conduit/breaker, live Running & Starting VD, MCP equipment BOM (Contactors/OLR/VFD/Internal Wire), and MCP Main Feeder/Busbar summary.
    3. `ตู้ MDB & บัสบาร์` — Linked MCPs + Aux/Lighting/Spare feeders (`3P/L1/L2/L3`), Phase Balance indicator, MDB Main CB, Copper Busbar (L1-L3/N/G), Incoming Cable/Tray with `Auto / Manual` overrides.
    4. `หม้อแปลง, ลัดวงจร & Cap Bank` — Source toggle (`Transformer` vs `Direct 400V LV`), Transformer kVA & HV/LV sizing, Point-to-Point $I_{sc}$ (with Motor Contribution toggle) & Breaker IC table, Capacitor Bank kVAR/steps & 7% Detuned Reactor alert.
    5. `ระบบแสงสว่าง` — Multi-room Lumen Method editor + link to MDB Lighting Feeder.
    6. `ตารางสายไฟ & ท่อรวม` — Consolidated Master Cable, Ground, and Conduit/Tray Schedule across the project with EIT Pass/Warn/Fail badges.
    7. `รายงาน & ส่งออก` — Section selector, live A4 Print Preview, `พิมพ์ / บันทึก PDF`, `ส่งออก Excel (รายงาน/BOQ)`, and `ส่งออก Excel (ผูกสูตรคำนวณข้ามชีต)`.
  - **โหมดคำนวณด่วนแยกเดี่ยว (Quick Calculators):**
    - `สายไฟ & แรงดันตก`, `ท่อร้อยสาย & รางสาย (คละขนาดสาย)`, `มอเตอร์/ปั๊มเดี่ยว`, `หม้อแปลง & Cap Bank`, `ระบบแสงสว่างเดี่ยว`.
- **Pre-loaded Sample Project:** *"สถานีสูบน้ำประปา (ตัวอย่าง 3 เฟส)"* — 1 Transformer (400 kVA, 22kV/400V) → 1 MDB → MCP-1 Raw Water (`2 Duty + 1 Standby × 30 kW Star-Delta`), MCP-2 Booster (`2 Duty + 1 Standby × 15 kW VFD/VSD`), MCP-3 Aux Pumps (`1 × 7.5 kW DOL` + `1 × 22 kW Soft Starter`) + Pump Room & MDB Room Lighting.

---

## 7. Export Specifications

### 7.1 PDF Export (A4 Thai Engineering Calculation Sheet)
- Dedicated A4 Print Report component (`@page { size: A4 portrait; margin: 12mm; }`) with clean page breaks, selectable sections, Cover/Metadata block (Project, Client, Designer, กว. License No., EIT 2564 Reference), SLD SVG, Transformer/$I_{sc}$/Cap Bank sheet, MDB & Busbar sheet, per-MCP Pump & Starter sheets, Master Cable/Conduit Schedule, and Lighting summary.
- Offline-safe Thai font stack (`'Sarabun', 'TH Sarabun New', 'Tahoma', 'Segoe UI', sans-serif`).

### 7.2 Excel Export (`.xlsx`) — Dual Modes
Generated 100% client-side with UTF-8 Thai support, styled headers, borders, number formats, and auto-sized columns across 5 sheets (`1_Summary_MDB`, `2_MCP_Pumps`, `3_Cable_Conduit`, `4_Tx_Isc_CapBank`, `5_Lighting`):
1. **Mode A — รายงาน / BOQ (Static Formatted + `SUM`):** Clean calculated values with `SUM` totals per table for direct attachment to BOQ / tender documents.
2. **Mode B — ผูกสูตรคำนวณข้ามชีต (Interactive Live-Formula Workbook):** Uses dynamic Excel cell references and formulas across sheets:
   - `2_MCP_Pumps`: Live formulas for `FLA = (kW*1000)/(SQRT(3)*V_LL*Eff*PF)`, `Duty kW`, `Duty kVAR`, `Duty kVA`, `VFD Input Amps`, `Running VD%`, `MCP Running Total Amps` (`SUM`), `MCP EIT Design Amps` (`1.25*MAX + SUM - MAX`).
   - `5_Lighting`: Live formulas for `Area = L*W`, `Room Index K`, `Required Fixtures = ROUNDUP(...)`, `Actual Lux`, `Total Watts`, `LPD`.
   - `1_Summary_MDB`: Cross-sheet formula references pulling each MCP's Duty kW/kVAR/Amps from `2_MCP_Pumps` and Lighting Total kW from `5_Lighting`, computing `MDB Total kW`, `MDB Total kVAR`, `MDB Demand kVA = SQRT(P^2+Q^2)`, `Combined PF = P/S`, `MDB Amps`, and `Design Amps with Spare%`.
   - `4_Tx_Isc_CapBank`: Cross-sheet formulas referencing `1_Summary_MDB` for `Transformer %Loading = Demand_kVA / Tx_kVA`, `HV/LV Rated Amps`, `Required kVAR = Demand_kW * (TAN(ACOS(PF1)) - TAN(ACOS(PF2)))`, `Cap Bank Amps`, and `VFD Share %`.
   - (Discrete catalog lookups like cable size/conduit trade size remain clearly labeled as engine-selected catalog values alongside the live engineering formulas.)

---

## 8. Data Persistence & Portable Packaging

- **Auto-Save:** Active project saved automatically in `localStorage` (`eit_calc_project_v1`).
- **Project Files:** Export/Import `.json` with schema version validation.
- **Build Outputs:**
  1. `npm run dev` — Local development server.
  2. `npm run build` — Standard web bundle (`dist/`) for LAN/web hosting.
  3. `npm run build:portable` — Self-contained single-file HTML (`dist-portable/EIT-Electrical-Calc.html`) built with `vite-plugin-singlefile` — zero installation, runs offline on any PC via Chrome/Edge with full PDF and dual Excel exports.

---

## 9. Decisions Left to the Builder

- Exact CSS framework & icon set (recommended: Tailwind CSS + Lucide React).
- Exact client-side Excel library (`exceljs` strongly recommended for clean styling + native Excel formula cell support in single-file bundle).
- Unit test runner (`vitest`) and test file organization covering all EIT 2564 lookup tables, calculation formulas, override propagation, and Excel formula generation.
- Internal state management structure (React Context + `useReducer` or `zustand`) and SVG SLD coordinate layout.
