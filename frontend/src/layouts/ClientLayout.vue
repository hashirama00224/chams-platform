<template>
  <div id="app-layout">
    <!-- Overlay mobile -->
    <div
      class="sidebar-overlay"
      :class="{ show: sidebarOpen }"
      aria-hidden="true"
      @click="closeSidebar"
    />

    <!-- SIDEBAR -->
    <aside id="sidebar" :class="{ 'sidebar-open': sidebarOpen }" aria-label="Navigation espace client">
      <button type="button" class="sidebar-close" aria-label="Fermer le menu" @click="closeSidebar">
        <AppIcon name="x" :size="18" />
      </button>
      <div class="sidebar-brand">
        <h1>CHAMS<br />ENTREPRISE GROUPS</h1>
        <p>Espace client</p>
        <div class="brand-accent" aria-hidden="true" />
      </div>

      <nav>
        <div class="nav-section">Mon espace</div>
        <button
          type="button"
          class="nav-item"
          :class="{ active: $route.path === '/dashboard' }"
          :aria-current="$route.path === '/dashboard' ? 'page' : undefined"
          @click="navigate('/dashboard')"
        >
          <span class="icon"><AppIcon name="dashboard" :size="17" /></span>
          <span class="nav-label">Tableau de bord</span>
        </button>
        <button
          type="button"
          class="nav-item"
          :class="{ active: $route.path === '/commandes' }"
          :aria-current="$route.path === '/commandes' ? 'page' : undefined"
          @click="navigate('/commandes')"
        >
          <span class="icon"><AppIcon name="cart" :size="17" /></span>
          <span class="nav-label">Mes commandes</span>
        </button>
        <button
          type="button"
          class="nav-item"
          :class="{ active: $route.path === '/commandes/nouvelle' }"
          :aria-current="$route.path === '/commandes/nouvelle' ? 'page' : undefined"
          @click="navigate('/commandes/nouvelle')"
        >
          <span class="icon"><AppIcon name="plus-circle" :size="17" /></span>
          <span class="nav-label">Nouvelle commande</span>
        </button>
        <button
          type="button"
          class="nav-item"
          :class="{ active: $route.path === '/solde' }"
          :aria-current="$route.path === '/solde' ? 'page' : undefined"
          @click="navigate('/solde')"
        >
          <span class="icon"><AppIcon name="credit-card" :size="17" /></span>
          <span class="nav-label">Mon solde</span>
        </button>
        <button
          type="button"
          class="nav-item"
          :class="{ active: $route.path === '/profil' }"
          :aria-current="$route.path === '/profil' ? 'page' : undefined"
          @click="navigate('/profil')"
        >
          <span class="icon"><AppIcon name="user" :size="17" /></span>
          <span class="nav-label">Mon profil</span>
        </button>
        <button v-if="!isInstalled" type="button" class="nav-item" @click="installApp">
          <span class="icon"><AppIcon name="download" :size="17" /></span>
          <span class="nav-label">Installer l’application</span>
        </button>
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
        <h2>{{ pageTitle }}</h2>
        <div class="topbar-right">
          <span class="topbar-date">{{ currentDate }}</span>
          <button
            class="topbar-icon-btn"
            type="button"
            :aria-label="isDark ? 'Activer le thème clair' : 'Activer le thème sombre'"
            :title="isDark ? 'Thème clair' : 'Thème sombre'"
            @click="toggleTheme"
          >
            <AppIcon :name="isDark ? 'sun' : 'moon'" :size="18" />
          </button>
          <div class="topbar-user">
            <AppIcon name="user" :size="16" />
            <span>
              {{ auth.user?.prenom }} {{ auth.user?.nom }}
              <span class="topbar-user-role">Espace client</span>
            </span>
          </div>
          <button class="btn btn-ghost btn-sm topbar-logout" type="button" title="Déconnexion" aria-label="Déconnexion" @click="logout">
            <AppIcon name="log-out" :size="15" />
            <span class="topbar-logout-label">Déconnexion</span>
          </button>
        </div>
      </header>
      <main id="content">
        <router-view />
      </main>
    </div>
  </div>
</template>

<script setup>
import { computed, ref, watch } from 'vue';
import { useRouter, useRoute } from 'vue-router';
import { useAuthStore } from '../stores/auth';
import AppIcon from '../components/common/AppIcon.vue';
import { usePwaInstall } from '../composables/usePwaInstall';

const { isInstalled, requestInstall } = usePwaInstall();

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

const currentDate = new Date().toLocaleDateString('fr-FR', {
  weekday: 'long',
  year: 'numeric',
  month: 'long',
  day: 'numeric',
});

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

const sidebarOpen = ref(false);

function toggleSidebar() {
  sidebarOpen.value = !sidebarOpen.value;
}

function closeSidebar() {
  sidebarOpen.value = false;
}

watch(
  () => route.path,
  () => closeSidebar(),
);

async function navigate(path) {
  router.push(path);
  closeSidebar();
}

function installApp() {
  closeSidebar();
  requestInstall();
}

async function logout() {
  await auth.logout();
  router.push('/login');
}
</script>
