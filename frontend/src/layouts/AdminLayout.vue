<template>
  <div id="app-layout" style="display:flex; height:100vh; overflow:hidden;">
    <!-- SIDEBAR -->
    <div id="sidebar">
      <div class="sidebar-brand">
        <h1>CHAMS<br>ENTREPRISE GROUPS</h1>
        <p>Société de distribution</p>
        <div style="margin-top:8px; height:3px; width:60px; background:linear-gradient(90deg, #F9A825, #FF8F00, #E65100); border-radius:2px;"></div>
      </div>

      <template v-for="section in sectionsVisibles" :key="section.titre">
        <div class="nav-section">{{ section.titre }}</div>
        <div
          v-for="item in section.items"
          :key="item.path"
          class="nav-item"
          :class="{ active: $route.path === item.path }"
          @click="navigate(item.path)"
        >
          <span class="icon">{{ item.icon }}</span> {{ item.label }}
        </div>
      </template>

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

const ADMIN = ['SUPER_ADMIN', 'ADMIN', 'DIRECTEUR'];

// Chaque entrée est filtrée selon le rôle : un livreur ne voit que ses tournées,
// un commercial ne voit pas la comptabilité, etc.
const sections = [
  {
    titre: 'Principal',
    items: [
      { path: '/admin', icon: '📊', label: 'Tableau de bord', roles: ADMIN },
      { path: '/admin/clients', icon: '🏪', label: 'Points de vente', roles: [...ADMIN, 'COMMERCIAL', 'COMPTABLE', 'CAISSIER'] },
      { path: '/admin/produits', icon: '📦', label: 'Produits & Stock', roles: [...ADMIN, 'COMMERCIAL', 'COMPTABLE', 'GESTIONNAIRE_STOCK', 'CAISSIER'] },
      { path: '/admin/commandes', icon: '🛒', label: 'Commandes', roles: [...ADMIN, 'COMMERCIAL', 'COMPTABLE', 'PREPARATEUR', 'LIVREUR'] },
    ],
  },
  {
    titre: 'Logistique',
    items: [
      { path: '/admin/fournisseurs', icon: '🛍️', label: 'Fournisseurs', roles: [...ADMIN, 'COMPTABLE', 'GESTIONNAIRE_STOCK'] },
      { path: '/admin/achats', icon: '📋', label: 'Approvisionnements', roles: [...ADMIN, 'COMPTABLE', 'GESTIONNAIRE_STOCK'] },
      { path: '/admin/commandes-fournisseur', icon: '🚛', label: 'Commandes fournisseur', roles: [...ADMIN, 'GESTIONNAIRE_STOCK'] },
      { path: '/admin/livraisons', icon: '🚚', label: 'Livraisons', roles: [...ADMIN, 'COMMERCIAL', 'PREPARATEUR', 'LIVREUR'] },
      { path: '/admin/tournees', icon: '🗺️', label: 'Mes tournées', roles: [...ADMIN, 'PREPARATEUR', 'LIVREUR'] },
    ],
  },
  {
    titre: 'Documents',
    items: [
      { path: '/admin/rapport', icon: '📄', label: 'Rapport mensuel', roles: [...ADMIN, 'COMMERCIAL', 'COMPTABLE'] },
      { path: '/admin/bons-livraison', icon: '🧾', label: 'Bons de livraison', roles: [...ADMIN, 'COMMERCIAL', 'COMPTABLE', 'PREPARATEUR', 'LIVREUR'] },
      { path: '/admin/proformas', icon: '📝', label: 'Factures proforma', roles: [...ADMIN, 'COMMERCIAL'] },
      { path: '/admin/proposition', icon: '📑', label: 'Proposition commerciale', roles: [...ADMIN, 'COMMERCIAL'] },
      { path: '/admin/whatsapp', icon: '💬', label: 'WhatsApp clients', roles: [...ADMIN, 'COMMERCIAL', 'COMPTABLE'] },
    ],
  },
  {
    titre: 'Finance',
    items: [
      { path: '/admin/finances', icon: '💰', label: 'Finances', roles: [...ADMIN, 'COMPTABLE'] },
      { path: '/admin/tresorerie', icon: '🏦', label: 'Trésorerie', roles: [...ADMIN, 'COMPTABLE', 'CAISSIER'] },
      { path: '/admin/comptabilite', icon: '📒', label: 'Comptabilité', roles: [...ADMIN, 'COMPTABLE'] },
      { path: '/admin/ecritures', icon: '📝', label: 'Écritures', roles: [...ADMIN, 'COMPTABLE'] },
      { path: '/admin/grand-livre', icon: '📖', label: 'Grand livre', roles: [...ADMIN, 'COMPTABLE'] },
      { path: '/admin/bilan', icon: '📊', label: 'Bilan', roles: [...ADMIN, 'COMPTABLE'] },
    ],
  },
  {
    titre: 'Outils',
    items: [
      { path: '/admin/alertes', icon: '🔔', label: 'Alertes', roles: [...ADMIN, 'GESTIONNAIRE_STOCK'] },
      { path: '/admin/notifications', icon: '📬', label: 'Notifications', roles: [...ADMIN, 'COMMERCIAL'] },
      { path: '/admin/suggestions', icon: '🧠', label: 'Suggestions', roles: ADMIN },
      { path: '/admin/recherche', icon: '🔍', label: 'Recherche', roles: ADMIN },
      { path: '/admin/exports', icon: '📤', label: 'Exports', roles: [...ADMIN, 'COMMERCIAL', 'COMPTABLE', 'GESTIONNAIRE_STOCK'] },
    ],
  },
  {
    titre: 'Pilotage',
    items: [
      { path: '/admin/score-clients', icon: '⭐', label: 'Score Clients', roles: [...ADMIN, 'COMMERCIAL'] },
      { path: '/admin/prevision-stock', icon: '🔮', label: 'Prévision Stock', roles: ADMIN },
      { path: '/admin/objectif', icon: '🎯', label: 'Objectif CA', roles: ADMIN },
      { path: '/admin/relances', icon: '📞', label: 'Relances', roles: [...ADMIN, 'COMMERCIAL'] },
    ],
  },
  {
    titre: 'Système',
    items: [
      { path: '/admin/utilisateurs', icon: '👥', label: 'Utilisateurs', roles: ADMIN },
      { path: '/admin/parametres', icon: '⚙️', label: 'Paramètres', roles: [...ADMIN, 'COMMERCIAL', 'COMPTABLE', 'GESTIONNAIRE_STOCK', 'CAISSIER', 'PREPARATEUR', 'LIVREUR'] },
    ],
  },
];

const sectionsVisibles = computed(() =>
  sections
    .map((section) => ({
      ...section,
      items: section.items.filter((item) => item.roles.includes(auth.user?.role)),
    }))
    .filter((section) => section.items.length),
);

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
    '/admin/proposition': 'Proposition commerciale',
    '/admin/whatsapp': 'WhatsApp clients',
    '/admin/commandes-fournisseur': 'Commandes fournisseur',
    '/admin/tournees': 'Feuilles de tournée',
    '/admin/exports': 'Exports de données',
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
