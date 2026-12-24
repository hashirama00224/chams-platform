<template>
  <div class="account-page">
    <div class="panel" style="max-width:720px;">
      <div class="panel-head">
        <h3><AppIcon name="user" :size="16" /> Mes informations</h3>
      </div>
      <div class="panel-body">
        <div v-if="loadingProfil" class="account-loading">
          <span class="account-spinner" aria-hidden="true"></span> Chargement de votre compte…
        </div>
        <template v-else>
          <div v-if="profilError" class="alert alert-rouge" role="alert" style="margin-bottom:14px;">
            <AppIcon name="alert-triangle" :size="16" />
            <span>{{ profilError }}</span>
          </div>
          <form @submit.prevent="enregistrerProfil" novalidate>
            <div class="form-grid account-grid">
              <div class="form-group">
                <label for="compte-email">Email</label>
                <input id="compte-email" :value="email" type="email" disabled />
              </div>
              <div class="form-group">
                <label for="compte-role">Rôle</label>
                <input id="compte-role" :value="roleLabel" disabled />
              </div>
              <div class="form-group" :class="{ 'has-error': erreurs.nom }">
                <label for="compte-nom">Nom *</label>
                <input
                  id="compte-nom"
                  v-model="form.nom"
                  type="text"
                  maxlength="120"
                  autocomplete="family-name"
                  :aria-invalid="erreurs.nom ? 'true' : 'false'"
                  @input="erreurs.nom = ''"
                />
                <span v-if="erreurs.nom" class="field-error">
                  <AppIcon name="alert-triangle" :size="13" /> {{ erreurs.nom }}
                </span>
              </div>
              <div class="form-group">
                <label for="compte-prenom">Prénom</label>
                <input
                  id="compte-prenom"
                  v-model="form.prenom"
                  type="text"
                  maxlength="120"
                  autocomplete="given-name"
                />
              </div>
            </div>

            <p class="account-note">
              <AppIcon name="shield" :size="14" />
              <span>Votre email et votre rôle sont gérés par un administrateur.</span>
            </p>

            <div class="account-actions">
              <button type="submit" class="btn btn-primary" :disabled="savingProfil">
                <AppIcon :name="savingProfil ? 'clock' : 'save'" :size="15" />
                {{ savingProfil ? 'Enregistrement…' : 'Enregistrer mes informations' }}
              </button>
            </div>
          </form>
        </template>
      </div>
    </div>

    <div class="panel" style="max-width:720px;">
      <div class="panel-head">
        <h3><AppIcon name="lock" :size="16" /> Changer mon mot de passe</h3>
      </div>
      <div class="panel-body">
        <form @submit.prevent="changerMotDePasse" novalidate>
          <div class="form-grid account-grid">
            <div class="form-group account-full">
              <label for="compte-mdp-actuel">Mot de passe actuel *</label>
              <input
                id="compte-mdp-actuel"
                v-model="mdp.actuel"
                type="password"
                maxlength="128"
                autocomplete="current-password"
                placeholder="Votre mot de passe actuel"
              />
            </div>
            <div class="form-group">
              <label for="compte-mdp-nouveau">Nouveau mot de passe *</label>
              <input
                id="compte-mdp-nouveau"
                v-model="mdp.nouveau"
                type="password"
                maxlength="128"
                autocomplete="new-password"
                placeholder="8 caractères minimum"
              />
            </div>
            <div class="form-group">
              <label for="compte-mdp-confirmation">Confirmer *</label>
              <input
                id="compte-mdp-confirmation"
                v-model="mdp.confirmation"
                type="password"
                maxlength="128"
                autocomplete="new-password"
                placeholder="Ressaisissez le nouveau mot de passe"
              />
            </div>
          </div>

          <div v-if="mdpErreur" class="alert alert-rouge" role="alert" style="margin-top:12px;">
            <AppIcon name="alert-triangle" :size="16" />
            <span>{{ mdpErreur }}</span>
          </div>

          <p class="account-note">
            <AppIcon name="shield" :size="14" />
            <span>Après le changement, toutes vos sessions seront déconnectées : vous devrez vous reconnecter.</span>
          </p>

          <div class="account-actions">
            <button type="submit" class="btn btn-primary" :disabled="savingMdp">
              <AppIcon :name="savingMdp ? 'clock' : 'lock'" :size="15" />
              {{ savingMdp ? 'Modification…' : 'Modifier mon mot de passe' }}
            </button>
          </div>
        </form>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, reactive, computed, onMounted } from 'vue';
import { useRouter } from 'vue-router';
import api from '../../services/api';
import { useAuthStore } from '../../stores/auth';
import { useToast } from '../../composables/useToast';
import AppIcon from '../../components/common/AppIcon.vue';

const auth = useAuthStore();
const router = useRouter();
const { toast } = useToast();

const loadingProfil = ref(true);
const savingProfil = ref(false);
const profilError = ref('');
const erreurs = reactive({ nom: '' });

const email = ref('');
const role = ref('');
const form = ref({ nom: '', prenom: '' });

const mdp = reactive({ actuel: '', nouveau: '', confirmation: '' });
const mdpErreur = ref('');
const savingMdp = ref(false);

const ROLE_LABELS = {
  SUPER_ADMIN: 'Super administrateur',
  ADMIN: 'Administrateur',
  DIRECTEUR: 'Directeur',
  COMMERCIAL: 'Commercial',
  COMPTABLE: 'Comptable',
  GESTIONNAIRE_STOCK: 'Gestionnaire de stock',
  CAISSIER: 'Caissier',
  PREPARATEUR: 'Préparateur',
  LIVREUR: 'Livreur',
  CLIENT: 'Client',
};
const roleLabel = computed(() => ROLE_LABELS[role.value] || role.value || '—');

function messageErreur(err, defaut) {
  const msg = err?.response?.data?.message;
  if (Array.isArray(msg)) return msg.join(' · ');
  return msg || defaut;
}

function appliquerProfil(data, remplirChamps = true) {
  const user = data?.user || {};
  email.value = user.email || auth.user?.email || '';
  role.value = user.role || auth.user?.role || '';
  if (remplirChamps) {
    form.value = { nom: user.nom || '', prenom: user.prenom || '' };
  }
}

async function chargerProfil() {
  loadingProfil.value = true;
  profilError.value = '';
  try {
    const { data } = await api.get('/auth/profile');
    appliquerProfil(data);
    if (data?.user) {
      auth.setUser({ nom: data.user.nom || '', prenom: data.user.prenom || '', email: data.user.email || auth.user?.email });
    }
  } catch (err) {
    profilError.value = messageErreur(err, 'Impossible de charger votre profil pour le moment.');
    form.value = { nom: auth.user?.nom || '', prenom: auth.user?.prenom || '' };
    email.value = auth.user?.email || '';
    role.value = auth.user?.role || '';
  } finally {
    loadingProfil.value = false;
  }
}

async function enregistrerProfil() {
  if (savingProfil.value) return;
  erreurs.nom = '';
  const nom = String(form.value.nom || '').trim();
  if (!nom) {
    erreurs.nom = 'Indiquez votre nom.';
    return;
  }
  savingProfil.value = true;
  profilError.value = '';
  try {
    const payload = { nom, prenom: String(form.value.prenom || '').trim() };
    const { data } = await api.patch('/auth/profile', payload);
    appliquerProfil(data, false);
    auth.setUser({ nom: data?.user?.nom || nom, prenom: data?.user?.prenom ?? payload.prenom });
    toast({ type: 'success', message: 'Vos informations ont été enregistrées.' });
  } catch (err) {
    const message = messageErreur(err, 'Erreur lors de l’enregistrement de vos informations.');
    profilError.value = message;
    toast({ type: 'danger', message });
  } finally {
    savingProfil.value = false;
  }
}

async function changerMotDePasse() {
  if (savingMdp.value) return;
  mdpErreur.value = '';
  if (!mdp.actuel) {
    mdpErreur.value = 'Saisissez votre mot de passe actuel.';
    return;
  }
  if (mdp.nouveau.length < 8) {
    mdpErreur.value = 'Le nouveau mot de passe doit contenir au moins 8 caractères.';
    return;
  }
  if (mdp.nouveau === mdp.actuel) {
    mdpErreur.value = 'Le nouveau mot de passe doit être différent de l’actuel.';
    return;
  }
  if (mdp.nouveau !== mdp.confirmation) {
    mdpErreur.value = 'Les deux mots de passe ne correspondent pas.';
    return;
  }
  savingMdp.value = true;
  try {
    await api.post('/auth/change-password', {
      ancienMotDePasse: mdp.actuel,
      nouveauMotDePasse: mdp.nouveau,
    });
    toast({
      type: 'success',
      message: 'Mot de passe modifié. Reconnectez-vous avec votre nouveau mot de passe.',
    });
    await auth.logout();
    router.push('/login');
  } catch (err) {
    const message = messageErreur(err, 'Impossible de modifier le mot de passe.');
    mdpErreur.value = message;
    toast({ type: 'danger', message });
  } finally {
    savingMdp.value = false;
  }
}

onMounted(chargerProfil);
</script>

<style scoped>
.account-page {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.account-grid {
  gap: 12px;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
}

.account-full {
  grid-column: 1 / -1;
}

.account-loading {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 18px 0;
  color: var(--c-text-muted, #94a3b8);
  font-size: 13.5px;
}

.account-spinner {
  width: 18px;
  height: 18px;
  border-radius: 50%;
  border: 2px solid rgba(61, 90, 254, 0.25);
  border-top-color: var(--c-primary, #3d5afe);
  animation: account-spin 0.8s linear infinite;
}

@keyframes account-spin {
  to { transform: rotate(360deg); }
}

.account-note {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  margin: 14px 0 0;
  font-size: 12.5px;
  line-height: 1.5;
  color: var(--c-text-muted, #94a3b8);
}

.account-note :deep(.app-icon) {
  flex: none;
  margin-top: 1px;
}

.account-actions {
  display: flex;
  justify-content: flex-end;
  margin-top: 16px;
}

@media (max-width: 520px) {
  .account-actions .btn {
    width: 100%;
    justify-content: center;
  }
}
</style>
