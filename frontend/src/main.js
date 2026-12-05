import { createApp } from 'vue';
import { createPinia } from 'pinia';
import router from './router';
import App from './App.vue';
import AppIcon from './components/common/AppIcon.vue';
import './style.css';

const app = createApp(App);
app.component('AppIcon', AppIcon);
app.use(createPinia());
app.use(router);
app.mount('#app');
