<template>
  <div>
    <div class="panel" style="max-width:600px;">
      <div class="panel-head"><h3><AppIcon name="user" :size="16" /> Informations personnelles</h3></div>
      <div class="panel-body">
        <div class="form-grid" style="gap:12px;">
          <div class="form-group"><label>Nom</label><p style="margin:0;font-weight:600;">{{ auth.user?.nom }}</p></div>
          <div class="form-group"><label>Prénom</label><p style="margin:0;font-weight:600;">{{ auth.user?.prenom }}</p></div>
          <div class="form-group"><label>Email</label><p style="margin:0;font-weight:600;">{{ auth.user?.email }}</p></div>
          <div class="form-group"><label>Rôle</label><p style="margin:0;font-weight:600;">{{ auth.user?.role }}</p></div>
        </div>
        <div style="margin-top:20px;padding-top:16px;border-top:1px solid var(--gris-clair);">
          <button class="btn btn-danger" @click="handleLogout"><AppIcon name="log-out" :size="15" /> Se déconnecter</button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { useAuthStore } from '../../stores/auth';
import { useRouter } from 'vue-router';

const auth = useAuthStore();
const router = useRouter();

async function handleLogout() {
  await auth.logout();
  router.push('/login');
}
</script>
