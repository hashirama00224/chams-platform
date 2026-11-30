<template>
  <div id="app-layout" style="display:flex; height:100vh; overflow:hidden;">
    <!-- SIDEBAR -->
    <div id="sidebar" style="background: linear-gradient(180deg, #1565C0 0%, #1976D2 50%, #1E88E5 100%);">
      <div class="sidebar-brand">
        <h1>CHAMS<br>ENTREPRISE GROUPS</h1>
        <p>Espace client</p>
        <div style="margin-top:8px; height:3px; width:60px; background:linear-gradient(90deg, #F9A825, #FF8F00, #E65100); border-radius:2px;"></div>
      </div>
      <div class="nav-section">Mon espace</div>
      <div class="nav-item" :class="{ active: $route.path === '/dashboard' }" @click="navigate('/dashboard')">
        <span class="icon">📊</span> Tableau de bord
      </div>
      <div class="nav-item" :class="{ active: $route.path === '/commandes' }" @click="navigate('/commandes')">
        <span class="icon">🛒</span> Mes commandes
      </div>
      <div class="nav-item" :class="{ active: $route.path === '/commandes/nouvelle' }" @click="navigate('/commandes/nouvelle')">
        <span class="icon">➕</span> Nouvelle commande
      </div>
      <div class="nav-item" :class="{ active: $route.path === '/solde' }" @click="navigate('/solde')">
        <span class="icon">💳</span> Mon solde
      </div>
      <div class="nav-item" :class="{ active: $route.path === '/profil' }" @click="navigate('/profil')">
        <span class="icon">👤</span> Mon profil
      </div>
      <div class="sidebar-footer">v2.0 • Abidjan 2025</div>
    </div>

    <!-- MAIN -->
    <div id="main">
      <div id="topbar">
        <button class="btn btn-ghost btn-sm" @click="toggleSidebar" style="display:none;" id="menu-toggle">☰</button>
        <h2>{{ pageTitle }}</h2>
        <div class="topbar-right">
          <span style="font-size:12px;color:var(--texte-sec);">{{ currentDate }}</span>
          <button class="btn btn-ghost btn-sm" @click="toggleTheme" title="Changer le thème">🌙</button>
          <span style="font-size:12px;color:var(--bleu-fonce);font-weight:600;">{{ auth.user?.prenom }} {{ auth.user?.nom }}</span>
          <button class="btn btn-ghost btn-sm" @click="logout">🚪 Déconnexion</button>
        </div>
      </div>
      <div id="content">
        <router-view />
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed, ref } from 'vue';
import { useRouter, useRoute } from 'vue-router';
import { useAuthStore } from '../stores/auth';

const router = useRouter();
const route = useRoute();
const auth = useAuthStore();

const pageTitle = computed(() => {
  const titles = {
    '/dashboard': 'Tableau de bord',
    '/commandes': 'Mes commandes',
    '/commandes/nouvelle': 'Nouvelle commande',
    '/solde': 'Mon solde et mes factures',
    '/profil': 'Mon profil',
  };
  return titles[route.path] || 'Espace client';
});

const currentDate = new Date().toLocaleDateString('fr-FR', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });

const isDark = ref(localStorage.getItem('theme') === 'dark');
if (isDark.value) document.documentElement.setAttribute('data-theme', 'dark');

function toggleTheme() {
  isDark.value = !isDark.value;
  if (isDark.value) {
    document.documentElement.setAttribute('data-theme', 'dark');
    localStorage.setItem('theme', 'dark');
  } else {
    document.documentElement.removeAttribute('data-theme');
    localStorage.setItem('theme', 'light');
  }
}

function toggleSidebar() {
  const sidebar = document.getElementById('sidebar');
  if (sidebar) sidebar.classList.toggle('sidebar-open');
}

function navigate(path) {
  router.push(path);
  const sidebar = document.getElementById('sidebar');
  if (sidebar) sidebar.classList.remove('sidebar-open');
}

async function logout() {
  await auth.logout();
  router.push('/login');
}
</script>
