import { createRouter, createWebHistory } from 'vue-router';
import { useAuthStore } from '@/stores/auth';
import routes from './routes';

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes
});

router.beforeEach(async (to) => {
  const auth = useAuthStore();
  if (!auth.checked) await auth.refresh();
  if (!to.meta.public && !auth.me && !auth.guest) {
    return { name: 'login', query: { redirect: to.fullPath } };
  }
  return true;
});

export default router;
