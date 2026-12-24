export interface Project {
  id: string;
  name: string;
  targetSmiles: string;
  targetName?: string;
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
}
