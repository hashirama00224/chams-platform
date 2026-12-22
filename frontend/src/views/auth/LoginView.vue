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

      <!-- Formulaire -->
      <form @submit.prevent="handleLogin" class="login-form">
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

      <div class="login-footer">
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

const auth = useAuthStore();
const router = useRouter();
const { toast } = useToast();

const email = ref('');
const password = ref('');
const showPassword = ref(false);
const capsLock = ref(false);
const mounted = ref(false);

function checkCapsLock(event) {
  capsLock.value = !!event.getModifierState?.('CapsLock');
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
</style>
