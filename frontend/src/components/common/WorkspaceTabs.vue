<template>
  <nav class="workspace-tabs" aria-label="Sous-navigation du module">
    <router-link
      v-for="tab in tabs"
      :key="tab.to"
      :to="tab.to"
      class="workspace-tab"
    >
      <AppIcon :name="tab.icon" :size="15" aria-hidden="true" />
      <span>{{ tab.label }}</span>
    </router-link>
  </nav>
</template>

<script setup>
import AppIcon from './AppIcon.vue';

defineProps({
  tabs: {
    type: Array,
    required: true,
  },
});
</script>

<style scoped>
.workspace-tabs {
  display: flex;
  gap: 6px;
  margin-bottom: 16px;
  padding: 5px;
  background: var(--c-surface-2, rgba(255, 255, 255, 0.06));
  border: 1px solid var(--gris-bord, rgba(255, 255, 255, 0.18));
  border-radius: 12px;
  overflow-x: auto;
  scrollbar-width: thin;
}

.workspace-tab {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 8px 14px;
  border-radius: 8px;
  font-size: 13px;
  font-weight: 600;
  color: var(--texte-sec, rgba(228, 233, 255, 0.68));
  text-decoration: none;
  white-space: nowrap;
  transition: background 0.15s ease, color 0.15s ease;
}

.workspace-tab:hover {
  background: var(--bleu-clair, rgba(91, 124, 255, 0.16));
  color: #fff;
}

.workspace-tab.router-link-exact-active {
  background: var(--bleu, #4c6fff);
  color: #fff;
}

@media (max-width: 640px) {
  .workspace-tabs {
    margin-left: -4px;
    margin-right: -4px;
  }

  .workspace-tab {
    padding: 8px 12px;
    font-size: 12px;
  }
}
</style>
