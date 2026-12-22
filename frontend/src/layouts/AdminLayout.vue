<template>
  <div id="app-layout">
    <!-- Overlay mobile -->
    <div
      class="sidebar-overlay"
      :class="{ show: sidebarOpen }"
      aria-hidden="true"
      @click="closeSidebar"
    />

    <!-- SIDEBAR : repliable (desktop) + tiroir (mobile) + infobulles au survol -->
    <aside
      id="sidebar"
      :class="{ 'sidebar-open': sidebarOpen, 'sidebar-collapsed': sidebarCollapsed }"
      aria-label="Navigation principale"
    >
      <button type="button" class="sidebar-close" aria-label="Fermer le menu" @click="closeSidebar">
        <AppIcon name="x" :size="18" />
      </button>
      <div class="sidebar-brand">
        <h1>CHAMS<br />ENTREPRISE GROUPS</h1>
        <p>Société de distribution</p>
        <div class="brand-accent" aria-hidden="true" />
      </div>

      <nav>
        <div v-for="section in sectionsVisibles" :key="section.titre" class="nav-group">
          <button
            type="button"
            class="nav-section nav-section-toggle"
            :aria-expanded="isSectionOpen(section.titre)"
            @click="toggleSection(section.titre)"
          >
            <span class="nav-section-label">{{ section.titre }}</span>
            <AppIcon :name="isSectionOpen(section.titre) ? 'chevron-down' : 'chevron-right'" :size="13" class="nav-section-caret" />
          </button>
          <div v-show="isSectionOpen(section.titre)" class="nav-group-items">
            <button
              v-for="item in section.items"
              :key="item.path"
              type="button"
              class="nav-item"
              :class="{ active: $route.path === item.path }"
              :aria-current="$route.path === item.path ? 'page' : undefined"
              :data-tip="item.label"
              @click="navigate(item.path)"
            >
              <span class="icon"><AppIcon :name="item.icon" :size="17" /></span>
              <span class="nav-label">{{ item.label }}</span>
            </button>
          </div>
        </div>
      </nav>

      <div class="sidebar-footer">v2.0 • Abidjan 2025</div>
    </aside>

    <!-- MAIN -->
    <div id="main">
      <header id="topbar">
        <button
          class="btn btn-ghost btn-sm"
          id="menu-toggle"
          type="button"
          aria-label="Ouvrir le menu"
          @click="toggleSidebar"
        >
          <AppIcon name="menu" :size="18" />
        </button>
        <button
          class="tb-icon"
          id="sidebar-toggle"
          type="button"
          :aria-label="sidebarCollapsed ? 'Déplier la sidebar' : 'Replier la sidebar'"
          :title="sidebarCollapsed ? 'Déplier la sidebar' : 'Replier la sidebar'"
          @click="toggleCollapse"
        >
          <AppIcon :name="sidebarCollapsed ? 'chevron-right' : 'chevron-left'" :size="18" />
        </button>
        <h2>{{ pageTitle }}</h2>
        <form class="topbar-search" role="search" @submit.prevent="submitSearch">
          <AppIcon name="search" :size="16" />
          <input
            v-model="searchQuery"
            type="search"
            placeholder="Rechercher un client, un produit, une commande..."
            aria-label="Recherche globale"
          />
        </form>
        <div class="topbar-right">
          <span class="topbar-date">{{ currentDate }}</span>

          <!-- Notifications : menu déroulant -->
          <div class="topbar-menu" ref="notifRef">
            <button
              class="topbar-icon-btn"
              type="button"
              :aria-expanded="notifOpen"
              aria-haspopup="dialog"
              :aria-label="`Notifications${unreadCount ? ' (' + unreadCount + ' non lues)' : ''}`"
              :title="`Notifications${unreadCount ? ' — ' + unreadCount + ' non lues' : ''}`"
              @click="toggleNotif"
            >
              <AppIcon name="bell" :size="18" />
              <span v-if="unreadCount" class="topbar-dot" aria-hidden="true"></span>
            </button>

            <div v-if="notifOpen" class="topbar-panel" role="dialog" aria-label="Notifications">
              <div class="topbar-panel-head">
                <strong>Notifications</strong>
                <button class="btn btn-ghost btn-sm" type="button" @click="loadNotifications">
                  <AppIcon name="refresh" :size="13" /> Rafraîchir
                </button>
              </div>
              <div v-if="loadingNotifs" class="topbar-empty">Chargement…</div>
              <div v-else-if="!notifications.length" class="topbar-empty">Aucune notification</div>
              <ul v-else class="topbar-list">
                <li v-for="n in notifications" :key="n.id">
                  <button class="topbar-notif" type="button" :class="{ unread: !n.lue }" @click="marquerLue(n.id)">
                    <span class="n-icon" :style="nIconStyle(n.type)"><AppIcon :name="nIcon(n.type)" :size="16" /></span>
                    <span class="n-body">
                      <span class="n-title">{{ n.titre }}</span>
                      <span class="n-msg">{{ n.message }}</span>
                      <span class="n-time">{{ formatDateTime(n.createdAt) }}</span>
                    </span>
                    <AppIcon v-if="!n.lue" name="dot" :size="8" />
                  </button>
                </li>
              </ul>
            </div>
          </div>

          <!-- Thème -->
          <button
            class="topbar-icon-btn"
            type="button"
            :aria-label="isDark ? 'Activer le thème clair' : 'Activer le thème sombre'"
            :title="isDark ? 'Thème clair' : 'Thème sombre'"
            @click="toggleTheme"
          >
            <AppIcon :name="isDark ? 'sun' : 'moon'" :size="18" />
          </button>

          <!-- Profil : menu déroulant -->
          <div class="topbar-menu" ref="profileRef">
            <button
              class="topbar-icon-btn"
              type="button"
              :aria-expanded="profileOpen"
              aria-haspopup="dialog"
              aria-label="Profil et compte"
              @click="toggleProfile"
            >
              <span class="tb-avatar">{{ userInitiale }}</span>
            </button>
            <div v-if="profileOpen" class="topbar-panel profile-panel" role="dialog" aria-label="Profil">
              <div class="profile-head">
                <div class="tb-avatar lg">{{ userInitiale }}</div>
                <div>
                  <div class="profile-name">{{ userName }}</div>
                  <div class="small muted">{{ auth.user?.email }}</div>
                  <span class="badge badge-bleu">{{ auth.user?.role }}</span>
                </div>
              </div>
              <div class="profile-actions">
                <button class="btn btn-ghost btn-sm" type="button" @click="goProfile">
                  <AppIcon name="user" :size="14" /> Mon profil
                </button>
                <button v-if="!isInstalled" class="btn btn-ghost btn-sm" type="button" @click="installAppFromMenu">
                  <AppIcon name="download" :size="14" /> Installer l’application
                </button>
                <button class="btn btn-ghost btn-sm" type="button" @click="goSettings">
                  <AppIcon name="settings" :size="14" /> Paramètres
                </button>
                <button class="btn btn-danger btn-sm" type="button" @click="logout">
                  <AppIcon name="log-out" :size="14" /> Déconnexion
                </button>
              </div>
            </div>
          </div>

          <button
            class="btn btn-ghost btn-sm topbar-logout"
            type="button"
            title="Déconnexion"
            aria-label="Déconnexion"
            @click="logout"
          >
            <AppIcon name="log-out" :size="15" />
            <span class="topbar-logout-label">Déconnexion</span>
          </button>
        </div>
      </header>

      <main id="content">
        <!-- Fil d'Ariane -->
        <nav class="crumbs" aria-label="Fil d'Ariane">
          <router-link to="/admin">Administration</router-link>
          <span class="sep" aria-hidden="true">/</span>
          <span class="crumb-current" aria-current="page">{{ pageTitle }}</span>
        </nav>

        <router-view />
      </main>
    </div>
  </div>
</template>

<script setup>
import { computed, ref, watch, onMounted, onBeforeUnmount } from 'vue';
import { useRouter, useRoute } from 'vue-router';
import { useAuthStore } from '../stores/auth';
import api from '../services/api';
import AppIcon from '../components/common/AppIcon.vue';
import { usePwaInstall } from '../composables/usePwaInstall';

const { isInstalled, requestInstall } = usePwaInstall();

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
      { path: '/admin', icon: 'dashboard', label: 'Tableau de bord', roles: ADMIN },
      { path: '/admin/clients', icon: 'store', label: 'Points de vente', roles: [...ADMIN, 'COMMERCIAL', 'COMPTABLE', 'CAISSIER'] },
      { path: '/admin/produits', icon: 'package', label: 'Produits & Stock', roles: [...ADMIN, 'COMMERCIAL', 'COMPTABLE', 'GESTIONNAIRE_STOCK', 'CAISSIER'] },
      { path: '/admin/commandes', icon: 'cart', label: 'Commandes', roles: [...ADMIN, 'COMMERCIAL', 'COMPTABLE', 'PREPARATEUR', 'LIVREUR'] },
    ],
  },
  {
    titre: 'Logistique',
    items: [
      { path: '/admin/fournisseurs', icon: 'factory', label: 'Fournisseurs', roles: [...ADMIN, 'COMPTABLE', 'GESTIONNAIRE_STOCK'] },
      { path: '/admin/achats', icon: 'clipboard', label: 'Approvisionnements', roles: [...ADMIN, 'COMPTABLE', 'GESTIONNAIRE_STOCK'] },
      { path: '/admin/commandes-fournisseur', icon: 'truck', label: 'Commandes fournisseur', roles: [...ADMIN, 'COMPTABLE', 'GESTIONNAIRE_STOCK'] },
      { path: '/admin/livraisons', icon: 'truck', label: 'Livraisons', roles: [...ADMIN, 'COMMERCIAL', 'PREPARATEUR', 'LIVREUR'] },
      { path: '/admin/tournees', icon: 'map', label: 'Mes tournées', roles: [...ADMIN, 'PREPARATEUR', 'LIVREUR'] },
    ],
  },
  {
    titre: 'Documents',
    items: [
      { path: '/admin/rapport', icon: 'file-text', label: 'Rapport mensuel', roles: [...ADMIN, 'COMMERCIAL', 'COMPTABLE'] },
      { path: '/admin/bons-livraison', icon: 'receipt', label: 'Bons de livraison', roles: [...ADMIN, 'COMMERCIAL', 'COMPTABLE', 'PREPARATEUR', 'LIVREUR'] },
      { path: '/admin/proformas', icon: 'file-stack', label: 'Factures proforma', roles: [...ADMIN, 'COMMERCIAL'] },
      { path: '/admin/proposition', icon: 'file-text', label: 'Proposition commerciale', roles: [...ADMIN, 'COMMERCIAL'] },
      { path: '/admin/whatsapp', icon: 'message', label: 'WhatsApp clients', roles: [...ADMIN, 'COMMERCIAL', 'COMPTABLE'] },
    ],
  },
  {
    titre: 'Finance',
    items: [
      { path: '/admin/finances', icon: 'wallet', label: 'Finances', roles: [...ADMIN, 'COMPTABLE'] },
      { path: '/admin/tresorerie', icon: 'bank', label: 'Trésorerie', roles: [...ADMIN, 'COMPTABLE', 'CAISSIER'] },
      { path: '/admin/comptabilite', icon: 'book', label: 'Comptabilité', roles: [...ADMIN, 'COMPTABLE'] },
      { path: '/admin/ecritures', icon: 'pencil', label: 'Écritures', roles: [...ADMIN, 'COMPTABLE'] },
      { path: '/admin/grand-livre', icon: 'book', label: 'Grand livre', roles: [...ADMIN, 'COMPTABLE'] },
      { path: '/admin/bilan', icon: 'chart-bar', label: 'Bilan', roles: [...ADMIN, 'COMPTABLE'] },
    ],
  },
  {
    titre: 'Outils',
    items: [
      { path: '/admin/alertes', icon: 'bell', label: 'Alertes', roles: [...ADMIN, 'GESTIONNAIRE_STOCK'] },
      { path: '/admin/notifications', icon: 'inbox', label: 'Notifications', roles: [...ADMIN, 'COMMERCIAL'] },
      { path: '/admin/suggestions', icon: 'sparkles', label: 'Suggestions', roles: ADMIN },
      { path: '/admin/recherche', icon: 'search', label: 'Recherche', roles: ADMIN },
      { path: '/admin/exports', icon: 'upload', label: 'Exports', roles: [...ADMIN, 'COMMERCIAL', 'COMPTABLE', 'GESTIONNAIRE_STOCK'] },
    ],
  },
  {
    titre: 'Pilotage',
    items: [
      { path: '/admin/score-clients', icon: 'star', label: 'Score Clients', roles: [...ADMIN, 'COMMERCIAL'] },
      { path: '/admin/prevision-stock', icon: 'sparkles', label: 'Prévision Stock', roles: ADMIN },
      { path: '/admin/objectif', icon: 'target', label: 'Objectif CA', roles: ADMIN },
      { path: '/admin/relances', icon: 'phone', label: 'Relances', roles: [...ADMIN, 'COMMERCIAL'] },
    ],
  },
  {
    titre: 'Système',
    items: [
      { path: '/admin/utilisateurs', icon: 'users', label: 'Utilisateurs', roles: ADMIN },
      { path: '/admin/parametres', icon: 'settings', label: 'Paramètres', roles: [...ADMIN, 'COMMERCIAL', 'COMPTABLE', 'GESTIONNAIRE_STOCK', 'CAISSIER', 'PREPARATEUR', 'LIVREUR'] },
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

const openSections = ref(JSON.parse(localStorage.getItem('chams-nav-open') || '{}'));

function isSectionOpen(titre) {
  if (openSections.value[titre] !== undefined) return !!openSections.value[titre];
  // Par d?faut : ouverte si elle contient la route active, sinon ouverte
  const section = sectionsVisibles.value.find((s) => s.titre === titre);
  return section ? section.items.some((i) => i.path === route.path) || true : true;
}

function toggleSection(titre) {
  const current = isSectionOpen(titre);
  openSections.value = { ...openSections.value, [titre]: !current };
  localStorage.setItem('chams-nav-open', JSON.stringify(openSections.value));
}

watch(
  () => route.path,
  (path) => {
    const active = sectionsVisibles.value.find((s) => s.items.some((i) => i.path === path));
    if (active && openSections.value[active.titre] === false) {
      openSections.value = { ...openSections.value, [active.titre]: true };
      localStorage.setItem('chams-nav-open', JSON.stringify(openSections.value));
    }
  },
  { immediate: true },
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

const currentDate = new Date().toLocaleDateString('fr-FR', {
  weekday: 'long',
  year: 'numeric',
  month: 'long',
  day: 'numeric',
});

// Recherche globale depuis la topbar
const searchQuery = ref('');

function submitSearch() {
  const q = searchQuery.value.trim();
  if (!q) return;
  router.push({ path: '/admin/recherche', query: { q } });
}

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

// Sidebar : état réel (étendu / replié / tiroir mobile)
const sidebarOpen = ref(false);
const sidebarCollapsed = ref(localStorage.getItem('chams-sidebar-collapsed') === 'true');

function toggleSidebar() {
  sidebarOpen.value = !sidebarOpen.value;
}

function toggleCollapse() {
  sidebarCollapsed.value = !sidebarCollapsed.value;
  localStorage.setItem('chams-sidebar-collapsed', String(!sidebarCollapsed.value));
}

function closeSidebar() {
  sidebarOpen.value = false;
}

watch(
  () => route.path,
  () => closeSidebar(),
);

watch(sidebarCollapsed, (v) => localStorage.setItem('chams-sidebar-collapsed', String(v)));

async function navigate(path) {
  router.push(path);
  closeSidebar();
}

async function logout() {
  await auth.logout();
  router.push('/login');
}

function goProfile() {
  profileOpen.value = false;
  router.push('/admin/parametres');
}

function goSettings() {
  profileOpen.value = false;
  router.push('/admin/utilisateurs');
}

function installAppFromMenu() {
  profileOpen.value = false;
  requestInstall();
}

// ---------- Notifications ----------
const notifications = ref([]);
const notifOpen = ref(false);
const loadingNotifs = ref(true);
const notifRef = ref(null);

const unreadCount = computed(() => notifications.value.filter((n) => !n.lue).length);

function toggleNotif() {
  notifOpen.value = !notifOpen.value;
}

function nIcon(type) {
  const t = (type || '').toLowerCase();
  if (t.includes('rupture') || t.includes('stock') || t.includes('alert') || t.includes('avert')) return 'alert-triangle';
  if (t.includes('commande') || t.includes('livraison') || t.includes('prepar')) return 'truck';
  if (t.includes('compta') || t.includes('financ') || t.includes('ca')) return 'wallet';
  return 'bell';
}

function nIconStyle(type) {
  const t = (type || '').toLowerCase();
  const map = {
    rupture: 'background:rgba(220,69,69,.1);color:var(--c-danger)',
    stock: 'background:var(--c-blue-light);color:var(--c-blue)',
    commande: 'background:var(--c-blue-light);color:var(--c-blue)',
    livraison: 'background:rgba(22,163,106,.12);color:var(--c-success)',
    compta: 'background:var(--c-surface-3);color:var(--c-text)',
    default: 'background:var(--c-surface-3);color:var(--c-text)',
  };
  return map[t.split(' ')[0]] || map.default;
}

function formatDateTime(d) {
  if (!d) return '';
  const date = new Date(d);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
}

async function loadNotifications() {
  loadingNotifs.value = true;
  try {
    const { data } = await api.get('/notifications?limit=50');
    notifications.value = data.data || [];
  } catch {
    notifications.value = [];
  } finally {
    loadingNotifs.value = false;
  }
}

async function marquerLue(id) {
  try {
    await api.patch(`/notifications/${id}/lue`, {});
  } catch {
    /* état local en attente du serveur */
  }
  await loadNotifications();
}

// ---------- Profil ----------
const profileOpen = ref(false);
const profileRef = ref(null);

function toggleProfile() {
  profileOpen.value = !profileOpen.value;
}

const userInitiale = computed(() => (auth.user?.email || 'A').charAt(0).toUpperCase());
const userName = computed(() => {
  const u = auth.user || {};
  if (u.nom || u.prenom) return `${u.prenom || ''} ${u.nom || ''}`.trim();
  return u.email || 'Utilisateur';
});

// ---------- Fermeture des menus (clic extérieur / Échap) ----------
function onDocClick(e) {
  const target = e.target;
  if (notifRef.value && !notifRef.value.contains(target)) notifOpen.value = false;
  if (profileRef.value && !profileRef.value.contains(target)) profileOpen.value = false;
}

function onKeydown(e) {
  if (e.key === 'Escape') {
    notifOpen.value = false;
    profileOpen.value = false;
    sidebarOpen.value = false;
  }
}

onMounted(async () => {
  document.addEventListener('click', onDocClick);
  document.addEventListener('keydown', onKeydown);
  await loadNotifications();
});

onBeforeUnmount(() => {
  document.removeEventListener('click', onDocClick);
  document.removeEventListener('keydown', onKeydown);
});
</script>

<style scoped>
/* Le layout vit dans src/style.css (non scopé) : seuls les ajustements
   spécifiques au layout sont scopés ici. */

.nav-section-toggle {
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  background: transparent;
  border: 0;
  cursor: pointer;
  padding-right: 12px;
  color: inherit;
  font: inherit;
  text-align: left;
}
.nav-section-label { pointer-events: none; }
.nav-section-caret { opacity: 0.75; flex-shrink: 0; }
.nav-group-items { display: block; }
</style>
