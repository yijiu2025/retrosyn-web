import { defineStore } from 'pinia';
import {
  STORES,
  clearStore,
  deleteItem,
  exportSnapshot,
  importSnapshot,
  listAll,
  newId,
  putItem
} from '@/local/db';
import type {
  AnalysisRecord,
  BackupSnapshot,
  Experiment,
  Note,
  Project,
  RouteRecord,
  Step,
  StepConditions
} from '@/local/types';
import { buildDemoData } from '@/local/demo';

interface ProjectPayload {
  name: string;
  targetSmiles: string;
  targetName?: string;
  targetCas?: string;
  formula?: string;
  molecularWeight?: number;
  source?: string;
}

function nowIso(): string {
  return new Date().toISOString();
}

const useRetrosynStore = defineStore('retrosyn', {
  state: () => ({
    ready: false,
    loading: false,
    projects: [] as Project[],
    routes: [] as RouteRecord[],
    steps: [] as Step[],
    experiments: [] as Experiment[],
    notes: [] as Note[],
    analyses: [] as AnalysisRecord[]
  }),
  actions: {
    async init(): Promise<void> {
      if (this.ready || this.loading) return;
      this.loading = true;
      try {
        const [projects, routes, steps, experiments, notes, analyses] = await Promise.all([
          listAll<Project>(STORES.projects),
          listAll<RouteRecord>(STORES.routes),
          listAll<Step>(STORES.steps),
          listAll<Experiment>(STORES.experiments),
          listAll<Note>(STORES.notes),
          listAll<AnalysisRecord>(STORES.analyses)
        ]);
        this.projects = projects;
        this.routes = routes;
        this.steps = steps;
        this.experiments = experiments;
        this.notes = notes;
        this.analyses = analyses;
        this.ready = true;
      } finally {
        this.loading = false;
      }
    },
    async createProject(payload: ProjectPayload): Promise<Project> {
      const now = nowIso();
      const project: Project = {
        id: newId('prj'),
        name: payload.name.trim() || payload.targetName?.trim() || payload.targetSmiles.trim(),
        targetSmiles: payload.targetSmiles.trim(),
        targetName: payload.targetName?.trim() || undefined,
        targetCas: payload.targetCas?.trim() || undefined,
        formula: payload.formula || undefined,
        molecularWeight: payload.molecularWeight,
        source: payload.source || 'manual',
        favorite: false,
        status: 'active',
        createdAt: now,
        updatedAt: now
      };
      await putItem(STORES.projects, project);
      this.projects.unshift(project);
      return project;
    },
    async updateProject(id: string, patch: Partial<Project>): Promise<Project | undefined> {
      const project = this.projects.find(item => item.id === id);
      if (!project) return undefined;
      Object.assign(project, patch, { updatedAt: nowIso() });
      await putItem(STORES.projects, project);
      return project;
    },
    async deleteProject(id: string): Promise<void> {
      const routeIds = this.routes.filter(r => r.projectId === id).map(r => r.id);
      const stepIds = this.steps.filter(s => s.projectId === id).map(s => s.id);
      for (const exp of this.experiments.filter(e => e.projectId === id)) {
        await deleteItem(STORES.experiments, exp.id);
      }
      for (const stepId of stepIds) await deleteItem(STORES.steps, stepId);
      for (const routeId of routeIds) await deleteItem(STORES.routes, routeId);
      await deleteItem(STORES.projects, id);
      this.projects = this.projects.filter(p => p.id !== id);
      this.routes = this.routes.filter(r => r.projectId !== id);
      this.steps = this.steps.filter(s => s.projectId !== id);
      this.experiments = this.experiments.filter(e => e.projectId !== id);
    },
    async createRoute(projectId: string, name: string, description = ''): Promise<RouteRecord> {
      const now = nowIso();
      const route: RouteRecord = {
        id: newId('rt'),
        projectId,
        name: name.trim() || '路线 1',
        description: description.trim() || undefined,
        creationMode: 'manual_step',
        createdAt: now,
        updatedAt: now
      };
      await putItem(STORES.routes, route);
      this.routes.push(route);
      await this.updateProject(projectId, {});
      return route;
    },
    async saveRouteMeta(id: string, patch: Partial<RouteRecord>): Promise<RouteRecord | undefined> {
      const route = this.routes.find(item => item.id === id);
      if (!route) return undefined;
      Object.assign(route, patch, { updatedAt: nowIso() });
      await putItem(STORES.routes, route);
      return route;
    },
    async createStep(
      routeId: string,
      payload: { productSmiles: string; productName?: string; reactantsJson?: Array<Record<string, unknown>> }
    ): Promise<Step> {
      const route = this.routes.find(r => r.id === routeId);
      if (!route) throw new Error('路线不存在');
      const now = nowIso();
      const maxIndex = this.steps
        .filter(s => s.routeId === routeId)
        .reduce((max, s) => Math.max(max, s.stepIndex), 0);
      const step: Step = {
        id: newId('stp'),
        projectId: route.projectId,
        routeId,
        stepIndex: maxIndex + 1,
        productSmiles: payload.productSmiles.trim(),
        productName: payload.productName?.trim() || undefined,
        reactantsJson: payload.reactantsJson || [],
        conditionsJson: null,
        status: 'draft',
        origin: 'manual',
        createdAt: now,
        updatedAt: now
      };
      await putItem(STORES.steps, step);
      this.steps.push(step);
      return step;
    },
    async updateStep(id: string, patch: Partial<Step>): Promise<Step | undefined> {
      const step = this.steps.find(s => s.id === id);
      if (!step) return undefined;
      Object.assign(step, patch, { updatedAt: nowIso() });
      await putItem(STORES.steps, step);
      return step;
    },
    async saveConditions(id: string, conditions: StepConditions): Promise<Step | undefined> {
      return this.updateStep(id, { conditionsJson: conditions });
    },
    async deleteStep(id: string): Promise<void> {
      await deleteItem(STORES.steps, id);
      this.steps = this.steps.filter(s => s.id !== id);
      for (const exp of this.experiments.filter(e => e.stepId === id)) {
        await deleteItem(STORES.experiments, exp.id);
      }
      this.experiments = this.experiments.filter(e => e.stepId !== id);
    },
    async addExperiment(
      stepId: string,
      payload: { title: string; objective?: string; procedureMd?: string; observations?: string }
    ): Promise<Experiment> {
      const step = this.steps.find(s => s.id === stepId);
      if (!step) throw new Error('步骤不存在');
      const now = nowIso();
      const experiment: Experiment = {
        id: newId('exp'),
        projectId: step.projectId,
        routeId: step.routeId,
        stepId,
        title: payload.title.trim() || `实验 ${new Date().toLocaleString()}`,
        status: 'planned',
        objective: payload.objective?.trim() || undefined,
        procedureMd: payload.procedureMd?.trim() || undefined,
        observations: payload.observations?.trim() || undefined,
        startedAt: now,
        createdAt: now,
        updatedAt: now
      };
      await putItem(STORES.experiments, experiment);
      this.experiments.push(experiment);
      return experiment;
    },
    async updateExperiment(id: string, patch: Partial<Experiment>): Promise<Experiment | undefined> {
      const experiment = this.experiments.find(item => item.id === id);
      if (!experiment) return undefined;
      Object.assign(experiment, patch, { updatedAt: nowIso() });
      await putItem(STORES.experiments, experiment);
      return experiment;
    },
    async saveNote(payload: { id?: string; title: string; contentMd: string; tags?: string[] }): Promise<Note> {
      const existing = payload.id ? this.notes.find(n => n.id === payload.id) : undefined;
      const now = nowIso();
      const note: Note = existing
        ? {
            ...existing,
            title: payload.title.trim(),
            contentMd: payload.contentMd,
            tags: payload.tags || existing.tags,
            updatedAt: now
          }
        : {
            id: newId('note'),
            title: payload.title.trim(),
            contentMd: payload.contentMd,
            tags: payload.tags || [],
            createdAt: now,
            updatedAt: now
          };
      await putItem(STORES.notes, note);
      if (existing) {
        const index = this.notes.findIndex(n => n.id === note.id);
        if (index >= 0) this.notes[index] = note;
      } else {
        this.notes.unshift(note);
      }
      return note;
    },
    async deleteNote(id: string): Promise<void> {
      await deleteItem(STORES.notes, id);
      this.notes = this.notes.filter(n => n.id !== id);
    },
    async saveAnalysis(record: Omit<AnalysisRecord, 'id' | 'updatedAt'> & { id?: string }): Promise<AnalysisRecord> {
      const existing = this.analyses.find(
        a => a.scope === record.scope && a.targetId === record.targetId && a.module === record.module
      );
      const saved: AnalysisRecord = {
        id: existing?.id || record.id || newId('ana'),
        scope: record.scope,
        targetId: record.targetId,
        module: record.module,
        title: record.title,
        text: record.text,
        model: record.model,
        source: record.source,
        updatedAt: nowIso()
      };
      await putItem(STORES.analyses, saved);
      if (existing) {
        const index = this.analyses.findIndex(a => a.id === existing.id);
        if (index >= 0) this.analyses[index] = saved;
      } else {
        this.analyses.push(saved);
      }
      return saved;
    },
    async exportAll(): Promise<BackupSnapshot> {
      return exportSnapshot();
    },
    async importAll(snapshot: BackupSnapshot): Promise<void> {
      await importSnapshot(snapshot);
      await this.init();
      const [projects, routes, steps, experiments, notes, analyses] = await Promise.all([
        listAll<Project>(STORES.projects),
        listAll<RouteRecord>(STORES.routes),
        listAll<Step>(STORES.steps),
        listAll<Experiment>(STORES.experiments),
        listAll<Note>(STORES.notes),
        listAll<AnalysisRecord>(STORES.analyses)
      ]);
      this.projects = projects;
      this.routes = routes;
      this.steps = steps;
      this.experiments = experiments;
      this.notes = notes;
      this.analyses = analyses;
    },
    async seedDemo(): Promise<void> {
      await this.init();
      await this.clearDemo();
      const demo = buildDemoData();
      await Promise.all([
        ...demo.projects.map(item => putItem(STORES.projects, item)),
        ...demo.routes.map(item => putItem(STORES.routes, item)),
        ...demo.steps.map(item => putItem(STORES.steps, item)),
        ...demo.experiments.map(item => putItem(STORES.experiments, item)),
        ...demo.notes.map(item => putItem(STORES.notes, item)),
        ...demo.analyses.map(item => putItem(STORES.analyses, item))
      ]);
      this.projects = [...demo.projects, ...this.projects];
      this.routes = [...demo.routes, ...this.routes];
      this.steps = [...demo.steps, ...this.steps];
      this.experiments = [...demo.experiments, ...this.experiments];
      this.notes = [...demo.notes, ...this.notes];
      this.analyses = [...demo.analyses, ...this.analyses];
    },
    async resetLocalData(): Promise<void> {
      await this.init();
      for (const storeName of Object.values(STORES)) await clearStore(storeName);
      this.projects = [];
      this.routes = [];
      this.steps = [];
      this.experiments = [];
      this.notes = [];
      this.analyses = [];
    },
    async clearDemo(): Promise<void> {
      await this.init();
      const clean = async <T extends { id: string }>(
        storeName: (typeof STORES)[keyof typeof STORES],
        items: T[]
      ): Promise<T[]> => {
        const demoItems = items.filter(item => item.id.startsWith('demo-'));
        for (const item of demoItems) await deleteItem(storeName, item.id);
        return items.filter(item => !item.id.startsWith('demo-'));
      };
      this.projects = await clean(STORES.projects, this.projects);
      this.routes = await clean(STORES.routes, this.routes);
      this.steps = await clean(STORES.steps, this.steps);
      this.experiments = await clean(STORES.experiments, this.experiments);
      this.notes = await clean(STORES.notes, this.notes);
      this.analyses = await clean(STORES.analyses, this.analyses);
    }
  }
});

export { useRetrosynStore };
