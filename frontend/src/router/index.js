import { createRouter, createWebHistory } from 'vue-router';
import { useAuthStore } from '../stores/auth';
import { can, rolesFor } from '../config/permissions';
import { WORKSPACES } from '../config/workspaces';

// Premier onglet autorisé d'un espace de travail (utilisé par les URL de base).
function premierOnglet(workspace) {
  const auth = useAuthStore();
  const role = auth.user?.role;
  const tab = WORKSPACES[workspace]?.tabs.find((t) => !t.perm || can(role, t.perm));
  return tab ? tab.to : auth.homePath;
}

// Les rôles autorisés sur chaque écran proviennent de la matrice unique
// config/permissions.js (mêmes listes que les @Roles des contrôleurs backend).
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
      { path: '', name: 'admin-dashboard', alias: 'dashboard', component: () => import('../views/admin/DashboardView.vue'), meta: { roles: rolesFor('screen.dashboard') } },
      { path: 'clients', name: 'admin-clients', component: () => import('../views/admin/ClientsView.vue'), meta: { roles: rolesFor('screen.clients') } },
      { path: 'produits', name: 'admin-produits', component: () => import('../views/admin/ProduitsView.vue'), meta: { roles: rolesFor('screen.produits') } },
      { path: 'commandes', name: 'admin-commandes', component: () => import('../views/admin/CommandesView.vue'), meta: { roles: rolesFor('screen.commandes') } },
      { path: 'encaissements', name: 'admin-encaissements', component: () => import('../views/admin/PaiementsView.vue'), meta: { roles: rolesFor('screen.encaissements') } },

      // ---- Espace Relation client (onglets) ----
      {
        path: 'relation-client',
        component: () => import('../layouts/WorkspaceLayout.vue'),
        meta: { workspace: 'relation-client' },
        children: [
          { path: '', redirect: () => premierOnglet('relation-client') },
          { path: 'score-clients', name: 'admin-score-clients', component: () => import('../views/admin/ScoreClientsView.vue'), meta: { roles: rolesFor('screen.score-clients') } },
          { path: 'relances', name: 'admin-relances', component: () => import('../views/admin/RelancesView.vue'), meta: { roles: rolesFor('screen.relances') } },
          { path: 'whatsapp', name: 'admin-whatsapp', component: () => import('../views/admin/WhatsAppView.vue'), meta: { roles: rolesFor('screen.whatsapp') } },
          { path: 'proposition', name: 'admin-proposition', component: () => import('../views/admin/PropositionView.vue'), meta: { roles: rolesFor('screen.proposition') } },
        ],
      },

      // ---- Espace Documents (onglets) ----
      {
        path: 'documents',
        component: () => import('../layouts/WorkspaceLayout.vue'),
        meta: { workspace: 'documents' },
        children: [
          { path: '', redirect: () => premierOnglet('documents') },
          { path: 'proformas', name: 'admin-proformas', component: () => import('../views/admin/ProformasView.vue'), meta: { roles: rolesFor('screen.proformas') } },
          { path: 'bons-livraison', name: 'admin-bons-livraison', component: () => import('../views/admin/BonsLivraisonView.vue'), meta: { roles: rolesFor('screen.bons-livraison') } },
          { path: 'rapport', name: 'admin-rapport', component: () => import('../views/admin/RapportView.vue'), meta: { roles: rolesFor('screen.rapport') } },
        ],
      },

      // ---- Espace Achats (onglets) ----
      {
        path: 'achats',
        component: () => import('../layouts/WorkspaceLayout.vue'),
        meta: { workspace: 'achats' },
        children: [
          { path: '', name: 'admin-achats', component: () => import('../views/admin/AchatsView.vue'), meta: { roles: rolesFor('screen.achats') } },
          { path: 'fournisseurs', name: 'admin-fournisseurs', component: () => import('../views/admin/FournisseursView.vue'), meta: { roles: rolesFor('screen.fournisseurs') } },
          { path: 'commandes-fournisseur', name: 'admin-commandes-fournisseur', component: () => import('../views/admin/ApprovisionnementsView.vue'), meta: { roles: rolesFor('screen.approvisionnements') } },
          { path: 'mouvements-stock', name: 'admin-mouvements-stock', component: () => import('../views/admin/MouvementsStockView.vue'), meta: { roles: rolesFor('screen.mouvements-stock') } },
          { path: 'inventaires', name: 'admin-inventaires', component: () => import('../views/admin/InventairesView.vue'), meta: { roles: rolesFor('screen.inventaires') } },
          { path: 'peremption', name: 'admin-peremption', component: () => import('../views/admin/PeremptionView.vue'), meta: { roles: rolesFor('screen.peremption') } },
          { path: 'prevision-stock', name: 'admin-prevision-stock', component: () => import('../views/admin/PrevisionStockView.vue'), meta: { roles: rolesFor('screen.prevision-stock') } },
        ],
      },

      // ---- Espace Livraisons (onglets) ----
      {
        path: 'livraisons',
        component: () => import('../layouts/WorkspaceLayout.vue'),
        meta: { workspace: 'livraisons' },
        children: [
          { path: '', name: 'admin-livraisons', component: () => import('../views/admin/LivraisonsView.vue'), meta: { roles: rolesFor('screen.livraisons') } },
          { path: 'tournees', name: 'admin-tournees', component: () => import('../views/admin/TourneesView.vue'), meta: { roles: rolesFor('screen.tournees') } },
        ],
      },

      // ---- Espace Comptabilité (onglets) ----
      {
        path: 'comptabilite',
        component: () => import('../layouts/WorkspaceLayout.vue'),
        meta: { workspace: 'comptabilite' },
        children: [
          { path: '', name: 'admin-comptabilite', component: () => import('../views/admin/ComptabiliteView.vue'), meta: { roles: rolesFor('screen.comptabilite') } },
          { path: 'ecritures', name: 'admin-ecritures', component: () => import('../views/admin/EcrituresView.vue'), meta: { roles: rolesFor('screen.ecritures') } },
          { path: 'grand-livre', name: 'admin-grand-livre', component: () => import('../views/admin/GrandLivreView.vue'), meta: { roles: rolesFor('screen.grand-livre') } },
          { path: 'bilan', name: 'admin-bilan', component: () => import('../views/admin/BilanView.vue'), meta: { roles: rolesFor('screen.bilan') } },
        ],
      },

      // ---- Écrans autonomes ----
      { path: 'alertes', name: 'admin-alertes', component: () => import('../views/admin/AlertesView.vue'), meta: { roles: rolesFor('screen.alertes') } },
      { path: 'finances', name: 'admin-finances', component: () => import('../views/admin/FinancesView.vue'), meta: { roles: rolesFor('screen.finances') } },
      { path: 'tresorerie', name: 'admin-tresorerie', component: () => import('../views/admin/TresorerieView.vue'), meta: { roles: rolesFor('screen.tresorerie') } },
      { path: 'suggestions', name: 'admin-suggestions', component: () => import('../views/admin/SuggestionsView.vue'), meta: { roles: rolesFor('screen.suggestions') } },
      { path: 'notifications', name: 'admin-notifications', component: () => import('../views/admin/NotificationsView.vue'), meta: { roles: rolesFor('screen.notifications') } },
      { path: 'recherche', name: 'admin-recherche', component: () => import('../views/admin/RechercheView.vue'), meta: { roles: rolesFor('screen.recherche') } },
      { path: 'objectif', name: 'admin-objectif', component: () => import('../views/admin/ObjectifView.vue'), meta: { roles: rolesFor('screen.objectif') } },
      { path: 'exports', name: 'admin-exports', component: () => import('../views/admin/ExportsView.vue'), meta: { roles: rolesFor('screen.exports') } },
      { path: 'utilisateurs', name: 'admin-utilisateurs', component: () => import('../views/admin/UtilisateursView.vue'), meta: { roles: rolesFor('screen.utilisateurs') } },
      { path: 'parametres', name: 'admin-parametres', component: () => import('../views/admin/ParametresView.vue'), meta: { roles: rolesFor('screen.parametres') } },
      { path: 'mon-compte', name: 'admin-mon-compte', component: () => import('../views/admin/MonCompteView.vue'), meta: { roles: rolesFor('screen.mon-compte') } },

      // ---- Anciennes URL : redirection vers les espaces à onglets ----
      { path: 'score-clients', redirect: '/admin/relation-client/score-clients' },
      { path: 'relances', redirect: '/admin/relation-client/relances' },
      { path: 'whatsapp', redirect: '/admin/relation-client/whatsapp' },
      { path: 'proposition', redirect: '/admin/relation-client/proposition' },
      { path: 'proformas', redirect: '/admin/documents/proformas' },
      { path: 'bons-livraison', redirect: '/admin/documents/bons-livraison' },
      { path: 'rapport', redirect: '/admin/documents/rapport' },
      { path: 'fournisseurs', redirect: '/admin/achats/fournisseurs' },
      { path: 'commandes-fournisseur', redirect: '/admin/achats/commandes-fournisseur' },
      { path: 'mouvements-stock', redirect: '/admin/achats/mouvements-stock' },
      { path: 'inventaires', redirect: '/admin/achats/inventaires' },
      { path: 'peremption', redirect: '/admin/achats/peremption' },
      { path: 'prevision-stock', redirect: '/admin/achats/prevision-stock' },
      { path: 'tournees', redirect: '/admin/livraisons/tournees' },
      { path: 'ecritures', redirect: '/admin/comptabilite/ecritures' },
      { path: 'grand-livre', redirect: '/admin/comptabilite/grand-livre' },
      { path: 'bilan', redirect: '/admin/comptabilite/bilan' },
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
