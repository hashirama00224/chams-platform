<template>
  <div class="workspace-shell">
    <WorkspaceTabs v-if="tabsVisibles.length > 1" :tabs="tabsVisibles" />
    <router-view />
  </div>
</template>

<script setup>
import { computed } from 'vue';
import { useRoute } from 'vue-router';
import { WORKSPACES } from '../config/workspaces';
import { can } from '../config/permissions';
import { useAuthStore } from '../stores/auth';
import WorkspaceTabs from '../components/common/WorkspaceTabs.vue';

const route = useRoute();
const auth = useAuthStore();

const tabsVisibles = computed(() => {
  const workspace = WORKSPACES[route.meta.workspace];
  if (!workspace) return [];
  const role = auth.user?.role;
  return workspace.tabs.filter((tab) => !tab.perm || can(role, tab.perm));
});
</script>
