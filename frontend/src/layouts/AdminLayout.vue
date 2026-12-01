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
      <div class="nav-section">Documents</div>
      <div class="nav-item" :class="{ active: $route.path === '/admin/rapport' }" @click="navigate('/admin/rapport')">
        <span class="icon">📄</span> Rapport mensuel
      </div>
      <div class="nav-item" :class="{ active: $route.path === '/admin/bons-livraison' }" @click="navigate('/admin/bons-livraison')">
        <span class="icon">🧾</span> Bons de livraison
      </div>
      <div class="nav-item" :class="{ active: $route.path === '/admin/proformas' }" @click="navigate('/admin/proformas')">
        <span class="icon">📝</span> Factures proforma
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
      <div class="nav-item" :class="{ active: $route.path === '/admin/ecritures' }" @click="navigate('/admin/ecritures')">
        <span class="icon">📝</span> Écritures
      </div>
      <div class="nav-item" :class="{ active: $route.path === '/admin/grand-livre' }" @click="navigate('/admin/grand-livre')">
        <span class="icon">📖</span> Grand livre
      </div>
      <div class="nav-item" :class="{ active: $route.path === '/admin/bilan' }" @click="navigate('/admin/bilan')">
        <span class="icon">📊</span> Bilan
      </div>
      <div class="nav-section">Outils</div>
      <div class="nav-item" :class="{ active: $route.path === '/admin/alertes' }" @click="navigate('/admin/alertes')">
        <span class="icon">🔔</span> Alertes
      </div>
      <div class="nav-item" :class="{ active: $route.path === '/admin/notifications' }" @click="navigate('/admin/notifications')">
        <span class="icon">📬</span> Notifications
      </div>
      <div class="nav-item" :class="{ active: $route.path === '/admin/suggestions' }" @click="navigate('/admin/suggestions')">
        <span class="icon">🧠</span> Suggestions
      </div>
      <div class="nav-item" :class="{ active: $route.path === '/admin/recherche' }" @click="navigate('/admin/recherche')">
        <span class="icon">🔍</span> Recherche
      </div>
      <div class="nav-section">Pilotage</div>
      <div class="nav-item" :class="{ active: $route.path === '/admin/score-clients' }" @click="navigate('/admin/score-clients')">
        <span class="icon">⭐</span> Score Clients
      </div>
      <div class="nav-item" :class="{ active: $route.path === '/admin/prevision-stock' }" @click="navigate('/admin/prevision-stock')">
        <span class="icon">🔮</span> Prévision Stock
      </div>
      <div class="nav-item" :class="{ active: $route.path === '/admin/objectif' }" @click="navigate('/admin/objectif')">
        <span class="icon">🎯</span> Objectif CA
      </div>
      <div class="nav-item" :class="{ active: $route.path === '/admin/relances' }" @click="navigate('/admin/relances')">
        <span class="icon">📞</span> Relances
      </div>
      <div class="nav-section">Système</div>
      <div class="nav-item" :class="{ active: $route.path === '/admin/utilisateurs' }" @click="navigate('/admin/utilisateurs')">
        <span class="icon">👥</span> Utilisateurs
      </div>
      <div class="nav-item" :class="{ active: $route.path === '/admin/parametres' }" @click="navigate('/admin/parametres')">
        <span class="icon">⚙️</span> Paramètres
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
    '/admin/ecritures': 'Écritures comptables',
    '/admin/grand-livre': 'Grand livre',
    '/admin/bilan': 'Bilan comptable',
    '/admin/alertes': 'Alertes',
    '/admin/suggestions': 'Suggestions intelligentes',
    '/admin/recherche': 'Recherche universelle',
    '/admin/score-clients': 'Score & Classement Clients',
    '/admin/prevision-stock': 'Prévision de Stock',
    '/admin/objectif': 'Objectif CA mensuel',
    '/admin/relances': 'Relances clients',
    '/admin/rapport': 'Rapport mensuel',
    '/admin/bons-livraison': 'Bons de livraison',
    '/admin/proformas': 'Factures proforma',
    '/admin/utilisateurs': 'Gestion des utilisateurs',
    '/admin/parametres': 'Paramètres de l’entreprise',
  };
  return titles[route.path] || 'Administration';
});

const currentDate = new Date().toLocaleDateString('fr-FR', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });

// Thème sombre/clair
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
  // Fermer le sidebar mobile après navigation
  const sidebar = document.getElementById('sidebar');
  if (sidebar) sidebar.classList.remove('sidebar-open');
}

async function logout() {
  await auth.logout();
  router.push('/login');
}
</script>
