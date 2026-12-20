import { createApp } from 'vue';
import { createPinia } from 'pinia';
import router from './router';
import App from './App.vue';
import AppIcon from './components/common/AppIcon.vue';
import { associateLabels, watchLabels } from './utils/a11y';
import { initPwaInstall } from './composables/usePwaInstall';
import './style.css';

initPwaInstall();
const app = createApp(App);
app.component('AppIcon', AppIcon);
app.use(createPinia());
app.use(router);
router.afterEach(() => associateLabels());
app.mount('#app');
watchLabels();
