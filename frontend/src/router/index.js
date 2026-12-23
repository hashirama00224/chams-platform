import { createRouter, createWebHistory } from 'vue-router';
import { useAuthStore } from '../stores/auth';

const ADMIN = ['SUPER_ADMIN', 'ADMIN', 'DIRECTEUR'];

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
  // Espace client (boutique en ligne)
  {
    path: '/',
    component: () => import('../layouts/ClientLayout.vue'),
    meta: { requiresAuth: true },
    children: [
      {
        path: '',
        // Un client arrive directement dans la boutique ; le personnel garde sa page d'accueil.
        redirect: () => {
          const auth = useAuthStore();
          return auth.isClient ? '/commandes/nouvelle' : '/dashboard';
        },
      },
      { path: 'dashboard', name: 'dashboard', component: () => import('../views/client/DashboardView.vue') },
      { path: 'commandes', name: 'commandes', component: () => import('../views/client/CommandesView.vue') },
      { path: 'commandes/nouvelle', name: 'nouvelle-commande', component: () => import('../views/client/NouvelleCommandeView.vue') },
      { path: 'solde', name: 'solde', component: () => import('../views/client/SoldeView.vue') },
      { path: 'profil', name: 'profil', component: () => import('../views/client/ProfilView.vue') },
    ],
  },
  // Admin / staff routes
  {
    path: '/admin',
    component: () => import('../layouts/AdminLayout.vue'),
    meta: { requiresAuth: true, requiresStaff: true },
    children: [
      { path: '', name: 'admin-dashboard', alias: 'dashboard', component: () => import('../views/admin/DashboardView.vue'), meta: { roles: ADMIN } },
      { path: 'clients', name: 'admin-clients', component: () => import('../views/admin/ClientsView.vue'), meta: { roles: [...ADMIN, 'COMMERCIAL', 'COMPTABLE', 'CAISSIER'] } },
      { path: 'produits', name: 'admin-produits', component: () => import('../views/admin/ProduitsView.vue'), meta: { roles: [...ADMIN, 'COMMERCIAL', 'COMPTABLE', 'GESTIONNAIRE_STOCK', 'CAISSIER'] } },
      { path: 'commandes', name: 'admin-commandes', component: () => import('../views/admin/CommandesView.vue'), meta: { roles: [...ADMIN, 'COMMERCIAL', 'COMPTABLE', 'PREPARATEUR', 'LIVREUR'] } },
      { path: 'fournisseurs', name: 'admin-fournisseurs', component: () => import('../views/admin/FournisseursView.vue'), meta: { roles: [...ADMIN, 'COMPTABLE', 'GESTIONNAIRE_STOCK'] } },
      { path: 'achats', name: 'admin-achats', component: () => import('../views/admin/AchatsView.vue'), meta: { roles: [...ADMIN, 'COMPTABLE', 'GESTIONNAIRE_STOCK'] } },
      { path: 'livraisons', name: 'admin-livraisons', component: () => import('../views/admin/LivraisonsView.vue'), meta: { roles: [...ADMIN, 'COMMERCIAL', 'PREPARATEUR', 'LIVREUR'] } },
      { path: 'alertes', name: 'admin-alertes', component: () => import('../views/admin/AlertesView.vue'), meta: { roles: [...ADMIN, 'GESTIONNAIRE_STOCK'] } },
      { path: 'finances', name: 'admin-finances', component: () => import('../views/admin/FinancesView.vue'), meta: { roles: [...ADMIN, 'COMPTABLE'] } },
      { path: 'tresorerie', name: 'admin-tresorerie', component: () => import('../views/admin/TresorerieView.vue'), meta: { roles: [...ADMIN, 'COMPTABLE', 'CAISSIER'] } },
      { path: 'comptabilite', name: 'admin-comptabilite', component: () => import('../views/admin/ComptabiliteView.vue'), meta: { roles: [...ADMIN, 'COMPTABLE'] } },
      { path: 'ecritures', name: 'admin-ecritures', component: () => import('../views/admin/EcrituresView.vue'), meta: { roles: [...ADMIN, 'COMPTABLE'] } },
      { path: 'grand-livre', name: 'admin-grand-livre', component: () => import('../views/admin/GrandLivreView.vue'), meta: { roles: [...ADMIN, 'COMPTABLE'] } },
      { path: 'bilan', name: 'admin-bilan', component: () => import('../views/admin/BilanView.vue'), meta: { roles: [...ADMIN, 'COMPTABLE'] } },
      { path: 'suggestions', name: 'admin-suggestions', component: () => import('../views/admin/SuggestionsView.vue'), meta: { roles: ADMIN } },
      { path: 'notifications', name: 'admin-notifications', component: () => import('../views/admin/NotificationsView.vue'), meta: { roles: [...ADMIN, 'COMMERCIAL'] } },
      { path: 'recherche', name: 'admin-recherche', component: () => import('../views/admin/RechercheView.vue'), meta: { roles: ADMIN } },
      { path: 'score-clients', name: 'admin-score-clients', component: () => import('../views/admin/ScoreClientsView.vue'), meta: { roles: [...ADMIN, 'COMMERCIAL'] } },
      { path: 'prevision-stock', name: 'admin-prevision-stock', component: () => import('../views/admin/PrevisionStockView.vue'), meta: { roles: ADMIN } },
      { path: 'objectif', name: 'admin-objectif', component: () => import('../views/admin/ObjectifView.vue'), meta: { roles: ADMIN } },
      { path: 'relances', name: 'admin-relances', component: () => import('../views/admin/RelancesView.vue'), meta: { roles: [...ADMIN, 'COMMERCIAL'] } },
      { path: 'rapport', name: 'admin-rapport', component: () => import('../views/admin/RapportView.vue'), meta: { roles: [...ADMIN, 'COMMERCIAL', 'COMPTABLE'] } },
      { path: 'bons-livraison', name: 'admin-bons-livraison', component: () => import('../views/admin/BonsLivraisonView.vue'), meta: { roles: [...ADMIN, 'COMMERCIAL', 'COMPTABLE', 'PREPARATEUR', 'LIVREUR'] } },
      { path: 'proformas', name: 'admin-proformas', component: () => import('../views/admin/ProformasView.vue'), meta: { roles: [...ADMIN, 'COMMERCIAL'] } },
      { path: 'proposition', name: 'admin-proposition', component: () => import('../views/admin/PropositionView.vue'), meta: { roles: [...ADMIN, 'COMMERCIAL'] } },
      { path: 'whatsapp', name: 'admin-whatsapp', component: () => import('../views/admin/WhatsAppView.vue'), meta: { roles: [...ADMIN, 'COMMERCIAL', 'COMPTABLE'] } },
      { path: 'commandes-fournisseur', name: 'admin-commandes-fournisseur', component: () => import('../views/admin/ApprovisionnementsView.vue'), meta: { roles: [...ADMIN, 'GESTIONNAIRE_STOCK'] } },
      { path: 'tournees', name: 'admin-tournees', component: () => import('../views/admin/TourneesView.vue'), meta: { roles: [...ADMIN, 'PREPARATEUR', 'LIVREUR'] } },
      { path: 'exports', name: 'admin-exports', component: () => import('../views/admin/ExportsView.vue'), meta: { roles: [...ADMIN, 'COMMERCIAL', 'COMPTABLE', 'GESTIONNAIRE_STOCK'] } },
      { path: 'utilisateurs', name: 'admin-utilisateurs', component: () => import('../views/admin/UtilisateursView.vue'), meta: { roles: ADMIN } },
      { path: 'parametres', name: 'admin-parametres', component: () => import('../views/admin/ParametresView.vue'), meta: { roles: [...ADMIN, 'COMMERCIAL', 'COMPTABLE', 'GESTIONNAIRE_STOCK', 'CAISSIER', 'PREPARATEUR', 'LIVREUR'] } },
    ],
  },
  // Route inconnue : retour à l'accueil (le guard redirige vers /login si besoin)
  {
    path: '/:pathMatch(.*)*',
    redirect: '/',
  },
];

const router = createRouter({
  history: createWebHistory(),
  routes,
});

// Guard de navigation
router.beforeEach((to) => {
  const auth = useAuthStore();

  if (to.meta.requiresAuth && !auth.isAuthenticated) return '/login';
  if (to.meta.requiresStaff && !auth.isStaff) return auth.isAuthenticated ? '/dashboard' : '/login';

  const roles = to.meta.roles;
  if (roles?.length && !roles.includes(auth.user?.role)) return auth.homePath;

  if (to.path === '/dashboard' && auth.isStaff) return auth.homePath;
  if (to.meta.guest && auth.isAuthenticated) return auth.homePath;

  return true;
});

export default router;
