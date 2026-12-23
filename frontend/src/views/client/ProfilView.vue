<template>
  <div class="profile-page">
    <div class="panel" style="max-width:720px;">
      <div class="panel-head">
        <h3><AppIcon name="user" :size="16" /> Informations personnelles</h3>
      </div>
      <div class="panel-body">
        <div v-if="loadingProfil" class="profile-loading">
          <span class="profile-spinner" aria-hidden="true"></span> Chargement de votre profil…
        </div>
        <template v-else>
          <div v-if="profilError" class="alert alert-rouge" role="alert" style="margin-bottom:14px;">
            <AppIcon name="alert-triangle" :size="16" />
            <span>{{ profilError }}</span>
          </div>
          <form @submit.prevent="enregistrerProfil" novalidate>
            <div class="form-grid profile-grid">
              <div class="form-group">
                <label for="profil-email">Email</label>
                <input id="profil-email" :value="email" type="email" disabled />
              </div>
              <div class="form-group">
                <label for="profil-role">Rôle</label>
                <input id="profil-role" :value="roleLabel" disabled />
              </div>
              <div class="form-group" :class="{ 'has-error': erreurs.nom }">
                <label for="profil-nom">Nom *</label>
                <input
                  id="profil-nom"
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
                <label for="profil-prenom">Prénom</label>
                <input
                  id="profil-prenom"
                  v-model="form.prenom"
                  type="text"
                  maxlength="120"
                  autocomplete="given-name"
                />
              </div>

              <template v-if="estClient">
                <div class="form-group" :class="{ 'has-error': erreurs.tel }">
                  <label for="profil-tel">Téléphone</label>
                  <input
                    id="profil-tel"
                    v-model="form.tel"
                    type="tel"
                    inputmode="tel"
                    maxlength="30"
                    placeholder="Ex. 07 00 00 00 00"
                    autocomplete="tel"
                    :aria-invalid="erreurs.tel ? 'true' : 'false'"
                    @input="erreurs.tel = ''"
                  />
                  <span v-if="erreurs.tel" class="field-error">
                    <AppIcon name="alert-triangle" :size="13" /> {{ erreurs.tel }}
                  </span>
                </div>
                <div class="form-group">
                  <label for="profil-commune">Commune</label>
                  <input
                    id="profil-commune"
                    v-model="form.commune"
                    type="text"
                    maxlength="120"
                    placeholder="Ex. Cocody"
                    autocomplete="address-level2"
                  />
                </div>
                <div class="form-group profile-full">
                  <label for="profil-adresse">Adresse</label>
                  <input
                    id="profil-adresse"
                    v-model="form.adresse"
                    type="text"
                    maxlength="255"
                    placeholder="Ex. Rue des Jardins, carrefour…"
                    autocomplete="street-address"
                  />
                </div>
                <div class="form-group profile-full">
                  <label for="profil-quartier">Quartier</label>
                  <input
                    id="profil-quartier"
                    v-model="form.quartier"
                    type="text"
                    maxlength="120"
                    placeholder="Ex. Angré 8e tranche"
                  />
                </div>
              </template>
            </div>

            <p class="profile-note">
              <AppIcon name="shield" :size="14" />
              <span>
                Votre email et votre rôle ne peuvent pas être modifiés ici.
                <template v-if="estClient"> Votre adresse et votre téléphone sont réutilisés pour vos livraisons.</template>
              </span>
            </p>

            <div class="profile-actions">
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
          <div class="form-grid profile-grid">
            <div class="form-group profile-full">
              <label for="mdp-actuel">Mot de passe actuel *</label>
              <input
                id="mdp-actuel"
                v-model="mdp.actuel"
                type="password"
                maxlength="128"
                autocomplete="current-password"
                placeholder="Votre mot de passe actuel"
              />
            </div>
            <div class="form-group">
              <label for="mdp-nouveau">Nouveau mot de passe *</label>
              <input
                id="mdp-nouveau"
                v-model="mdp.nouveau"
                type="password"
                maxlength="128"
                autocomplete="new-password"
                placeholder="8 caractères minimum"
              />
            </div>
            <div class="form-group">
              <label for="mdp-confirmation">Confirmer *</label>
              <input
                id="mdp-confirmation"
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

          <p class="profile-note">
            <AppIcon name="shield" :size="14" />
            <span>Après le changement, toutes vos sessions seront déconnectées : vous devrez vous reconnecter.</span>
          </p>

          <div class="profile-actions">
            <button type="submit" class="btn btn-primary" :disabled="savingMdp">
              <AppIcon :name="savingMdp ? 'clock' : 'lock'" :size="15" />
              {{ savingMdp ? 'Modification…' : 'Modifier mon mot de passe' }}
            </button>
          </div>
        </form>
      </div>
    </div>

    <div class="panel" style="max-width:720px;">
      <div class="panel-body profile-logout">
        <div>
          <strong>Fin de session</strong>
          <p>Déconnectez-vous de cet appareil en toute sécurité.</p>
        </div>
        <button type="button" class="btn btn-danger" @click="handleLogout">
          <AppIcon name="log-out" :size="15" /> Se déconnecter
        </button>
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

const auth = useAuthStore();
const router = useRouter();
const { toast } = useToast();

const loadingProfil = ref(true);
const savingProfil = ref(false);
const profilError = ref('');
const erreurs = reactive({ nom: '', tel: '' });

const email = ref('');
const role = ref('');
const clientId = ref('');

const form = ref({
  nom: '',
  prenom: '',
  tel: '',
  adresse: '',
  quartier: '',
  commune: '',
});

const mdp = reactive({ actuel: '', nouveau: '', confirmation: '' });
const mdpErreur = ref('');
const savingMdp = ref(false);

const estClient = computed(() => (role.value || auth.user?.role) === 'CLIENT');

const roleLabel = computed(() => {
  const labels = {
    SUPER_ADMIN: 'Super administrateur',
    ADMIN: 'Administrateur',
    DIRECTEUR: 'Directeur',
    COMMERCIAL: 'Commercial',
    CAISSIER: 'Caissier',
    GESTIONNAIRE_STOCK: 'Gestionnaire de stock',
    PREPARATEUR: 'Préparateur',
    LIVREUR: 'Livreur',
    COMPTABLE: 'Comptable',
    CLIENT: 'Client',
  };
  return labels[role.value] || role.value || '—';
});

function messageErreur(err, defaut) {
  const msg = err?.response?.data?.message;
  if (Array.isArray(msg)) return msg.join(' · ');
  return msg || defaut;
}

function appliquerProfil(data, remplirChamps = true) {
  const user = data?.user || {};
  const client = data?.client || null;
  email.value = user.email || auth.user?.email || '';
  role.value = user.role || auth.user?.role || '';
  clientId.value = client?.id || user.clientId || '';
  if (remplirChamps) {
    form.value = {
      nom: user.nom || '',
      prenom: user.prenom || '',
      tel: client?.tel || '',
      adresse: client?.adresse || '',
      quartier: client?.quartier || '',
      commune: client?.commune || '',
    };
  }
}

async function chargerProfil() {
  loadingProfil.value = true;
  profilError.value = '';
  try {
    const { data } = await api.get('/auth/profile');
    appliquerProfil(data);
    if (data?.user) {
      auth.setUser({ nom: data.user.nom || '', prenom: data.user.prenom || '' });
    }
  } catch (err) {
    profilError.value = messageErreur(
      err,
      'Impossible de charger votre profil pour le moment. Réessayez dans un instant.',
    );
    // Repli sur les informations déjà connues localement.
    form.value.nom = auth.user?.nom || '';
    form.value.prenom = auth.user?.prenom || '';
    email.value = auth.user?.email || '';
    role.value = auth.user?.role || '';
  } finally {
    loadingProfil.value = false;
  }
}

async function enregistrerProfil() {
  if (savingProfil.value) return;
  erreurs.nom = '';
  erreurs.tel = '';
  const nom = String(form.value.nom || '').trim();
  if (!nom) {
    erreurs.nom = 'Indiquez votre nom.';
    return;
  }
  const tel = String(form.value.tel || '').trim();
  if (estClient.value && tel && !/^[0-9+\s().-]*$/.test(tel)) {
    erreurs.tel = 'Numéro de téléphone invalide (chiffres, espaces, +, -, parenthèses).';
    return;
  }

  savingProfil.value = true;
  profilError.value = '';
  try {
    const payload = {
      nom,
      prenom: String(form.value.prenom || '').trim(),
    };
    if (estClient.value) {
      payload.tel = tel;
      payload.adresse = String(form.value.adresse || '').trim();
      payload.quartier = String(form.value.quartier || '').trim();
      payload.commune = String(form.value.commune || '').trim();
    }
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

async function handleLogout() {
  await auth.logout();
  router.push('/login');
}

onMounted(chargerProfil);
</script>

<style scoped>
.profile-page {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.profile-grid {
  gap: 12px;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
}

.profile-full {
  grid-column: 1 / -1;
}

.profile-loading {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 18px 0;
  color: var(--c-text-muted, #64748b);
  font-size: 13.5px;
}

.profile-spinner {
  width: 18px;
  height: 18px;
  border-radius: 50%;
  border: 2px solid rgba(61, 90, 254, 0.25);
  border-top-color: var(--c-primary, #3d5afe);
  animation: profile-spin 0.8s linear infinite;
}

@keyframes profile-spin {
  to { transform: rotate(360deg); }
}

.profile-note {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  margin: 14px 0 0;
  font-size: 12.5px;
  line-height: 1.5;
  color: var(--c-text-muted, #64748b);
}

.profile-note :deep(.app-icon) {
  flex: none;
  margin-top: 1px;
}

.profile-actions {
  display: flex;
  justify-content: flex-end;
  margin-top: 16px;
}

.profile-logout {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}

.profile-logout strong {
  display: block;
  margin-bottom: 2px;
}

.profile-logout p {
  margin: 0;
  font-size: 12.5px;
  color: var(--c-text-muted, #64748b);
}

@media (max-width: 520px) {
  .profile-actions .btn {
    width: 100%;
    justify-content: center;
  }
}
</style>
