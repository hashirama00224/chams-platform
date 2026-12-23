<template>
  <div id="app-layout" class="shop-shell">
    <!-- En-tête boutique -->
    <header class="shop-header">
      <router-link
        to="/commandes/nouvelle"
        class="shop-brand"
        aria-label="Chams Entreprise Groups — Boutique"
      >
        <img class="shop-brand-logo" src="/icons/icon-192.png" alt="" width="38" height="38" />
        <span class="shop-brand-text">
          <strong>CHAMS</strong>
          <small>Entreprise Groups</small>
        </span>
      </router-link>

      <nav class="shop-nav" aria-label="Navigation principale">
        <router-link
          v-for="lien in liens"
          :key="lien.to"
          :to="lien.to"
          class="shop-nav-link"
          :class="{ 'is-active': estActif(lien) }"
          :aria-current="estActif(lien) ? 'page' : undefined"
        >
          <AppIcon :name="lien.icon" :size="16" />
          <span>{{ lien.label }}</span>
        </router-link>
      </nav>

      <div class="shop-header-right">
        <button
          v-if="!isInstalled"
          type="button"
          class="shop-icon-btn"
          title="Installer l’application"
          aria-label="Installer l’application"
          @click="requestInstall"
        >
          <AppIcon name="download" :size="18" />
        </button>

        <button
          type="button"
          class="shop-cart-btn"
          :class="{ 'has-items': totalArticles > 0 }"
          :aria-label="`Panier : ${totalArticles} article${totalArticles > 1 ? 's' : ''}`"
          @click="handleCartClick"
        >
          <AppIcon name="cart" :size="19" />
          <span class="shop-cart-label">Panier</span>
          <span v-if="totalArticles > 0" :key="totalArticles" class="shop-cart-badge">
            {{ totalArticles > 99 ? '99+' : totalArticles }}
          </span>
        </button>

        <router-link
          to="/profil"
          class="shop-avatar"
          :title="`${auth.user?.prenom || ''} ${auth.user?.nom || ''}`"
          :aria-label="`Mon profil — ${auth.user?.prenom || ''} ${auth.user?.nom || ''}`"
        >
          {{ initiales }}
        </router-link>

        <button
          type="button"
          class="shop-icon-btn shop-logout"
          title="Déconnexion"
          aria-label="Déconnexion"
          @click="logout"
        >
          <AppIcon name="log-out" :size="17" />
        </button>
      </div>
    </header>

    <!-- Contenu -->
    <main class="shop-content">
      <router-view />
    </main>

    <!-- Navigation mobile -->
    <nav class="shop-bottom-nav" aria-label="Navigation mobile">
      <router-link
        v-for="lien in liens"
        :key="lien.to"
        :to="lien.to"
        class="shop-tab"
        :class="{ 'is-active': estActif(lien) }"
        :aria-current="estActif(lien) ? 'page' : undefined"
      >
        <AppIcon :name="lien.icon" :size="20" />
        <span>{{ lien.court }}</span>
      </router-link>
    </nav>
  </div>
</template>

<script setup>
import { computed } from 'vue';
import { useRouter, useRoute } from 'vue-router';
import { useAuthStore } from '../stores/auth';
import AppIcon from '../components/common/AppIcon.vue';
import { usePwaInstall } from '../composables/usePwaInstall';
import { useClientCart } from '../composables/useClientCart';

const { isInstalled, requestInstall } = usePwaInstall();
const { totalArticles, openCart } = useClientCart();

const router = useRouter();
const route = useRoute();
const auth = useAuthStore();

const liens = [
  { to: '/commandes/nouvelle', label: 'Boutique', court: 'Boutique', icon: 'store' },
  { to: '/commandes', label: 'Mes commandes', court: 'Commandes', icon: 'receipt' },
  { to: '/dashboard', label: 'Mon activité', court: 'Activité', icon: 'dashboard' },
  { to: '/solde', label: 'Mon solde', court: 'Solde', icon: 'wallet' },
  { to: '/profil', label: 'Mon profil', court: 'Profil', icon: 'user' },
];

function estActif(lien) {
  if (lien.to === '/commandes') return route.path === '/commandes';
  return route.path === lien.to;
}

const initiales = computed(() => {
  const prenom = String(auth.user?.prenom || '').trim();
  const nom = String(auth.user?.nom || '').trim();
  const lettres = `${prenom.charAt(0)}${nom.charAt(0)}`.toUpperCase();
  return lettres || 'C';
});

function handleCartClick() {
  if (route.path === '/commandes/nouvelle') {
    openCart();
    return;
  }
  router.push({ path: '/commandes/nouvelle', query: { panier: '1' } });
}

async function logout() {
  await auth.logout();
  router.push('/login');
}
</script>

<style scoped>
.shop-shell {
  --shop-header-h: 64px;
  --shop-nav-h: 0px;
  flex-direction: column;
  position: relative;
}

/* ---------- En-tête ---------- */
.shop-header {
  flex: 0 0 auto;
  height: var(--shop-header-h);
  display: flex;
  align-items: center;
  gap: 18px;
  margin: 12px 16px 0;
  padding: 0 16px;
  border-radius: var(--r-xl);
  border: 1px solid var(--glass-border);
  background: linear-gradient(135deg, rgba(28, 38, 108, 0.82) 0%, rgba(14, 20, 66, 0.88) 100%);
  backdrop-filter: blur(var(--glass-blur));
  -webkit-backdrop-filter: blur(var(--glass-blur));
  box-shadow: var(--shadow-sm);
  z-index: var(--z-topbar);
}

.shop-brand {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-shrink: 0;
  padding: 4px;
  margin-left: -4px;
  border-radius: var(--r-md);
  text-decoration: none;
  color: var(--c-text);
  transition: background var(--t-fast);
}

.shop-brand:hover {
  background: rgba(255, 255, 255, 0.06);
}

.shop-brand-logo {
  width: 38px;
  height: 38px;
  border-radius: 12px;
  object-fit: cover;
  flex-shrink: 0;
  box-shadow: 0 6px 16px rgba(61, 90, 254, 0.45), var(--glass-gloss);
}

.shop-brand-text {
  display: flex;
  flex-direction: column;
  line-height: 1.05;
}

.shop-brand-text strong {
  font-size: 15px;
  letter-spacing: 1.6px;
  font-weight: 800;
  color: var(--c-heading);
}

.shop-brand-text small {
  margin-top: 2px;
  font-size: 9px;
  letter-spacing: 0.8px;
  text-transform: uppercase;
  color: var(--c-text-muted);
}

.shop-nav {
  display: flex;
  align-items: center;
  gap: 4px;
  margin: 0 auto;
  min-width: 0;
}

.shop-nav-link {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  height: 38px;
  padding: 0 13px;
  border-radius: var(--r-pill);
  border: 1px solid transparent;
  color: var(--c-text-muted);
  font-size: var(--fs-md);
  font-weight: 600;
  text-decoration: none;
  white-space: nowrap;
  transition: background var(--t-fast), color var(--t-fast), border-color var(--t-fast);
}

.shop-nav-link:hover {
  color: var(--c-text);
  background: rgba(255, 255, 255, 0.08);
}

.shop-nav-link.is-active {
  color: #fff;
  background: linear-gradient(135deg, var(--c-navy) 0%, var(--c-blue) 100%);
  border-color: rgba(255, 255, 255, 0.2);
  box-shadow: var(--shadow-glow), var(--glass-gloss);
}

.shop-header-right {
  margin-left: auto;
  display: flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
}

.shop-icon-btn {
  width: 38px;
  height: 38px;
  padding: 0;
  border-radius: var(--r-pill);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border: 1px solid var(--glass-border);
  background: rgba(255, 255, 255, 0.07);
  color: var(--c-text-muted);
  cursor: pointer;
  transition: background var(--t-fast), color var(--t-fast), border-color var(--t-fast);
}

.shop-icon-btn:hover {
  background: var(--glass-hover);
  border-color: var(--glass-border-strong);
  color: var(--c-text);
}

.shop-cart-btn {
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  height: 38px;
  padding: 0 14px;
  border-radius: var(--r-pill);
  border: 1px solid var(--glass-border);
  background: rgba(255, 255, 255, 0.07);
  color: var(--c-text);
  font-family: inherit;
  font-size: var(--fs-md);
  font-weight: 600;
  cursor: pointer;
  transition: background var(--t-fast), border-color var(--t-fast), color var(--t-fast);
}

.shop-cart-btn:hover {
  background: var(--glass-hover);
  border-color: var(--glass-border-strong);
}

.shop-cart-btn.has-items {
  background: rgba(61, 90, 254, 0.24);
  border-color: rgba(143, 166, 255, 0.5);
  color: #fff;
}

.shop-cart-btn:focus-visible,
.shop-icon-btn:focus-visible,
.shop-brand:focus-visible,
.shop-avatar:focus-visible {
  outline: none;
  box-shadow: var(--ring);
}

.shop-cart-badge {
  min-width: 20px;
  height: 20px;
  padding: 0 6px;
  border-radius: var(--r-pill);
  background: var(--c-orange);
  color: #2a1b00;
  font-size: 11px;
  font-weight: 800;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 2px 8px rgba(249, 168, 37, 0.4);
  animation: shop-pop 220ms ease;
}

@keyframes shop-pop {
  from {
    transform: scale(0.6);
  }
  to {
    transform: scale(1);
  }
}

.shop-avatar {
  width: 38px;
  height: 38px;
  border-radius: 50%;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  font-size: 12px;
  font-weight: 800;
  color: #fff;
  text-decoration: none;
  background: linear-gradient(135deg, var(--c-navy) 0%, var(--c-blue) 100%);
  border: 1px solid rgba(255, 255, 255, 0.25);
  box-shadow: var(--shadow-glow);
}

/* ---------- Contenu ---------- */
.shop-content {
  flex: 1 1 auto;
  min-height: 0;
  overflow-y: auto;
  overflow-x: hidden;
  padding: 20px 24px 28px;
  width: 100%;
}

.shop-bottom-nav {
  display: none;
}

/* ---------- Tablette / mobile ---------- */
@media (max-width: 1024px) {
  .shop-shell {
    --shop-header-h: 56px;
    --shop-nav-h: 62px;
  }

  .shop-header {
    margin: 8px 10px 0;
    padding: 0 10px;
    gap: 10px;
    border-radius: var(--r-lg);
  }

  .shop-nav {
    display: none;
  }

  .shop-brand-logo {
    width: 34px;
    height: 34px;
    border-radius: 10px;
  }

  .shop-brand-text strong {
    font-size: 14px;
  }

  .shop-brand-text small {
    font-size: 8px;
  }

  .shop-cart-label {
    display: none;
  }

  .shop-cart-btn {
    padding: 0 11px;
  }

  .shop-icon-btn,
  .shop-avatar {
    width: 36px;
    height: 36px;
  }

  .shop-content {
    padding: 16px 14px 20px;
  }

  .shop-bottom-nav {
    flex: 0 0 auto;
    display: flex;
    align-items: stretch;
    justify-content: space-around;
    gap: 2px;
    height: calc(var(--shop-nav-h) + env(safe-area-inset-bottom, 0px));
    padding: 4px 6px env(safe-area-inset-bottom, 0px);
    background: linear-gradient(180deg, rgba(22, 30, 92, 0.94) 0%, rgba(10, 15, 52, 0.98) 100%);
    border-top: 1px solid var(--glass-border);
    backdrop-filter: blur(var(--glass-blur));
    -webkit-backdrop-filter: blur(var(--glass-blur));
    box-shadow: 0 -10px 30px rgba(4, 8, 40, 0.35);
    z-index: var(--z-topbar);
  }

  .shop-tab {
    flex: 1 1 0;
    min-width: 0;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 3px;
    border-radius: var(--r-sm);
    color: var(--c-text-muted);
    text-decoration: none;
    font-size: 10px;
    font-weight: 600;
    letter-spacing: 0.1px;
    white-space: nowrap;
    transition: color var(--t-fast), background var(--t-fast);
  }

  .shop-tab span {
    max-width: 100%;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .shop-tab:hover {
    color: var(--c-text);
  }

  .shop-tab.is-active {
    color: var(--c-accent-2);
    background: rgba(91, 124, 255, 0.12);
  }
}

@media (max-width: 640px) {
  .shop-logout {
    display: none;
  }
}

@media (max-width: 360px) {
  .shop-brand-text small {
    display: none;
  }

  .shop-header-right {
    gap: 5px;
  }
}

@media (hover: none) and (pointer: coarse) {
  .shop-icon-btn,
  .shop-avatar {
    min-width: 40px;
    min-height: 40px;
  }

  .shop-cart-btn {
    min-height: 40px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .shop-cart-badge {
    animation: none;
  }
}
</style>
