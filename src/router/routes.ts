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
        meta: { title: '项目', tab: 'projects' }
      },
      {
        path: 'projects/:projectId',
        name: 'projectDetail',
        component: () => import('@/views/projects/ProjectDetailView.vue'),
        meta: { title: '项目详情', tab: 'projects' }
      },
      {
        path: 'projects/:projectId/routes/:routeId',
        name: 'routeDetail',
        component: () => import('@/views/projects/RouteDetailView.vue'),
        meta: { title: '路线', tab: 'projects' }
      },
      {
        path: 'projects/:projectId/routes/:routeId/steps/:stepId',
        name: 'stepDetail',
        component: () => import('@/views/projects/StepDetailView.vue'),
        meta: { title: '步骤', tab: 'projects' }
      },
      {
        path: 'notes',
        name: 'notes',
        component: () => import('@/views/notes/NotesListView.vue'),
        meta: { title: '笔记', tab: 'notes' }
      },
      {
        path: 'tools',
        name: 'tools',
        component: () => import('@/views/tools/ToolsHomeView.vue'),
        meta: { title: '工具', tab: 'tools' }
      },
      {
        path: 'me',
        name: 'me',
        component: () => import('@/views/profile/ProfileView.vue'),
        meta: { title: '我的', tab: 'me' }
      },
      {
        path: 'search',
        name: 'search',
        component: () => import('@/views/search/SearchView.vue'),
        meta: { title: '搜索', tab: 'projects' }
      },
      {
        path: 'messages',
        name: 'messages',
        component: () => import('@/views/messages/MessagesView.vue'),
        meta: { title: '消息', tab: 'me' }
      }
    ]
  },
  {
    path: '/design/frame',
    name: 'designFrame',
    component: () => import('@/design/frame/FramePreview.vue'),
    meta: { title: '框架设计预览' }
  },
  {
    path: '/share/:token',
    name: 'shareView',
    component: () => import('@/views/share/ShareView.vue'),
    meta: { title: '路线分享' }
  },
  {
    path: '/:pathMatch(.*)*',
    redirect: '/projects'
  }
];

export { routes };
export default routes;
