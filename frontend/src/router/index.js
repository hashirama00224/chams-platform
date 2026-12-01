import { createRouter, createWebHistory } from 'vue-router';
import { useAuthStore } from '../stores/auth';

const routes = [
  {
    path: '/login',
    name: 'login',
    component: () => import('../views/auth/LoginView.vue'),
    meta: { guest: true },
  },
  {
    path: '/register',
    name: 'register',
    component: () => import('../views/auth/RegisterView.vue'),
    meta: { guest: true },
  },
  // Client routes (avec sidebar)
  {
    path: '/',
    component: () => import('../layouts/ClientLayout.vue'),
    meta: { requiresAuth: true },
    children: [
      { path: '', redirect: 'dashboard' },
      { path: 'dashboard', name: 'dashboard', component: () => import('../views/client/DashboardView.vue') },
      { path: 'commandes', name: 'commandes', component: () => import('../views/client/CommandesView.vue') },
      { path: 'commandes/nouvelle', name: 'nouvelle-commande', component: () => import('../views/client/NouvelleCommandeView.vue') },
      { path: 'solde', name: 'solde', component: () => import('../views/client/SoldeView.vue') },
      { path: 'profil', name: 'profil', component: () => import('../views/client/ProfilView.vue') },
    ],
  },
  // Admin routes
  {
    path: '/admin',
    component: () => import('../layouts/AdminLayout.vue'),
    meta: { requiresAuth: true, requiresAdmin: true },
    children: [
      { path: '', name: 'admin-dashboard', component: () => import('../views/admin/DashboardView.vue') },
      { path: 'clients', name: 'admin-clients', component: () => import('../views/admin/ClientsView.vue') },
      { path: 'produits', name: 'admin-produits', component: () => import('../views/admin/ProduitsView.vue') },
      { path: 'commandes', name: 'admin-commandes', component: () => import('../views/admin/CommandesView.vue') },
      { path: 'fournisseurs', name: 'admin-fournisseurs', component: () => import('../views/admin/FournisseursView.vue') },
      { path: 'achats', name: 'admin-achats', component: () => import('../views/admin/AchatsView.vue') },
      { path: 'livraisons', name: 'admin-livraisons', component: () => import('../views/admin/LivraisonsView.vue') },
      { path: 'alertes', name: 'admin-alertes', component: () => import('../views/admin/AlertesView.vue') },
      { path: 'finances', name: 'admin-finances', component: () => import('../views/admin/FinancesView.vue') },
      { path: 'tresorerie', name: 'admin-tresorerie', component: () => import('../views/admin/TresorerieView.vue') },
      { path: 'comptabilite', name: 'admin-comptabilite', component: () => import('../views/admin/ComptabiliteView.vue') },
      { path: 'ecritures', name: 'admin-ecritures', component: () => import('../views/admin/EcrituresView.vue') },
      { path: 'grand-livre', name: 'admin-grand-livre', component: () => import('../views/admin/GrandLivreView.vue') },
      { path: 'bilan', name: 'admin-bilan', component: () => import('../views/admin/BilanView.vue') },
      { path: 'suggestions', name: 'admin-suggestions', component: () => import('../views/admin/SuggestionsView.vue') },
      { path: 'notifications', name: 'admin-notifications', component: () => import('../views/admin/NotificationsView.vue') },
      { path: 'recherche', name: 'admin-recherche', component: () => import('../views/admin/RechercheView.vue') },
      { path: 'score-clients', name: 'admin-score-clients', component: () => import('../views/admin/ScoreClientsView.vue') },
      { path: 'prevision-stock', name: 'admin-prevision-stock', component: () => import('../views/admin/PrevisionStockView.vue') },
      { path: 'objectif', name: 'admin-objectif', component: () => import('../views/admin/ObjectifView.vue') },
      { path: 'relances', name: 'admin-relances', component: () => import('../views/admin/RelancesView.vue') },
      { path: 'rapport', name: 'admin-rapport', component: () => import('../views/admin/RapportView.vue') },
      { path: 'bons-livraison', name: 'admin-bons-livraison', component: () => import('../views/admin/BonsLivraisonView.vue') },
      { path: 'proformas', name: 'admin-proformas', component: () => import('../views/admin/ProformasView.vue') },
      { path: 'utilisateurs', name: 'admin-utilisateurs', component: () => import('../views/admin/UtilisateursView.vue') },
      { path: 'parametres', name: 'admin-parametres', component: () => import('../views/admin/ParametresView.vue') },
    ],
  },
];

const router = createRouter({
  history: createWebHistory(),
  routes,
});

// Guard de navigation
router.beforeEach((to, from, next) => {
  const auth = useAuthStore();
  if (to.meta.requiresAuth && !auth.isAuthenticated) {
    next('/login');
  } else if (to.meta.requiresAdmin && !auth.isAdmin) {
    next('/dashboard');
  } else if (to.path === '/dashboard' && auth.isAdmin) {
    // Admin users go to admin dashboard
    next('/admin');
  } else if (to.meta.guest && auth.isAuthenticated) {
    next(auth.isAdmin ? '/admin' : '/dashboard');
  } else {
    next();
  }
});

export default router;
