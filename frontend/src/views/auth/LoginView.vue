<template>
  <div class="login-page">
    <!-- Arrière-plan avec image -->
    <div class="login-bg">
      <div class="login-bg-overlay"></div>
    </div>

    <!-- Carte de connexion -->
    <div class="login-card" :class="{ 'login-card-visible': mounted }">
      <!-- Onglets segmentés (navigation uniquement) -->
      <nav class="auth-tabs" aria-label="Connexion ou inscription">
        <router-link to="/login" class="auth-tab" :class="{ 'is-active': $route.path === '/login' }">Connexion</router-link>
        <router-link to="/register" class="auth-tab" :class="{ 'is-active': $route.path === '/register' }">Inscription</router-link>
      </nav>

      <!-- Header -->
      <div class="login-header" style="text-align:center;">
        <div class="login-logo-ring" style="margin:0 auto 16px;">
          <div class="login-logo" style="overflow:hidden;">
            <img src="/chams-logo1.jpg" alt="Chams Logo" style="width:100%;height:100%;object-fit:cover;border-radius:50%;" />
          </div>
        </div>
        <h1 class="login-title" style="text-align:center;">CHAMS ENTREPRISE GROUPS</h1>
        <p class="login-subtitle" style="text-align:center;">Société de distribution — Abidjan</p>
      </div>

      <!-- Formulaire de connexion -->
      <form v-if="mode === 'login'" @submit.prevent="handleLogin" class="login-form">
        <div class="login-field">
          <div class="login-input-wrapper">
            <span class="login-input-icon"><AppIcon name="mail" :size="16" /></span>
            <input
              v-model="email"
              type="email"
              required
              class="login-input"
              placeholder="Adresse email"
              autocomplete="email"
            />
          </div>
        </div>

        <div class="login-field">
          <div class="login-input-wrapper">
            <span class="login-input-icon"><AppIcon name="lock" :size="16" /></span>
            <input
              v-model="password"
              :type="showPassword ? 'text' : 'password'"
              required
              class="login-input login-input--password"
              placeholder="Mot de passe"
              autocomplete="current-password"
              @keydown="checkCapsLock"
              @keyup="checkCapsLock"
              @blur="capsLock = false"
            />
            <button
              type="button"
              class="login-input-toggle"
              :aria-label="showPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'"
              :aria-pressed="showPassword"
              :title="showPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'"
              @mousedown.prevent
              @click="showPassword = !showPassword"
            >
              <AppIcon :name="showPassword ? 'eye-off' : 'eye'" :size="18" />
            </button>
          </div>
          <span v-if="capsLock" class="login-caps">
            <AppIcon name="alert-triangle" :size="13" /> Verr. Maj est activée
          </span>
        </div>

        <div class="login-forgot-row">
          <button type="button" class="login-link" @click="ouvrirMotDePasseOublie">
            Mot de passe oublié ?
          </button>
        </div>

        <div v-if="auth.error" class="login-error">
          <span><AppIcon name="alert-triangle" :size="16" /></span> {{ auth.error }}
        </div>

        <button
          type="submit"
          :disabled="auth.loading"
          class="login-button"
        >
          <span v-if="!auth.loading" class="login-button-text">Se connecter</span>
          <span v-else class="login-spinner"></span>
        </button>
      </form>

      <!-- Mot de passe oublié : demande du code puis saisie du nouveau mot de passe -->
      <form v-else @submit.prevent="mode === 'forgot' ? demanderCode() : reinitialiserMotDePasse()" class="login-form">
        <div class="login-reset-head">
          <span class="login-reset-icon"><AppIcon :name="mode === 'forgot' ? 'key' : 'shield'" :size="20" /></span>
          <div>
            <strong>{{ mode === 'forgot' ? 'Mot de passe oublié' : 'Nouveau mot de passe' }}</strong>
            <p v-if="mode === 'forgot'">
              Saisissez l’adresse e-mail de votre compte : nous vous enverrons un code à 6 chiffres valable 15 minutes.
            </p>
            <p v-else>
              Saisissez le code reçu par e-mail puis choisissez votre nouveau mot de passe (8 caractères minimum).
            </p>
          </div>
        </div>

        <div v-if="mode === 'forgot'" class="login-field">
          <div class="login-input-wrapper">
            <span class="login-input-icon"><AppIcon name="mail" :size="16" /></span>
            <input
              v-model="resetEmail"
              type="email"
              required
              class="login-input"
              placeholder="Adresse email du compte"
              autocomplete="email"
            />
          </div>
        </div>

        <template v-else>
          <p v-if="resetMessage" class="login-reset-info">
            <AppIcon name="check-circle" :size="14" /> {{ resetMessage }}
          </p>
          <div v-if="devCode" class="login-reset-dev">
            <strong>Mode développement :</strong> code de vérification
            <span class="login-reset-devcode">{{ devCode }}</span>
          </div>

          <div class="login-field">
            <div class="login-input-wrapper">
              <span class="login-input-icon"><AppIcon name="key" :size="16" /></span>
              <input
                v-model="resetCode"
                type="text"
                required
                inputmode="numeric"
                pattern="[0-9]{6}"
                maxlength="6"
                class="login-input"
                placeholder="Code à 6 chiffres"
                autocomplete="one-time-code"
              />
            </div>
          </div>

          <div class="login-field">
            <div class="login-input-wrapper">
              <span class="login-input-icon"><AppIcon name="lock" :size="16" /></span>
              <input
                v-model="nouveauMotDePasse"
                :type="showPassword ? 'text' : 'password'"
                required
                minlength="8"
                class="login-input login-input--password"
                placeholder="Nouveau mot de passe (8 caractères min.)"
                autocomplete="new-password"
              />
              <button
                type="button"
                class="login-input-toggle"
                :aria-label="showPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'"
                :aria-pressed="showPassword"
                @mousedown.prevent
                @click="showPassword = !showPassword"
              >
                <AppIcon :name="showPassword ? 'eye-off' : 'eye'" :size="18" />
              </button>
            </div>
          </div>

          <div class="login-field">
            <div class="login-input-wrapper">
              <span class="login-input-icon"><AppIcon name="lock" :size="16" /></span>
              <input
                v-model="confirmationMotDePasse"
                :type="showPassword ? 'text' : 'password'"
                required
                minlength="8"
                class="login-input"
                placeholder="Confirmer le nouveau mot de passe"
                autocomplete="new-password"
              />
            </div>
          </div>
        </template>

        <div v-if="resetError" class="login-error" role="alert">
          <span><AppIcon name="alert-triangle" :size="16" /></span> {{ resetError }}
        </div>

        <button type="submit" :disabled="resetLoading" class="login-button">
          <span v-if="!resetLoading" class="login-button-text">
            {{ mode === 'forgot' ? 'Recevoir le code' : 'Réinitialiser le mot de passe' }}
          </span>
          <span v-else class="login-spinner"></span>
        </button>

        <div class="login-forgot-row" style="justify-content:space-between;">
          <button v-if="mode === 'reset'" type="button" class="login-link" :disabled="resetLoading" @click="retourDemandeCode">
            <AppIcon name="arrow-left" :size="13" /> Modifier l’adresse
          </button>
          <span v-else></span>
          <button type="button" class="login-link" :disabled="resetLoading" @click="retourConnexion">
            Retour à la connexion
          </button>
        </div>
      </form>

      <div v-if="mode === 'login'" class="login-footer">
        <p class="login-hint">Utilisez l'onglet <strong>Inscription</strong> pour créer un compte.</p>
      </div>
    </div>

    <div class="login-version">v2.0 • Abidjan 2025</div>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue';
import { useRouter } from 'vue-router';
import { useAuthStore } from '../../stores/auth';
import { useToast } from '../../composables/useToast';
import api from '../../services/api';

const auth = useAuthStore();
const router = useRouter();
const { toast } = useToast();

const mode = ref('login');
const email = ref('');
const password = ref('');
const showPassword = ref(false);
const capsLock = ref(false);
const mounted = ref(false);

const resetEmail = ref('');
const resetCode = ref('');
const nouveauMotDePasse = ref('');
const confirmationMotDePasse = ref('');
const resetMessage = ref('');
const resetError = ref('');
const resetLoading = ref(false);
const devCode = ref('');

function checkCapsLock(event) {
  capsLock.value = !!event.getModifierState?.('CapsLock');
}

function messageErreur(err, defaut) {
  const msg = err?.response?.data?.message;
  if (Array.isArray(msg)) return msg.join(' · ');
  return msg || defaut;
}

function ouvrirMotDePasseOublie() {
  resetEmail.value = email.value || '';
  resetCode.value = '';
  nouveauMotDePasse.value = '';
  confirmationMotDePasse.value = '';
  resetMessage.value = '';
  resetError.value = '';
  devCode.value = '';
  mode.value = 'forgot';
}

function retourConnexion() {
  resetError.value = '';
  resetMessage.value = '';
  mode.value = 'login';
}

function retourDemandeCode() {
  resetError.value = '';
  mode.value = 'forgot';
}

async function demanderCode() {
  if (resetLoading.value) return;
  resetError.value = '';
  resetMessage.value = '';
  devCode.value = '';
  resetLoading.value = true;
  try {
    const { data } = await api.post('/auth/forgot-password', {
      email: String(resetEmail.value || '').trim(),
    });
    resetMessage.value = data?.message || 'Si un compte existe avec cet e-mail, un code vient d’être envoyé.';
    devCode.value = data?.devCode || '';
    if (data?.devCode) resetCode.value = data.devCode;
    mode.value = 'reset';
    toast({ type: 'success', message: 'Demande envoyée. Consultez votre boîte e-mail.' });
  } catch (err) {
    resetError.value = messageErreur(err, 'Impossible d’envoyer le code de réinitialisation.');
  } finally {
    resetLoading.value = false;
  }
}

async function reinitialiserMotDePasse() {
  if (resetLoading.value) return;
  resetError.value = '';
  if (nouveauMotDePasse.value.length < 8) {
    resetError.value = 'Le nouveau mot de passe doit contenir au moins 8 caractères.';
    return;
  }
  if (nouveauMotDePasse.value !== confirmationMotDePasse.value) {
    resetError.value = 'Les deux mots de passe ne correspondent pas.';
    return;
  }
  resetLoading.value = true;
  try {
    await api.post('/auth/reset-password', {
      email: String(resetEmail.value || '').trim(),
      code: String(resetCode.value || '').trim(),
      nouveauMotDePasse: nouveauMotDePasse.value,
    });
    email.value = String(resetEmail.value || '').trim();
    password.value = '';
    resetCode.value = '';
    nouveauMotDePasse.value = '';
    confirmationMotDePasse.value = '';
    devCode.value = '';
    resetMessage.value = '';
    mode.value = 'login';
    toast({
      type: 'success',
      message: 'Mot de passe modifié. Connectez-vous avec votre nouveau mot de passe.',
    });
  } catch (err) {
    resetError.value = messageErreur(err, 'Code invalide ou expiré. Demandez un nouveau code.');
  } finally {
    resetLoading.value = false;
  }
}

onMounted(() => {
  setTimeout(() => { mounted.value = true; }, 50);
});

async function handleLogin() {
  try {
    await auth.login(email.value, password.value);
    // Redirection adaptée au rôle (admin, commercial, livreur, client…)
    toast({ type: 'success', message: 'Connexion réussie.' });
    router.push(auth.homePath);
  } catch (err) {
    toast({ type: 'danger', message: auth.error || err?.response?.data?.message || 'Erreur de connexion.' });
  }
}
</script>

<style scoped>
@import '../../styles/login.css';

/* Carte compacte ; le reste vient de styles/login.css */
.login-card {
  max-width: 440px;
  padding: 0;
}

.login-forgot-row {
  display: flex;
  justify-content: flex-end;
  margin: -4px 0 12px;
}

.login-link {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 4px 2px;
  border: none;
  background: none;
  color: var(--c-primary, #3d5afe);
  font: inherit;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  border-radius: 6px;
}

.login-link:hover:not(:disabled) {
  text-decoration: underline;
}

.login-link:focus-visible {
  outline: 2px solid var(--c-primary, #3d5afe);
  outline-offset: 2px;
}

.login-link:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.login-reset-head {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  margin-bottom: 14px;
}

.login-reset-head strong {
  display: block;
  font-size: 15px;
  margin-bottom: 3px;
}

.login-reset-head p {
  margin: 0;
  font-size: 13px;
  line-height: 1.45;
  color: var(--c-text-muted, #64748b);
}

.login-reset-icon {
  flex: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 38px;
  height: 38px;
  border-radius: 12px;
  background: rgba(61, 90, 254, 0.12);
  color: var(--c-primary, #3d5afe);
}

.login-reset-info {
  display: flex;
  align-items: flex-start;
  gap: 6px;
  margin: 0 0 12px;
  padding: 9px 11px;
  border-radius: 10px;
  background: rgba(16, 185, 129, 0.1);
  color: var(--c-text, #0f172a);
  font-size: 12.5px;
  line-height: 1.45;
}

.login-reset-dev {
  margin-bottom: 12px;
  padding: 9px 11px;
  border-radius: 10px;
  background: rgba(245, 158, 11, 0.12);
  font-size: 12.5px;
  line-height: 1.45;
}

.login-reset-devcode {
  display: inline-block;
  margin-left: 4px;
  padding: 1px 8px;
  border-radius: 6px;
  background: rgba(15, 23, 42, 0.08);
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 14px;
  font-weight: 700;
  letter-spacing: 2px;
}
</style>
