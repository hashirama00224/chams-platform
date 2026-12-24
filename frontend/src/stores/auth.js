import { defineStore } from 'pinia';
import api from '../services/api';
import { resetClientCart } from '../composables/useClientCart';

/** Supprime le cache runtime du service worker (catalogue public) à la connexion/déconnexion. */
async function viderCacheApi() {
  if (typeof caches === 'undefined') return;
  try {
    await caches.delete('api-cache');
  } catch {
    // Cache inaccessible (navigation privée…) : sans conséquence.
  }
}

export const useAuthStore = defineStore('auth', {
  state: () => ({
    user: JSON.parse(localStorage.getItem('user') || 'null'),
    accessToken: localStorage.getItem('access_token'),
    refreshToken: localStorage.getItem('refresh_token'),
    loading: false,
    error: null,
  }),

  getters: {
    isAuthenticated: (state) => !!state.accessToken,
    isClient: (state) => state.user?.role === 'CLIENT',
    isAdmin: (state) => ['SUPER_ADMIN', 'ADMIN', 'DIRECTEUR'].includes(state.user?.role),
    isStaff: (state) => !!state.user && state.user.role !== 'CLIENT',
    // Page d'accueil adaptée au rôle (livreur/préparateur ne peuvent pas voir le tableau de bord)
    homePath: (state) => {
      const role = state.user?.role;
      if (['SUPER_ADMIN', 'ADMIN', 'DIRECTEUR'].includes(role)) return '/admin';
      if (role === 'LIVREUR' || role === 'PREPARATEUR') return '/admin/livraisons/tournees';
      if (role === 'COMMERCIAL') return '/admin/commandes';
      if (role === 'COMPTABLE') return '/admin/finances';
      if (role === 'GESTIONNAIRE_STOCK') return '/admin/produits';
      if (role === 'CAISSIER') return '/admin/clients';
      if (role === 'CLIENT') return '/commandes/nouvelle';
      return '/dashboard';
    },
  },

  actions: {
    async login(email, password) {
      this.loading = true;
      this.error = null;
      try {
        // Le tenant est résolu côté serveur (sous-domaine ou configuration).
        const { data } = await api.post('/auth/login', { email, password });
        this.accessToken = data.accessToken;
        this.refreshToken = data.refreshToken;
        this.user = data.user;
        localStorage.setItem('access_token', data.accessToken);
        localStorage.setItem('refresh_token', data.refreshToken);
        localStorage.setItem('user', JSON.stringify(data.user));
        await viderCacheApi();
        return data;
      } catch (err) {
        this.error = err.response?.data?.message || 'Erreur de connexion';
        throw err;
      } finally {
        this.loading = false;
      }
    },

    async register(data) {
      this.loading = true;
      this.error = null;
      try {
        const { data: result } = await api.post('/auth/register', data);
        return result;
      } catch (err) {
        this.error = err.response?.data?.message || 'Erreur d\'inscription';
        throw err;
      } finally {
        this.loading = false;
      }
    },

    async logout() {
      try {
        await api.post('/auth/logout', { refreshToken: this.refreshToken });
      } catch {
        // Ignorer les erreurs de logout
      }
      this.user = null;
      this.accessToken = null;
      this.refreshToken = null;
      localStorage.removeItem('access_token');
      localStorage.removeItem('refresh_token');
      localStorage.removeItem('user');
      resetClientCart();
      await viderCacheApi();
    },

    /** Met à jour les informations locales de l'utilisateur après une modification de profil. */
    setUser(partial) {
      this.user = { ...(this.user || {}), ...(partial || {}) };
      localStorage.setItem('user', JSON.stringify(this.user));
    },
  },
});
