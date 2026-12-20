export type OverrideMode = 'auto' | 'manual';

export interface OverrideField<T> {
  mode: OverrideMode;
  manualValue?: T;
}

export function autoField<T>(): OverrideField<T> {
  return { mode: 'auto' };
}

export function manualField<T>(val: T): OverrideField<T> {
  return { mode: 'manual', manualValue: val };
}

export type ComplianceStatus = 'pass' | 'warn' | 'fail';

export interface ComplianceIssue {
  id: string;
  level: ComplianceStatus;
  scope: string;
  message: string;
  eitRef?: string;
}

export type CableType = 'IEC01_THW' | 'NYY' | 'CV_XLPE';
export type CoreConfig = '1C' | '3C' | '4C';
export type InstallationGroup = 'GROUP_2' | 'GROUP_5' | 'GROUP_6' | 'GROUP_7';
export type StarterType = 'DOL' | 'STAR_DELTA' | 'SOFT_STARTER' | 'VFD_VSD';
export type SourceType = 'TRANSFORMER' | 'DIRECT_LV';
export type ConduitType = 'PVC' | 'EMT' | 'IMC' | 'RSC';
export type RacewayType = ConduitType | 'WIREWAY' | 'CABLE_TRAY';
export type PhaseAssignment = '3P' | 'L1' | 'L2' | 'L3';
export type FlaSource = 'calculated' | 'eit_table' | 'manual';

export interface ProjectMeta {
  projectName: string;
  clientName: string;
  location: string;
  engineerName: string;
  licenseNo: string;
  revision: string;
  date: string;
}

export interface SystemConfig {
  voltageLL: number; // 380 | 400 | 415
  voltageLN: number; // 220 | 230 | 240
  frequencyHz: number; // 50
  ambientAirC: number; // default 40
  ambientGroundC: number; // default 30
  branchMaxVdPercent: number; // default 2.0 or 3.0
  feederMaxVdPercent: number; // default 3.0
  totalMaxVdPercent: number; // default 5.0
}

export interface SourceConfig {
  type: SourceType;
  // Transformer mode fields
  utilityHvKv: number; // 22 (PEA) | 24 (MEA)
  utilityMvaSc: number; // default 500 (0 = infinite bus)
  infiniteBus: boolean;
  maxLoadingPercent: number; // default 80
  txImpedancePercent: OverrideField<number>; // default auto by kVA (4/5/6%)
  txKvaOverride: OverrideField<number>;
  // Direct LV mode fields
  directLvIscKa: number; // default 25 kA
  directLvSourceName: string;
  // Short-circuit option
  includeMotorContribution: boolean; // default true
}

export interface CapacitorConfig {
  enabled: boolean;
  targetPf: number; // default 0.95
  kvarOverride: OverrideField<number>;
  stepSizeKvar: number; // 12.5 | 25 | 50
  cableLengthM: number; // default 5m inside MDB room
  cableType: CableType;
  group: InstallationGroup;
  vfdHarmonicThresholdPercent: number; // default 15%
}

export interface PumpInput {
  id: string;
  tag: string;
  name: string;
  ratedKw: number;
  efficiency: number; // 0.70 - 0.96
  powerFactor: number; // 0.70 - 0.95
  flaSource: FlaSource;
  manualFlaA?: number;
  totalQty: number;
  dutyQty: number;
  starterType: StarterType;
  kStartMultiplier?: number; // override default starting current multiple
  heavyDutyStart?: boolean; // for Soft Starter / VFD
  includeBypassContactor?: boolean; // for Soft Starter
  includeLineReactor?: boolean; // for VFD
  // Field cable (Starter/VFD -> Motor)
  cableLengthM: number;
  cableType: CableType;
  coreConfig: CoreConfig;
  group: InstallationGroup;
  groupingCount: number;
  spacedOnTray: boolean;
  racewayType: RacewayType;
  // Auto / Manual Overrides
  breakerOverride: OverrideField<number>;
  cableSizeOverride: OverrideField<number>;
  parallelOverride: OverrideField<number>;
  groundOverride: OverrideField<number>;
  racewayOverride: OverrideField<string>;
}

export interface McpInput {
  id: string;
  tag: string;
  name: string;
  allRunningOverride: boolean;
  auxLoadKva: number;
  auxPf: number;
  pumps: PumpInput[];
  // Feeder MDB -> MCP
  feederLengthM: number;
  feederCableType: CableType;
  feederCoreConfig: CoreConfig;
  feederGroup: InstallationGroup;
  feederGroupingCount: number;
  feederSpacedOnTray: boolean;
  feederRacewayType: RacewayType;
  // Overrides
  mainBreakerOverride: OverrideField<number>;
  busbarOverride: OverrideField<string>;
  feederCableOverride: OverrideField<number>;
  feederParallelOverride: OverrideField<number>;
  feederGroundOverride: OverrideField<number>;
  feederRacewayOverride: OverrideField<string>;
}

export interface MdbFeederInput {
  id: string;
  tag: string;
  name: string;
  category: 'LIGHTING_AUTO' | 'LIGHTING' | 'RECEPTACLE' | 'HVAC' | 'AUX' | 'SPARE';
  phase: PhaseAssignment;
  connectedKw: number;
  powerFactor: number;
  demandFactor: number;
  lengthM: number;
  cableType: CableType;
  coreConfig: CoreConfig;
  group: InstallationGroup;
  racewayType: RacewayType;
  breakerOverride: OverrideField<number>;
  cableSizeOverride: OverrideField<number>;
  racewayOverride: OverrideField<string>;
}

export interface MdbConfig {
  tag: string;
  name: string;
  futureSparePercent: number; // default 20
  neutralBusbarRatio: 1.0 | 0.5; // default 1.0
  // Incoming cable (Source/Tx -> MDB)
  incomingLengthM: number;
  incomingCableType: CableType;
  incomingCoreConfig: CoreConfig;
  incomingGroup: InstallationGroup;
  incomingSpacedOnTray: boolean;
  incomingRacewayType: RacewayType;
  // Overrides
  mainBreakerOverride: OverrideField<number>;
  busbarOverride: OverrideField<string>;
  incomingCableOverride: OverrideField<number>;
  incomingParallelOverride: OverrideField<number>;
  incomingGroundOverride: OverrideField<number>;
  incomingRacewayOverride: OverrideField<string>;
  additionalFeeders: MdbFeederInput[];
}

export interface LightingRoomInput {
  id: string;
  name: string;
  presetKey: string;
  lengthM: number;
  widthM: number;
  ceilingHeightM: number;
  workPlaneHeightM: number;
  suspensionHeightM: number;
  targetLux: number;
  luminaireName: string;
  lumensPerFixture: number;
  wattsPerFixture: number;
  maintenanceFactor: number;
  reflectance: '70_50_20' | '50_30_10';
  ufOverride: OverrideField<number>;
}

export interface ProjectState {
  schemaVersion: 1;
  meta: ProjectMeta;
  system: SystemConfig;
  source: SourceConfig;
  capacitor: CapacitorConfig;
  mdb: MdbConfig;
  mcps: McpInput[];
  lightingRooms: LightingRoomInput[];
}

// ============================================================================
// Calculated Result Types
// ============================================================================

export interface CableCalcInput {
  scope: string;
  designCurrentA: number;
  loadCurrentA: number;
  breakerAT: number;
  isMotorBranch: boolean;
  phase: PhaseAssignment;
  voltageLL: number;
  voltageLN: number;
  powerFactor: number;
  lengthM: number;
  cableType: CableType;
  coreConfig: CoreConfig;
  group: InstallationGroup;
  ambientC: number;
  groupingCount: number;
  spacedOnTray?: boolean;
  maxVdPercent: number;
  sizeOverride?: OverrideField<number>;
  parallelOverride?: OverrideField<number>;
  groundOverride?: OverrideField<number>;
  /** Override effective conductor count per run (e.g., 6 for Star-Delta branch) */
  conductorsPerRun?: number;
  /** Optional custom voltage drop factor (e.g., 2 for Star-Delta 6-wire loop) */
  vdFactorOverride?: number;
  /** Optional custom description suffix */
  customPrefix?: string;
}

export interface CableCalcResult {
  sizeMm2: number;
  autoSizeMm2: number;
  parallelRuns: number;
  autoParallelRuns: number;
  groundSizeMm2: number;
  autoGroundSizeMm2: number;
  baseAmpacityA: number;
  ca: number;
  cg: number;
  effectiveAmpacityA: number;
  vdVolts: number;
  vdPercent: number;
  upsizedForVd: boolean;
  rOhmPerKm: number;
  xOhmPerKm: number;
  cableSpecText: string;
  eitRef: string;
  status: ComplianceStatus;
  issues: ComplianceIssue[];
}

export interface WireSpecItem {
  cableType: CableType;
  coreConfig: CoreConfig;
  sizeMm2: number;
  count: number;
}

export interface RacewayCalcResult {
  racewayType: RacewayType;
  recommendedSize: string;
  autoSize: string;
  fillPercent: number;
  maxAllowedFillPercent: number;
  totalWireAreaMm2: number;
  internalAreaMm2: number;
  totalWireCount: number;
  displayText: string;
  eitRef: string;
  status: ComplianceStatus;
  issues: ComplianceIssue[];
}

export interface HydraulicPumpInput {
  flowValue: number;
  flowUnit: 'm3h' | 'ls';
  headM: number;
  fluidSg: number;
  pumpEfficiency: number;
  safetyMarginPercent: number;
}

export interface HydraulicPumpResult {
  flowM3h: number;
  hydraulicKw: number;
  shaftKw: number;
  requiredMotorKw: number;
  recommendedStandardKw: number;
}

export interface StarterBomResult {
  starterType: StarterType;
  starterLabelTh: string;
  kStart: number;
  startingCurrentA: number;
  startingPf: number;
  internalLineWireMm2: number;
  contactorMainA?: number;
  contactorDeltaA?: number;
  contactorStarA?: number;
  overloadRangeText?: string;
  softStarterRatingA?: number;
  bypassContactorA?: number;
  vfdRatingKw?: number;
  vfdOutputCurrentA?: number;
  lineReactorRecommended?: boolean;
  dvDtFilterWarning?: boolean;
  notes: string[];
}

export interface UpstreamImpedanceContext {
  sourceScMva: number; // 3-phase short-circuit MVA at source/Tx LV
  incomingROhm: number; // total effective R of MDB incoming cable (Ohms)
  incomingXOhm: number; // total effective X of MDB incoming cable (Ohms)
  mcpFeederROhm: number; // total effective R of MCP feeder cable (Ohms)
  mcpFeederXOhm: number; // total effective X of MCP feeder cable (Ohms)
  mcpFeederVdPercent: number;
  mdbIncomingVdPercent: number;
  backgroundRunningLoadKva: number;
}

export interface PumpCalcResult {
  pumpId: string;
  tag: string;
  name: string;
  ratedKw: number;
  totalQty: number;
  dutyQty: number;
  standbyQty: number;
  flaA: number;
  eitTableFlaA: number;
  lineInputCurrentA: number; // per pump (1.08*FLA for VFD, FLA otherwise)
  effectiveLinePf: number; // 0.95 for VFD, motor PF otherwise
  unitInputKw: number;
  unitInputKvar: number;
  unitInputKva: number;
  dutyTotalKw: number;
  dutyTotalKvar: number;
  dutyTotalKva: number;
  dutyTotalCurrentA: number;
  breakerAT: number;
  autoBreakerAT: number;
  eitMaxBreakerA: number;
  starterBom: StarterBomResult;
  fieldCable: CableCalcResult;
  fieldRaceway: RacewayCalcResult;
  runningVdPercent: number;
  cumulativeVdPercent: number;
  startingVdBranchPercent: number;
  startingVdUpstreamPercent: number;
  startingVdTotalPercent: number;
  status: ComplianceStatus;
  issues: ComplianceIssue[];
}

export interface BusbarSizingResult {
  spec: string;
  autoSpec: string;
  ampacityA: number;
  phaseBarText: string;
  neutralBarText: string;
  groundBarText: string;
  status: ComplianceStatus;
  issues: ComplianceIssue[];
}

export interface McpCalcResult {
  mcpId: string;
  tag: string;
  name: string;
  pumps: PumpCalcResult[];
  connectedKw: number;
  connectedKva: number;
  runningKw: number;
  runningKvar: number;
  runningKva: number;
  runningCurrentA: number;
  runningPf: number;
  vfdDutyKva: number;
  nonVfdDutyFlas: number[];
  largestDutyCurrentA: number;
  largestDutyBreakerA: number;
  auxCurrentA: number;
  eitDesignAmpacityA: number;
  eitMaxMainBreakerA: number;
  mainBreakerAT: number;
  autoMainBreakerAT: number;
  recommendedIcKa: number;
  busbar: BusbarSizingResult;
  feederCable: CableCalcResult;
  feederRaceway: RacewayCalcResult;
  status: ComplianceStatus;
  issues: ComplianceIssue[];
}

export interface MdbFeederCalcResult {
  feederId: string;
  tag: string;
  name: string;
  category: MdbFeederInput['category'];
  phase: PhaseAssignment;
  connectedKw: number;
  demandKw: number;
  demandKvar: number;
  demandKva: number;
  demandCurrentA: number;
  breakerAT: number;
  autoBreakerAT: number;
  cable: CableCalcResult;
  raceway: RacewayCalcResult;
  status: ComplianceStatus;
  issues: ComplianceIssue[];
}

export interface MdbCalcResult {
  tag: string;
  name: string;
  additionalFeeders: MdbFeederCalcResult[];
  connectedKw: number;
  connectedKva: number;
  demandKw: number;
  demandKvar: number;
  demandKva: number;
  demandCurrentA: number;
  combinedPf: number;
  phaseCurrentsA: { l1: number; l2: number; l3: number };
  maxPhaseCurrentA: number;
  imbalancePercent: number;
  eitMultiMotorDesignA: number;
  spareAdjustedDesignA: number;
  governingDesignA: number;
  mainBreakerAT: number;
  autoMainBreakerAT: number;
  mainBreakerType: 'MCCB' | 'ACB';
  recommendedIcKa: number;
  busbar: BusbarSizingResult;
  incomingCable: CableCalcResult;
  incomingRaceway: RacewayCalcResult;
  totalVfdDutyKva: number;
  status: ComplianceStatus;
  issues: ComplianceIssue[];
}

export interface TransformerCalcResult {
  sourceType: SourceType;
  demandKvaBeforeCap: number;
  demandKvaAfterCap: number;
  // Transformer mode outputs (null/0 in DIRECT_LV)
  selectedKva: number;
  autoKva: number;
  impedancePercent: number;
  autoImpedancePercent: number;
  loadingBeforeCapPercent: number;
  loadingAfterCapPercent: number;
  reserveKva: number;
  hvRatedCurrentA: number;
  lvRatedCurrentA: number;
  hvFuseLinkText: string;
  // Direct LV info
  directLvIscKa: number;
  status: ComplianceStatus;
  issues: ComplianceIssue[];
}

export interface BusShortCircuitItem {
  busId: string;
  busName: string;
  iscSourceOnlyKa: number;
  motorContributionKa: number;
  iscTotalKa: number;
  recommendedIcKa: number;
  rTotalOhm: number;
  xTotalOhm: number;
}

export interface ShortCircuitResult {
  includeMotorContribution: boolean;
  sourceScMva: number;
  buses: BusShortCircuitItem[];
  mdbBus: BusShortCircuitItem;
  mcpBuses: Record<string, BusShortCircuitItem>;
}

export interface CapacitorCalcResult {
  enabled: boolean;
  actualPf: number;
  targetPf: number;
  peaMeaPenaltyRisk: boolean;
  requiredKvar: number;
  selectedKvar: number;
  autoKvar: number;
  stepSizeKvar: number;
  stepCount: number;
  stepsLabel: string;
  ratedCurrentA: number;
  designCurrentA: number; // 1.35 * Ic
  breakerAT: number;
  cable: CableCalcResult;
  vfdSharePercent: number;
  detunedReactorRecommended: boolean;
  detunedReactorNote: string;
  projectedPfAfterCap: number;
  status: ComplianceStatus;
  issues: ComplianceIssue[];
}

export interface LightingRoomResult {
  roomId: string;
  name: string;
  areaM2: number;
  mountingHeightM: number;
  roomIndexK: number;
  uf: number;
  autoUf: number;
  requiredFixtures: number;
  gridRows: number;
  gridCols: number;
  actualLux: number;
  totalWatts: number;
  totalVa: number;
  lpdWPerM2: number;
  status: ComplianceStatus;
  issues: ComplianceIssue[];
}

export interface LightingProjectResult {
  rooms: LightingRoomResult[];
  totalAreaM2: number;
  totalFixtures: number;
  totalWatts: number;
  totalKw: number;
  totalKva: number;
  averageLpdWPerM2: number;
  status: ComplianceStatus;
  issues: ComplianceIssue[];
}

export interface MasterCableRow {
  id: string;
  circuitTag: string;
  from: string;
  to: string;
  description: string;
  phase: PhaseAssignment;
  loadCurrentA: number;
  designCurrentA: number;
  breakerText: string;
  cableSpecText: string;
  groundSizeMm2: number;
  lengthM: number;
  groupLabel: string;
  racewayText: string;
  fillPercent: number;
  vdPercent: number;
  eitRef: string;
  status: ComplianceStatus;
}

export interface ProjectSolution {
  lighting: LightingProjectResult;
  mcps: McpCalcResult[];
  mdb: MdbCalcResult;
  transformer: TransformerCalcResult;
  shortCircuit: ShortCircuitResult;
  capacitor: CapacitorCalcResult;
  masterCableSchedule: MasterCableRow[];
  allIssues: ComplianceIssue[];
  summaryCounts: { pass: number; warn: number; fail: number };
}
