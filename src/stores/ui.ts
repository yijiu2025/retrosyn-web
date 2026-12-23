import { defineStore } from 'pinia';

const useUiStore = defineStore('ui', {
  state: () => ({
    newProjectTick: 0,
    newNoteTick: 0
  }),
  actions: {
    openNewProject(): void {
      this.newProjectTick += 1;
    },
    openNewNote(): void {
      this.newNoteTick += 1;
    }
  }
});

export { useUiStore };
export default useUiStore;
