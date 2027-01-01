import { defineStore } from 'pinia';
import { getMe, logout as apiLogout, type MeResult } from '@/api/auth';

const useAuthStore = defineStore('auth', {
  state: () => ({
    me: null as MeResult | null,
    loading: false,
    checked: false,
    guest: false
  }),
  actions: {
    async refresh(): Promise<void> {
      this.loading = true;
      try {
        this.me = await getMe();
        this.guest = false;
      } catch {
        this.me = null;
      } finally {
        this.checked = true;
        this.loading = false;
      }
    },
    enterGuest(): void {
      this.guest = true;
    },
    async logout(): Promise<void> {
      try {
        await apiLogout();
      } catch {
        // 会话已失效也清理本地状态
      }
      this.me = null;
      this.guest = false;
    }
  }
});

export { useAuthStore };
export default useAuthStore;
