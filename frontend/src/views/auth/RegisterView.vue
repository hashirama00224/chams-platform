<template>
  <div class="login-page">
    <div class="login-bg">
      <div class="login-bg-overlay"></div>
    </div>

    <div class="login-card" :class="{ 'login-card-visible': mounted }">
      <!-- Onglets segmentés (navigation uniquement) -->
      <nav class="auth-tabs" aria-label="Connexion ou inscription">
        <router-link to="/login" class="auth-tab" :class="{ 'is-active': $route.path === '/login' }">Connexion</router-link>
        <router-link to="/register" class="auth-tab" :class="{ 'is-active': $route.path === '/register' }">Inscription</router-link>
      </nav>

      <div class="login-header">
        <div class="login-logo-ring">
          <div class="login-logo" style="overflow:hidden;">
            <img src="/chams-logo1.jpg" alt="Chams Logo" style="width:100%;height:100%;object-fit:cover;border-radius:50%;" />
          </div>
        </div>
        <h1 class="login-title">INSCRIPTION</h1>
        <p class="login-subtitle">Créer un compte client</p>
      </div>

      <form @submit.prevent="handleRegister" class="login-form">
        <div class="auth-name-grid">
          <div class="login-field">
            <div class="login-input-wrapper">
              <input v-model="prenom" type="text" required class="login-input login-input--plain" placeholder="Prénom" autocomplete="given-name" />
            </div>
          </div>
          <div class="login-field">
            <div class="login-input-wrapper">
              <input v-model="nom" type="text" required class="login-input login-input--plain" placeholder="Nom" autocomplete="family-name" />
            </div>
          </div>
        </div>

        <div class="login-field">
          <div class="login-input-wrapper">
            <span class="login-input-icon"><AppIcon name="mail" :size="16" /></span>
            <input v-model="email" type="email" required class="login-input" placeholder="Adresse email" autocomplete="email" />
          </div>
        </div>

        <div class="login-field">
          <div class="login-input-wrapper">
            <span class="login-input-icon"><AppIcon name="lock" :size="16" /></span>
            <input
              v-model="password"
              :type="showPassword ? 'text' : 'password'"
              required
              minlength="8"
              class="login-input login-input--password"
              placeholder="Min. 8 caractères"
              autocomplete="new-password"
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
        <div v-if="success" class="login-success">
          <span><AppIcon name="check-circle" :size="16" /></span> {{ success }}
        </div>

        <button type="submit" :disabled="auth.loading" class="login-button" :class="{ 'login-button-loading': auth.loading }">
          <span v-if="!auth.loading" class="login-button-text">S'inscrire</span>
          <span v-else class="login-spinner"></span>
        </button>
      </form>

      <div class="login-footer">
        <router-link to="/login" class="login-link">← Se connecter</router-link>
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
import '../../styles/login.css';

const auth = useAuthStore();
const router = useRouter();
const { toast } = useToast();

const prenom = ref('');
const nom = ref('');
const email = ref('');
const password = ref('');
const showPassword = ref(false);
const capsLock = ref(false);
const success = ref('');
const mounted = ref(false);

function checkCapsLock(event) {
  capsLock.value = !!event.getModifierState?.('CapsLock');
}

onMounted(() => {
  setTimeout(() => { mounted.value = true; }, 50);
});

async function handleRegister() {
  try {
    await auth.register({
      email: email.value,
      motDePasse: password.value,
      nom: [prenom.value, nom.value].filter(Boolean).join(' ').trim(),
    });
    success.value = 'Inscription réussie ! Redirection...';
    toast({ type: 'success', message: 'Inscription réussie ! Redirection...' });
    setTimeout(() => router.push('/login'), 2000);
  } catch (err) {
    toast({ type: 'danger', message: err?.response?.data?.message || auth.error || 'Erreur lors de l’inscription.' });
  }
}
</script>

