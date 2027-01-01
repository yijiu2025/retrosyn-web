import { defineStore } from 'pinia';

export type ProjectViewMode = 'card' | 'list';
const PROJECT_VIEW_KEY = 'retrosyn-project-view';

function readProjectView(): ProjectViewMode {
  try {
    return localStorage.getItem(PROJECT_VIEW_KEY) === 'card' ? 'card' : 'list';
  } catch {
    return 'list';
  }
}

const useUiStore = defineStore('ui', {
  state: () => ({
    newProjectTick: 0,
    newRouteTick: 0,
    newStepTick: 0,
    editTargetTick: 0,
    deleteProjectTick: 0,
    projectView: readProjectView() as ProjectViewMode
  }),
  actions: {
    openNewProject(): void {
      this.newProjectTick += 1;
    },
    openNewRoute(): void {
      this.newRouteTick += 1;
    },
    openNewStep(): void {
      this.newStepTick += 1;
    },
    openEditTarget(): void {
      this.editTargetTick += 1;
    },
    openDeleteProject(): void {
      this.deleteProjectTick += 1;
    },
    setProjectView(mode: ProjectViewMode): void {
      this.projectView = mode;
      try {
        localStorage.setItem(PROJECT_VIEW_KEY, mode);
      } catch {
        // 忽略存储不可用的情况
      }
    }
  }
});

export { useUiStore };
export default useUiStore;
