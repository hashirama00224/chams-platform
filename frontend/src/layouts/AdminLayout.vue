<template>
  <div id="app-layout" style="display:flex; height:100vh; overflow:hidden;">
    <!-- SIDEBAR -->
    <div id="sidebar">
      <div class="sidebar-brand">
        <h1>CHAMS<br>ENTREPRISE GROUPS</h1>
        <p>Société de distribution</p>
        <div style="margin-top:8px; height:3px; width:60px; background:linear-gradient(90deg, #F9A825, #FF8F00, #E65100); border-radius:2px;"></div>
      </div>
      <div class="nav-section">Principal</div>
      <div class="nav-item" :class="{ active: $route.path === '/admin' }" @click="navigate('/admin')">
        <span class="icon">📊</span> Tableau de bord
      </div>
      <div class="nav-item" :class="{ active: $route.path === '/admin/clients' }" @click="navigate('/admin/clients')">
        <span class="icon">🏪</span> Points de vente
      </div>
      <div class="nav-item" :class="{ active: $route.path === '/admin/produits' }" @click="navigate('/admin/produits')">
        <span class="icon">📦</span> Produits & Stock
      </div>
      <div class="nav-item" :class="{ active: $route.path === '/admin/commandes' }" @click="navigate('/admin/commandes')">
        <span class="icon">🛒</span> Commandes
      </div>
      <div class="nav-section">Logistique</div>
      <div class="nav-item" :class="{ active: $route.path === '/admin/fournisseurs' }" @click="navigate('/admin/fournisseurs')">
        <span class="icon">🛍️</span> Fournisseurs
      </div>
      <div class="nav-item" :class="{ active: $route.path === '/admin/achats' }" @click="navigate('/admin/achats')">
        <span class="icon">📋</span> Approvisionnements
      </div>
      <div class="nav-item" :class="{ active: $route.path === '/admin/livraisons' }" @click="navigate('/admin/livraisons')">
        <span class="icon">🚚</span> Livraisons
      </div>
      <div class="nav-section">Finance</div>
      <div class="nav-item" :class="{ active: $route.path === '/admin/finances' }" @click="navigate('/admin/finances')">
        <span class="icon">💰</span> Finances
      </div>
      <div class="nav-item" :class="{ active: $route.path === '/admin/tresorerie' }" @click="navigate('/admin/tresorerie')">
        <span class="icon">🏦</span> Trésorerie
      </div>
      <div class="nav-item" :class="{ active: $route.path === '/admin/comptabilite' }" @click="navigate('/admin/comptabilite')">
        <span class="icon">📒</span> Comptabilité
      </div>
      <div class="nav-section">Outils</div>
      <div class="nav-item" :class="{ active: $route.path === '/admin/alertes' }" @click="navigate('/admin/alertes')">
        <span class="icon">🔔</span> Alertes
      </div>
      <div class="nav-item" :class="{ active: $route.path === '/admin/suggestions' }" @click="navigate('/admin/suggestions')">
        <span class="icon">🧠</span> Suggestions
      </div>
      <div class="sidebar-footer">v2.0 • Abidjan 2025</div>
    </div>

    <!-- MAIN -->
    <div id="main">
      <div id="topbar">
        <h2>{{ pageTitle }}</h2>
        <div class="topbar-right">
          <span style="font-size:12px;color:var(--texte-sec);">{{ currentDate }}</span>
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
import { computed } from 'vue';
import { useRouter, useRoute } from 'vue-router';
import { useAuthStore } from '../stores/auth';

const router = useRouter();
const route = useRoute();
const auth = useAuthStore();

const pageTitle = computed(() => {
  const titles = {
    '/admin': 'Tableau de bord',
    '/admin/clients': 'Points de vente',
    '/admin/produits': 'Produits & Stock',
    '/admin/commandes': 'Commandes',
    '/admin/fournisseurs': 'Fournisseurs',
    '/admin/achats': 'Approvisionnements',
    '/admin/livraisons': 'Livraisons',
    '/admin/finances': 'Finances',
    '/admin/tresorerie': 'Trésorerie',
    '/admin/comptabilite': 'Comptabilité',
    '/admin/alertes': 'Alertes',
    '/admin/suggestions': 'Suggestions intelligentes',
  };
  return titles[route.path] || 'Administration';
});

const currentDate = new Date().toLocaleDateString('fr-FR', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });

function navigate(path) {
  router.push(path);
}

async function logout() {
  await auth.logout();
  router.push('/login');
}
</script>
