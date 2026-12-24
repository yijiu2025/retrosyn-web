import type { RouteRecordRaw } from 'vue-router';
import AppShell from '@/layouts/AppShell.vue';
import ProjectsHomeView from '@/views/projects/ProjectsHomeView.vue';
import NotesListView from '@/views/notes/NotesListView.vue';
import ToolsHomeView from '@/views/tools/ToolsHomeView.vue';
import ProfileView from '@/views/profile/ProfileView.vue';

const routes: RouteRecordRaw[] = [
  {
    path: '/',
    component: AppShell,
    redirect: '/projects',
    children: [
      {
        path: 'projects',
        name: 'projects',
        component: ProjectsHomeView,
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
        path: 'experiments/:experimentId',
        name: 'experimentDetail',
        component: () => import('@/views/experiments/ExperimentDetailView.vue'),
        meta: { title: '实验详情', tab: 'projects' }
      },
      {
        path: 'notes',
        name: 'notes',
        component: NotesListView,
        meta: { title: '笔记', tab: 'notes' }
      },
      {
        path: 'tools',
        name: 'tools',
        component: ToolsHomeView,
        meta: { title: '工具', tab: 'tools' }
      },
      {
        path: 'me',
        name: 'me',
        component: ProfileView,
        meta: { title: '我的', tab: 'me' }
      },
      {
        path: 'settings/server',
        name: 'settingsServer',
        component: () => import('@/views/settings/SettingsServerView.vue'),
        meta: { title: '服务器与同步', tab: 'me' }
      },
      {
        path: 'settings/compute',
        name: 'settingsCompute',
        component: () => import('@/views/settings/SettingsComputeView.vue'),
        meta: { title: '推理服务', tab: 'me' }
      },
      {
        path: 'settings/provider',
        name: 'settingsProvider',
        component: () => import('@/views/settings/SettingsProviderView.vue'),
        meta: { title: '我的算力节点', tab: 'me' }
      },
      {
        path: 'settings/llm',
        name: 'settingsLlm',
        component: () => import('@/views/settings/SettingsLlmView.vue'),
        meta: { title: 'LLM 配置', tab: 'me' }
      },
      {
        path: 'settings/appearance',
        name: 'settingsAppearance',
        component: () => import('@/views/settings/SettingsAppearanceView.vue'),
        meta: { title: '外观与交互', tab: 'me' }
      },
      {
        path: 'settings/notifications',
        name: 'settingsNotifications',
        component: () => import('@/views/settings/SettingsNotificationsView.vue'),
        meta: { title: '通知', tab: 'me' }
      },
      {
        path: 'settings/storage',
        name: 'settingsStorage',
        component: () => import('@/views/settings/SettingsStorageView.vue'),
        meta: { title: '存储与离线数据', tab: 'me' }
      },
      {
        path: 'settings/about',
        name: 'settingsAbout',
        component: () => import('@/views/settings/SettingsAboutView.vue'),
        meta: { title: '关于与帮助', tab: 'me' }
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
    path: '/login',
    name: 'login',
    component: () => import('@/views/auth/LoginView.vue'),
    meta: { title: '登录' }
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
