<template>
  <div class="modal-overlay" :class="{ show: !!state }" @keydown.escape="cancel">
    <div class="modal" role="dialog" aria-modal="true" :aria-label="state?.title">
      <div class="modal-head"><h3>{{ state?.title }}</h3><button class="close-btn" aria-label="Fermer" @click="cancel">×</button></div>
      <div class="modal-body"><p>{{ state?.message }}</p></div>
      <div class="modal-foot">
        <button class="btn btn-ghost" @click="cancel">Annuler</button>
        <button class="btn btn-primary" @click="ok">Confirmer</button>
      </div>
    </div>
  </div>
</template>

<script setup>
import { useConfirm } from '../../composables/useConfirm';

const { state, settle } = useConfirm();

function ok() { settle(true); }
function cancel() { settle(false); }
</script>
