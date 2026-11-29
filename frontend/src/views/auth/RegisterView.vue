<template>
  <div class="login-page">
    <div class="login-bg" style="background-image: url('/fond-1.jpg'); background-size: cover; background-position: center; background-repeat: no-repeat;">
      <div class="login-bg-overlay"></div>
    </div>

    <div class="login-card" :class="{ 'login-card-visible': mounted }">
      <div class="login-header" style="text-align:center;">
        <div class="login-logo-ring" style="margin:0 auto 16px; width:100px; height:100px; padding:4px;">
          <div class="login-logo" style="overflow:hidden;">
            <img src="/chams-logo1.jpg" alt="Chams Logo" style="width:100%;height:100%;object-fit:cover;border-radius:50%;" />
          </div>
        </div>
        <h1 class="login-title" style="text-align:center;">INSCRIPTION</h1>
        <p class="login-subtitle" style="text-align:center;">Créer un compte client</p>
      </div>

      <form @submit.prevent="handleRegister" class="login-form">
        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px;">
          <div class="login-field">
            <div class="login-input-wrapper">
              <input v-model="prenom" type="text" required class="login-input" style="padding-left: 12px;" placeholder="Prénom" />
            </div>
          </div>
          <div class="login-field">
            <div class="login-input-wrapper">
              <input v-model="nom" type="text" required class="login-input" style="padding-left: 12px;" placeholder="Nom" />
            </div>
          </div>
        </div>

        <div class="login-field">
          <div class="login-input-wrapper">
            <span class="login-input-icon">✉️</span>
            <input v-model="email" type="email" required class="login-input" placeholder="Adresse email" />
          </div>
        </div>

        <div class="login-field">
          <div class="login-input-wrapper">
            <span class="login-input-icon">🔒</span>
            <input v-model="password" type="password" required minlength="8" class="login-input" placeholder="Min. 8 caractères" />
          </div>
        </div>

        <div v-if="auth.error" class="login-error">
          <span>⚠️</span> {{ auth.error }}
        </div>
        <div v-if="success" class="login-success">
          <span>✅</span> {{ success }}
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
import '../../styles/login.css';

const auth = useAuthStore();
const router = useRouter();

const tenantId = ref('a5ad29c1-70e3-4cd8-b543-fe057b5ce9ec');
const prenom = ref('');
const nom = ref('');
const email = ref('');
const password = ref('');
const success = ref('');
const mounted = ref(false);

onMounted(() => {
  setTimeout(() => { mounted.value = true; }, 50);
});

async function handleRegister() {
  try {
    await auth.register({
      tenantId: tenantId.value,
      email: email.value,
      password: password.value,
      nom: nom.value,
      prenom: prenom.value,
      role: 'CLIENT',
    });
    success.value = 'Inscription réussie ! Redirection...';
    setTimeout(() => router.push('/login'), 2000);
  } catch {
    // Erreur dans auth.error
  }
}
</script>

<style scoped>
.login-success {
  background: #E8F5E9;
  color: #2E7D32;
  padding: 10px 14px;
  border-radius: 8px;
  font-size: 13px;
  border-left: 4px solid #2E7D32;
  display: flex;
  align-items: center;
  gap: 8px;
}
</style>
