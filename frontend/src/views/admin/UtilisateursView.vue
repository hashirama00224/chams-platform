<template>
  <div>
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px;flex-wrap:wrap;gap:10px;">
      <div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;">
        <input class="search-bar" placeholder="Rechercher un utilisateur..." v-model="recherche">
        <select v-model="filtreRole" aria-label="Filtrer par rôle" class="search-bar" style="min-width:170px;">
          <option value="">Tous les rôles</option>
          <option v-for="r in roles" :key="r.valeur" :value="r.valeur">{{ r.libelle }}</option>
        </select>
      </div>
      <button v-if="peutGerer" class="btn btn-nouveau" @click="ouvrirCreation"><AppIcon name="plus" :size="15" /> Nouvel utilisateur</button>
    </div>

    <div v-if="message" class="alert alert-vert" style="margin-bottom:16px;"><AppIcon name="check-circle" :size="16" /> {{ message }}</div>
    <div v-if="erreur" class="alert alert-rouge" style="margin-bottom:16px;"><AppIcon name="alert-triangle" :size="16" /> {{ erreur }}</div>

    <div class="stat-row" style="margin-bottom:16px;">
      <div class="stat-item"><div class="val">{{ utilisateurs.length }}</div><div class="lbl">Utilisateurs</div></div>
      <div class="stat-item"><div class="val">{{ actifs }}</div><div class="lbl">Comptes actifs</div></div>
      <div class="stat-item"><div class="val">{{ clientsLies }}</div><div class="lbl">Comptes clients</div></div>
    </div>

    <!-- Inscriptions en attente de validation -->
    <div v-if="peutInscriptions && inscriptionsEnAttente.length" class="panel" style="margin-bottom:16px;">
      <div class="panel-head">
        <h3><AppIcon name="clock" :size="16" /> Inscriptions en attente ({{ inscriptionsEnAttente.length }})</h3>
      </div>
      <table v-mobile-cards>
        <thead>
          <tr><th>Demandeur</th><th>Email</th><th>Date d'inscription</th><th>Action</th></tr>
        </thead>
        <tbody>
          <tr v-for="u in inscriptionsEnAttente" :key="u.id">
            <td><strong>{{ nomComplet(u) }}</strong></td>
            <td>{{ u.email }}</td>
            <td>{{ formatDateCourte(u.createdAt) }}</td>
            <td>
              <button class="btn btn-vert btn-sm" @click="validerInscription(u)" :disabled="saving">
                <AppIcon name="check" :size="14" /> Valider
              </button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <div class="panel">
      <TableSkeleton v-if="loading" :rows="6" :cols="5" label="Chargement des utilisateurs…" />
      <table v-else v-mobile-cards="['Rôle', 'Statut']">
        <thead>
          <tr><th>Utilisateur</th><th>Email</th><th>Rôle</th><th>Point de vente lié</th><th>Statut</th><th>Dernière connexion</th><th>Actions</th></tr>
        </thead>
        <tbody>
          <tr v-for="u in utilisateursFiltres" :key="u.id">
            <td>
              <strong>{{ u.prenom }} {{ u.nom }}</strong>
              <span v-if="u.id === moi?.id" class="badge badge-bleu" style="margin-left:6px;">Moi</span>
            </td>
            <td>{{ u.email }}</td>
            <td><span class="badge" :class="badgeRole(u.role)">{{ libelleRole(u.role) }}</span></td>
            <td>{{ u.client?.nom || '—' }}</td>
            <td>
              <span class="badge" :class="u.actif ? 'badge-vert' : 'badge-rouge'">{{ u.actif ? 'Actif' : 'Désactivé' }}</span>
            </td>
            <td>{{ u.lastLogin ? formatDateCourte(u.lastLogin) : 'Jamais' }}</td>
            <td class="gap-8" style="flex-wrap:wrap;">
              <template v-if="peutGerer">
                <button class="btn btn-edit btn-sm" @click="ouvrirEdition(u)"><AppIcon name="pencil" :size="15" /> Modifier</button>
                <button class="btn btn-info btn-sm" @click="ouvrirReinit(u)"><AppIcon name="key" :size="15" /> Mot de passe</button>
                <button
                  v-if="u.id !== moi?.id"
                  class="btn btn-sm"
                  :class="u.actif ? 'btn-delete' : 'btn-view'"
                  @click="basculerActif(u)"
                >
                  <AppIcon :name="u.actif ? 'pause' : 'play'" :size="14" />
                  {{ u.actif ? 'Désactiver' : 'Activer' }}
                </button>
              </template>
              <span v-else style="font-size:12px;color:var(--texte-sec);">Lecture seule</span>
            </td>
          </tr>
          <tr v-if="!utilisateursFiltres.length">
            <td colspan="7">
              <BaseEmptyState
                compact
                :icon="recherche || filtreRole ? 'search' : 'users'"
                :title="recherche || filtreRole ? 'Aucun utilisateur trouvé' : 'Aucun utilisateur'"
                :text="recherche || filtreRole ? 'Aucun résultat avec ces critères de recherche.' : 'Créez un compte utilisateur pour votre équipe.'"
              >
                <button v-if="recherche || filtreRole" type="button" class="btn btn-ghost btn-sm" @click="reinitialiserFiltres">
                  <AppIcon name="x" :size="14" /> Réinitialiser les filtres
                </button>
                <button v-else-if="peutGerer" type="button" class="btn btn-nouveau btn-sm" @click="ouvrirCreation">
                  <AppIcon name="plus" :size="14" /> Nouvel utilisateur
                </button>
              </BaseEmptyState>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <!-- Modal création / édition -->
    <div class="modal-overlay" :class="{ show: showForm }">
      <div class="modal">
        <div class="modal-head">
          <h3><AppIcon :name="edition ? 'pencil' : 'user'" :size="16" /> {{ edition ? 'Modifier l’utilisateur' : 'Nouvel utilisateur' }}</h3>
          <button class="close-btn" aria-label="Fermer" @click="fermerForm"><AppIcon name="x" :size="18" /></button>
        </div>
        <div class="modal-body">
          <div v-if="erreur" class="alert alert-rouge" style="margin-bottom:14px;"><AppIcon name="alert-triangle" :size="16" /> {{ erreur }}</div>
          <div class="form-section">
            <div class="form-section-title"><span class="form-section-step">1</span> Identité</div>
            <div class="form-grid form-grid-2">
              <div class="form-group"><label>Prénom</label><input type="text" v-model="form.prenom" placeholder="Prénom"></div>
              <div class="form-group" :class="{ 'has-error': fieldErrors.nom }">
                <label>Nom *</label>
                <input type="text" v-model="form.nom" placeholder="Nom" :aria-invalid="fieldErrors.nom ? 'true' : 'false'" @input="fieldErrors.nom = ''">
                <span v-if="fieldErrors.nom" class="field-error"><AppIcon name="alert-triangle" :size="13" /> {{ fieldErrors.nom }}</span>
              </div>
              <div class="form-group" :class="{ 'has-error': fieldErrors.email }" style="grid-column:1/-1;">
                <label>Email *</label>
                <input type="email" v-model="form.email" placeholder="utilisateur@chams.ci" :aria-invalid="fieldErrors.email ? 'true' : 'false'" @input="fieldErrors.email = ''">
                <span v-if="fieldErrors.email" class="field-error"><AppIcon name="alert-triangle" :size="13" /> {{ fieldErrors.email }}</span>
              </div>
            </div>
          </div>
          <div class="form-section">
            <div class="form-section-title"><span class="form-section-step">2</span> Accès & rôle</div>
            <div class="form-grid form-grid-2">
              <div class="form-group"><label>Rôle *</label>
                <select v-model="form.role">
                  <option v-for="r in rolesDisponibles" :key="r.valeur" :value="r.valeur">{{ r.libelle }}</option>
                </select>
              </div>
              <div class="form-group">
                <label>Compte actif</label>
                <select v-model="form.actif">
                  <option :value="true">Oui</option>
                  <option :value="false">Non</option>
                </select>
              </div>
              <div class="form-group" v-if="form.role === 'CLIENT'" style="grid-column:1/-1;">
                <label>Point de vente lié</label>
                <select v-model="form.clientId">
                  <option value="">— Aucun —</option>
                  <option v-for="c in clients" :key="c.id" :value="c.id">{{ c.nom }} ({{ c.type }})</option>
                </select>
              </div>
              <div class="form-group" :class="{ 'has-error': fieldErrors.password }" v-if="!edition">
                <label>Mot de passe * (8 caractères min.)</label>
                <div class="password-field">
                  <input :type="showPassword ? 'text' : 'password'" v-model="form.password" placeholder="••••••••" autocomplete="new-password" :aria-invalid="fieldErrors.password ? 'true' : 'false'" @input="fieldErrors.password = ''">
                  <button type="button" class="password-field-toggle" :aria-label="showPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'" :aria-pressed="showPassword" :title="showPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'" @mousedown.prevent @click="showPassword = !showPassword">
                    <AppIcon :name="showPassword ? 'eye-off' : 'eye'" :size="17" />
                  </button>
                </div>
                <span v-if="fieldErrors.password" class="field-error"><AppIcon name="alert-triangle" :size="13" /> {{ fieldErrors.password }}</span>
              </div>
              <div class="form-group" :class="{ 'has-error': fieldErrors.passwordConfirm }" v-if="!edition">
                <label>Confirmer le mot de passe *</label>
                <div class="password-field">
                  <input :type="showPasswordConfirm ? 'text' : 'password'" v-model="form.passwordConfirm" placeholder="••••••••" autocomplete="new-password" :aria-invalid="fieldErrors.passwordConfirm ? 'true' : 'false'" @input="fieldErrors.passwordConfirm = ''">
                  <button type="button" class="password-field-toggle" :aria-label="showPasswordConfirm ? 'Masquer le mot de passe' : 'Afficher le mot de passe'" :aria-pressed="showPasswordConfirm" :title="showPasswordConfirm ? 'Masquer le mot de passe' : 'Afficher le mot de passe'" @mousedown.prevent @click="showPasswordConfirm = !showPasswordConfirm">
                    <AppIcon :name="showPasswordConfirm ? 'eye-off' : 'eye'" :size="17" />
                  </button>
                </div>
                <span v-if="fieldErrors.passwordConfirm" class="field-error"><AppIcon name="alert-triangle" :size="13" /> {{ fieldErrors.passwordConfirm }}</span>
              </div>
            </div>
          </div>
        </div>
        <div class="modal-foot">
          <button class="btn btn-ghost" @click="fermerForm">Annuler</button>
          <button class="btn btn-nouveau" @click="enregistrer" :disabled="saving">
            <AppIcon :name="saving ? 'clock' : 'save'" :size="15" />
            {{ saving ? 'Enregistrement…' : 'Enregistrer' }}
          </button>
        </div>
      </div>
    </div>

    <!-- Modal réinitialisation mot de passe -->
    <div class="modal-overlay" :class="{ show: showReinit }">
      <div class="modal">
        <div class="modal-head">
          <h3><AppIcon name="key" :size="16" /> Réinitialiser le mot de passe</h3>
          <button class="close-btn" aria-label="Fermer" @click="fermerReinit"><AppIcon name="x" :size="18" /></button>
        </div>
        <div class="modal-body">
          <div v-if="erreur" class="alert alert-rouge" style="margin-bottom:14px;"><AppIcon name="alert-triangle" :size="16" /> {{ erreur }}</div>
          <p style="font-size:13px;color:var(--texte-sec);margin-bottom:14px;">
            Compte : <strong>{{ utilisateurReinit?.prenom }} {{ utilisateurReinit?.nom }}</strong> ({{ utilisateurReinit?.email }})
          </p>
          <div class="form-group">
            <label>Nouveau mot de passe * (8 caractères min.)</label>
            <div class="password-field">
              <input :type="showReinitPassword ? 'text' : 'password'" v-model="nouveauMotDePasse" placeholder="••••••••" autocomplete="new-password">
              <button type="button" class="password-field-toggle" :aria-label="showReinitPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'" :aria-pressed="showReinitPassword" :title="showReinitPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'" @mousedown.prevent @click="showReinitPassword = !showReinitPassword">
                <AppIcon :name="showReinitPassword ? 'eye-off' : 'eye'" :size="17" />
              </button>
            </div>
          </div>
          <div class="form-group" style="margin-top:10px;">
            <label>Confirmer *</label>
            <div class="password-field">
              <input :type="showReinitConfirm ? 'text' : 'password'" v-model="confirmationMotDePasse" placeholder="••••••••" autocomplete="new-password">
              <button type="button" class="password-field-toggle" :aria-label="showReinitConfirm ? 'Masquer le mot de passe' : 'Afficher le mot de passe'" :aria-pressed="showReinitConfirm" :title="showReinitConfirm ? 'Masquer le mot de passe' : 'Afficher le mot de passe'" @mousedown.prevent @click="showReinitConfirm = !showReinitConfirm">
                <AppIcon :name="showReinitConfirm ? 'eye-off' : 'eye'" :size="17" />
              </button>
            </div>
          </div>
          <p style="font-size:12px;color:var(--texte-sec);margin-top:12px;"><AppIcon name="alert-triangle" :size="16" /> Toutes les sessions actives de cet utilisateur seront déconnectées.</p>
        </div>
        <div class="modal-foot">
          <button class="btn btn-ghost" @click="fermerReinit">Annuler</button>
          <button class="btn btn-nouveau" @click="reinitialiser" :disabled="saving"><AppIcon name="key" :size="15" /> Réinitialiser</button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue';
import api from '../../services/api';
import { formatDateCourte } from '../../utils/documents';
import { useConfirm } from '../../composables/useConfirm';
import { can } from '../../config/permissions';
import BaseEmptyState from '../../components/common/BaseEmptyState.vue';
import TableSkeleton from '../../components/common/TableSkeleton.vue';

const roles = [
  { valeur: 'SUPER_ADMIN', libelle: 'Super administrateur' },
  { valeur: 'ADMIN', libelle: 'Administrateur' },
  { valeur: 'DIRECTEUR', libelle: 'Directeur' },
  { valeur: 'COMMERCIAL', libelle: 'Commercial' },
  { valeur: 'COMPTABLE', libelle: 'Comptable' },
  { valeur: 'GESTIONNAIRE_STOCK', libelle: 'Gestionnaire de stock' },
  { valeur: 'CAISSIER', libelle: 'Caissier' },
  { valeur: 'PREPARATEUR', libelle: 'Préparateur' },
  { valeur: 'LIVREUR', libelle: 'Livreur' },
  { valeur: 'CLIENT', libelle: 'Client' },
];

const utilisateurs = ref([]);
const inscriptionsEnAttente = ref([]);
const clients = ref([]);
const moi = ref(JSON.parse(localStorage.getItem('user') || 'null'));
const { confirm } = useConfirm();
const recherche = ref('');
const filtreRole = ref('');
const showForm = ref(false);
const showReinit = ref(false);
const edition = ref(null);
const utilisateurReinit = ref(null);
const nouveauMotDePasse = ref('');
const confirmationMotDePasse = ref('');
const showPassword = ref(false);
const showPasswordConfirm = ref(false);
const showReinitPassword = ref(false);
const showReinitConfirm = ref(false);
const saving = ref(false);
const loading = ref(true);
const message = ref('');
const erreur = ref('');
const fieldErrors = ref({});
const form = ref(videForm());

const rolesDisponibles = computed(() =>
  moi.value?.role === 'SUPER_ADMIN' ? roles : roles.filter((r) => r.valeur !== 'SUPER_ADMIN'),
);

const actifs = computed(() => utilisateurs.value.filter((u) => u.actif).length);
const clientsLies = computed(() => utilisateurs.value.filter((u) => u.role === 'CLIENT').length);
const peutGerer = computed(() => can(moi.value?.role, 'utilisateurs.gerer'));
const peutInscriptions = computed(() => can(moi.value?.role, 'utilisateurs.inscriptions'));

const utilisateursFiltres = computed(() => {
  let liste = utilisateurs.value;
  if (filtreRole.value) liste = liste.filter((u) => u.role === filtreRole.value);
  const q = recherche.value.trim().toLowerCase();
  if (q) {
    liste = liste.filter((u) =>
      `${u.prenom} ${u.nom} ${u.email}`.toLowerCase().includes(q),
    );
  }
  return liste;
});

onMounted(async () => {
  const taches = [chargerUtilisateurs(), chargerClients()];
  if (peutInscriptions.value) taches.push(chargerInscriptions());
  await Promise.all(taches);
});

function videForm() {
  return { prenom: '', nom: '', email: '', role: 'COMMERCIAL', password: '', passwordConfirm: '', clientId: '', actif: true };
}

async function chargerUtilisateurs() {
  loading.value = true;
  try {
    const { data } = await api.get('/utilisateurs');
    utilisateurs.value = data || [];
  } catch (err) {
    erreur.value = err.response?.data?.message || 'Impossible de charger les utilisateurs.';
  } finally {
    loading.value = false;
  }
}

function reinitialiserFiltres() {
  recherche.value = '';
  filtreRole.value = '';
}

async function chargerClients() {
  try {
    const { data } = await api.get('/clients?limit=300');
    clients.value = data.data || [];
  } catch {
    clients.value = [];
  }
}

function nomComplet(u) {
  return [u.prenom, u.nom].filter(Boolean).join(' ').trim();
}

async function chargerInscriptions() {
  try {
    const { data } = await api.get('/utilisateurs/inscriptions-en-attente');
    inscriptionsEnAttente.value = data || [];
  } catch {
    inscriptionsEnAttente.value = [];
  }
}

async function validerInscription(u) {
  const label = nomComplet(u);
  const ok = await confirm({
    message: `Valider l'inscription de ${label} ? Un point de vente sera créé automatiquement.`,
  });
  if (!ok) return;
  saving.value = true;
  try {
    await api.post(`/utilisateurs/${u.id}/valider-client`, {});
    message.value = `Inscription validée pour ${label}.`;
    await Promise.all([chargerUtilisateurs(), chargerInscriptions()]);
    setTimeout(() => { message.value = ''; }, 4000);
  } catch (err) {
    erreur.value = err.response?.data?.message || 'Erreur lors de la validation.';
  } finally {
    saving.value = false;
  }
}

function ouvrirCreation() {
  edition.value = null;
  erreur.value = '';
  fieldErrors.value = {};
  showPassword.value = false;
  showPasswordConfirm.value = false;
  form.value = videForm();
  showForm.value = true;
}

function ouvrirEdition(u) {
  edition.value = u.id;
  erreur.value = '';
  fieldErrors.value = {};
  showPassword.value = false;
  showPasswordConfirm.value = false;
  form.value = {
    prenom: u.prenom || '',
    nom: u.nom || '',
    email: u.email,
    role: u.role,
    password: '',
    passwordConfirm: '',
    clientId: u.clientId || '',
    actif: u.actif,
  };
  showForm.value = true;
}

function fermerForm() {
  showForm.value = false;
  edition.value = null;
  erreur.value = '';
  fieldErrors.value = {};
  showPassword.value = false;
  showPasswordConfirm.value = false;
}

async function enregistrer() {
  erreur.value = '';
  message.value = '';
  const errors = {};
  if (!String(form.value.nom || '').trim()) errors.nom = 'Le nom est obligatoire.';
  if (!String(form.value.email || '').trim()) errors.email = 'L’email est obligatoire.';
  else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.value.email.trim())) {
    errors.email = 'Saisissez une adresse email valide.';
  }
  if (!edition.value) {
    if ((form.value.password || '').length < 8) {
      errors.password = 'Le mot de passe doit contenir au moins 8 caractères.';
    }
    if (form.value.password !== form.value.passwordConfirm) {
      errors.passwordConfirm = 'Les deux mots de passe ne correspondent pas.';
    }
  }
  fieldErrors.value = errors;
  if (Object.keys(errors).length) {
    erreur.value = 'Veuillez corriger les champs signalés ci-dessous.';
    return;
  }

  saving.value = true;
  try {
    const payload = {
      prenom: form.value.prenom,
      nom: form.value.nom,
      email: form.value.email,
      role: form.value.role,
      clientId: form.value.role === 'CLIENT' ? form.value.clientId || null : null,
      actif: form.value.actif,
    };
    if (!edition.value) payload.password = form.value.password;

    if (edition.value) {
      await api.patch(`/utilisateurs/${edition.value}`, payload);
      message.value = 'Utilisateur mis à jour.';
    } else {
      await api.post('/utilisateurs', payload);
      message.value = 'Utilisateur créé avec succès.';
    }
    fermerForm();
    await chargerUtilisateurs();
    setTimeout(() => { message.value = ''; }, 4000);
  } catch (err) {
    erreur.value = err.response?.data?.message || 'Erreur lors de l’enregistrement.';
  } finally {
    saving.value = false;
  }
}

async function basculerActif(u) {
  const action = u.actif ? 'désactiver' : 'activer';
  const ok = await confirm({ message: `Voulez-vous ${action} le compte de ${u.prenom} ${u.nom} ?` });
  if (!ok) return;
  try {
    await api.patch(`/utilisateurs/${u.id}`, { actif: !u.actif });
    await chargerUtilisateurs();
    message.value = `Compte ${u.actif ? 'désactivé' : 'activé'}.`;
    setTimeout(() => { message.value = ''; }, 3000);
  } catch (err) {
    erreur.value = err.response?.data?.message || 'Erreur.';
  }
}

function ouvrirReinit(u) {
  utilisateurReinit.value = u;
  nouveauMotDePasse.value = '';
  confirmationMotDePasse.value = '';
  erreur.value = '';
  showReinitPassword.value = false;
  showReinitConfirm.value = false;
  showReinit.value = true;
}

function fermerReinit() {
  showReinit.value = false;
  utilisateurReinit.value = null;
  erreur.value = '';
  showReinitPassword.value = false;
  showReinitConfirm.value = false;
}

async function reinitialiser() {
  erreur.value = '';
  if (nouveauMotDePasse.value.length < 8) {
    erreur.value = 'Le mot de passe doit contenir au moins 8 caractères.';
    return;
  }
  if (nouveauMotDePasse.value !== confirmationMotDePasse.value) {
    erreur.value = 'Les deux mots de passe ne correspondent pas.';
    return;
  }
  saving.value = true;
  try {
    await api.patch(`/utilisateurs/${utilisateurReinit.value.id}/mot-de-passe`, { password: nouveauMotDePasse.value });
    fermerReinit();
    message.value = 'Mot de passe réinitialisé. Les sessions ont été invalidées.';
    setTimeout(() => { message.value = ''; }, 4000);
  } catch (err) {
    erreur.value = err.response?.data?.message || 'Erreur lors de la réinitialisation.';
  } finally {
    saving.value = false;
  }
}

function libelleRole(role) {
  return roles.find((r) => r.valeur === role)?.libelle || role;
}

function badgeRole(role) {
  if (['SUPER_ADMIN', 'ADMIN'].includes(role)) return 'badge-rouge';
  if (role === 'DIRECTEUR') return 'badge-or';
  if (role === 'CLIENT') return 'badge-bleu';
  if (role === 'LIVREUR') return 'badge-vert';
  return 'badge-gris';
}
</script>
