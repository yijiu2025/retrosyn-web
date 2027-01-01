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
        path: 'steps/:stepId/materials',
        name: 'stepMaterial',
        component: () => import('@/views/projects/StepMaterialView.vue'),
        meta: { title: '物料设置', tab: 'projects' }
      },
      {
        path: 'notes',
        name: 'notes',
        component: NotesListView,
        meta: { title: '笔记', tab: 'notes' }
      },
      {
        path: 'notes/new',
        name: 'noteNew',
        component: () => import('@/views/notes/NoteEditorView.vue'),
        meta: { title: '新建笔记', tab: 'notes' }
      },
      {
        path: 'notes/:noteId/edit',
        name: 'noteEdit',
        component: () => import('@/views/notes/NoteEditorView.vue'),
        meta: { title: '编辑笔记', tab: 'notes' }
      },
      {
        path: 'notes/:noteId',
        name: 'noteDetail',
        component: () => import('@/views/notes/NoteDetailView.vue'),
        meta: { title: '笔记详情', tab: 'notes' }
      },
      {
        path: 'tools',
        name: 'tools',
        component: ToolsHomeView,
        meta: { title: '工具', tab: 'tools' }
      },
      {
        path: 'tools/:toolKey',
        name: 'toolDetail',
        component: () => import('@/views/tools/ToolDetailView.vue'),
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
        path: 'settings/model',
        name: 'settingsModel',
        component: () => import('@/views/settings/SettingsModelView.vue'),
        meta: { title: '模型设置', tab: 'me' }
      },
      {
        path: 'settings/my-devices',
        name: 'settingsMyDevices',
        component: () => import('@/views/settings/SettingsMyDevicesView.vue'),
        meta: { title: '我的模型设备', tab: 'me' }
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
    meta: { title: '登录', public: true }
  },
  {
    path: '/register',
    name: 'register',
    component: () => import('@/views/auth/RegisterView.vue'),
    meta: { title: '注册', public: true }
  },
  {
    path: '/forgot-password',
    name: 'forgotPassword',
    component: () => import('@/views/auth/ForgotPasswordView.vue'),
    meta: { title: '找回密码', public: true }
  },
  {
    // 兼容邮件重置链接指向 /reset-password?token=...
    path: '/reset-password',
    redirect: to => ({ path: '/forgot-password', query: to.query, hash: to.hash })
  },
  {
    path: '/share/:token',
    name: 'shareView',
    component: () => import('@/views/share/ShareView.vue'),
    meta: { title: '路线分享', public: true }
  },
  {
    path: '/:pathMatch(.*)*',
    redirect: '/projects'
  }
];

export { routes };
export default routes;
