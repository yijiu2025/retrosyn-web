import type { RouteRecordRaw } from 'vue-router';
import AppShell from '@/layouts/AppShell.vue';

const routes: RouteRecordRaw[] = [
  {
    path: '/',
    component: AppShell,
    redirect: '/projects',
    children: [
      {
        path: 'projects',
        name: 'projects',
        component: () => import('@/views/projects/ProjectsHomeView.vue'),
        meta: { title: '项目' }
      },
      {
        path: 'notes',
        name: 'notes',
        component: () => import('@/views/notes/NotesListView.vue'),
        meta: { title: '笔记' }
      },
      {
        path: 'tools',
        name: 'tools',
        component: () => import('@/views/tools/ToolsHomeView.vue'),
        meta: { title: '工具' }
      },
      {
        path: 'me',
        name: 'me',
        component: () => import('@/views/profile/ProfileView.vue'),
        meta: { title: '我的' }
      }
    ]
  },
  {
    path: '/:pathMatch(.*)*',
    redirect: '/projects'
  }
];

export { routes };
export default routes;
