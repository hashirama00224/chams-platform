<template>
  <router-view />
  <OfflineIndicator />
  <InstallPwaPrompt />
  <PwaUpdatePrompt />
  <ToastStack />
  <ConfirmDialog />
</template>

<script setup>
import OfflineIndicator from './components/OfflineIndicator.vue';
import InstallPwaPrompt from './components/InstallPwaPrompt.vue';
import PwaUpdatePrompt from './components/PwaUpdatePrompt.vue';
import ToastStack from './components/common/ToastStack.vue';
import ConfirmDialog from './components/common/ConfirmDialog.vue';
</script>
