<template>
  <router-view />
  <OfflineIndicator />
  <InstallPwaPrompt />
  <ToastStack />
  <ConfirmDialog />
</template>

<script setup>
import OfflineIndicator from './components/OfflineIndicator.vue';
import InstallPwaPrompt from './components/InstallPwaPrompt.vue';
import ToastStack from './components/common/ToastStack.vue';
import ConfirmDialog from './components/common/ConfirmDialog.vue';
</script>
