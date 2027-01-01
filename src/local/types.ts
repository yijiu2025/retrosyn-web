export interface Project {
  id: string;
  name: string;
  targetSmiles: string;
  targetName?: string;
  /** targetName 是否为根据结构式自动生成（结构变更时同步重命名） */
  nameAuto?: boolean;
  targetCas?: string;
  formula?: string;
  molecularWeight?: number;
  favorite?: boolean;
  source?: string;
  status: string;
  createdAt: string;
  updatedAt: string;
}

export interface RouteRecord {
  id: string;
  projectId: string;
  name: string;
  description?: string;
  creationMode: string;
  createdAt: string;
  updatedAt: string;
}

export interface StoichRow {
  id: string;
  name: string;
  smiles?: string;
  cas?: string;
  mw?: number;
  equiv?: number;
  density?: number;
  purity?: number;
  massMg?: number;
  unit?: 'mg' | 'g' | 'mL';
  /** 物料角色：底物/试剂/溶剂/催化剂等 */
  role?: string;
  /** 溶液浓度（mol/L 或 %），配合浓度单位换算 */
  concentration?: number;
  concentrationUnit?: 'mol/L' | '%';
  /** 备注（批次、供应商、注意事项） */
  note?: string;
}

/** 常用物料库条目 */
export interface Reagent {
  id: string;
  name: string;
  /** name 是否为根据结构式自动生成（结构变更时同步重命名） */
  nameAuto?: boolean;
  smiles?: string;
  cas?: string;
  mw?: number;
  density?: number;
  purity?: number;
  unit?: 'mg' | 'g' | 'mL';
  role?: string;
  note?: string;
  /** 存放位置（选填，如「A 柜 3 层 2 格」） */
  location?: string;
  /** 存放位置照片（选填，压缩后的 data URL） */
  locationPhoto?: string;
  source?: 'manual' | 'builtin' | 'draw' | 'photo';
  createdAt: string;
  updatedAt: string;
}

export interface StepConditions {
  solvent?: string;
  temperature?: string;
  time?: string;
  atmosphere?: string;
  baseMmol?: number;
  stoich?: StoichRow[];
  notes?: string;
}

export interface Step {
  id: string;
  projectId: string;
  routeId: string;
  stepIndex: number;
  productSmiles: string;
  productName?: string;
  reactantsJson: Array<Record<string, unknown>>;
  conditionsJson: StepConditions | null;
  notes?: string;
  status: string;
  origin: string;
  createdAt: string;
  updatedAt: string;
}

export interface ExperimentTimelineEvent {
  id: string;
  time: string;
  type: string;
  desc: string;
  occurredAt?: string;
}

export interface Experiment {
  id: string;
  projectId: string;
  routeId?: string;
  stepId?: string;
  title: string;
  status: string;
  objective?: string;
  procedureMd?: string;
  observations?: string;
  timeline?: ExperimentTimelineEvent[];
  startedAt?: string;
  finishedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Note {
  id: string;
  title: string;
  contentMd: string;
  tags: string[];
  projectId?: string;
  stepId?: string;
  createdAt: string;
  updatedAt: string;
}

export interface AnalysisRecord {
  id: string;
  scope: 'step' | 'route';
  targetId: string;
  module: string;
  title?: string;
  text: string;
  model?: string;
  source?: string;
  updatedAt: string;
}

export interface BackupSnapshot {
  formatVersion: string;
  exportedAt: string;
  projects: Project[];
  routes: RouteRecord[];
  steps: Step[];
  experiments: Experiment[];
  notes: Note[];
  analyses: AnalysisRecord[];
  reagents?: Reagent[];
}
