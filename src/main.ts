import { createApp } from 'vue';
import { createPinia } from 'pinia';
import App from './App.vue';
import router from './router';
import { bootstrapApp } from './bootstrap';
import './styles/base.css';

bootstrapApp();

createApp(App).use(createPinia()).use(router).mount('#app');
