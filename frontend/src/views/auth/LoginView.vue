<template>
  <div class="login-page">
    <!-- Arrière-plan avec image -->
    <div class="login-bg" style="background-image: url('/fond-1.jpg'); background-size: cover; background-position: center; background-repeat: no-repeat;">
      <div class="login-bg-overlay"></div>
    </div>

    <!-- Carte de connexion -->
    <div class="login-card" :class="{ 'login-card-visible': mounted }">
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
            <span class="login-input-icon">✉️</span>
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
            <span class="login-input-icon">🔒</span>
            <input
              v-model="password"
              type="password"
              required
              class="login-input"
              placeholder="Mot de passe"
              autocomplete="current-password"
            />
          </div>
        </div>

        <div v-if="auth.error" class="login-error">
          <span>⚠️</span> {{ auth.error }}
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
        <router-link to="/register" class="login-link">Créer un compte →</router-link>
      </div>
    </div>

    <div class="login-version">v2.0 • Abidjan 2025</div>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue';
import { useRouter } from 'vue-router';
import { useAuthStore } from '../../stores/auth';

const auth = useAuthStore();
const router = useRouter();

const email = ref('');
const password = ref('');
const tenantId = ref('a5ad29c1-70e3-4cd8-b543-fe057b5ce9ec');
const mounted = ref(false);

onMounted(() => {
  setTimeout(() => { mounted.value = true; }, 50);
});

async function handleLogin() {
  try {
    await auth.login(email.value, password.value, tenantId.value);
    // Rediriger vers l'admin si l'utilisateur est admin
    if (auth.isAdmin) {
      router.push('/admin');
    } else {
      router.push('/dashboard');
    }
  } catch {
    // Erreur déjà dans auth.error
  }
}
</script>

<style scoped>
@import '../../styles/login.css';

/* Overrides pour une carte plus compacte et arrondie */
.login-card {
  max-width: 380px;
  border-radius: 28px;
  padding: 0;
}

.login-card-header {
  padding: 28px 32px 20px;
  border-bottom: none;
  background: transparent;
}

.login-logo-ring {
  width: 100px;
  height: 100px;
  margin: 0 auto 16px;
  border-radius: 50%;
  background: linear-gradient(135deg, #F9A825, #FF8F00, #E65100);
  padding: 4px;
  animation: ringPulse 2s ease-in-out infinite;
  box-shadow: 0 8px 32px rgba(249, 168, 37, 0.4);
}

@keyframes ringPulse {
  0%, 100% { box-shadow: 0 0 0 0 rgba(249, 168, 37, 0.4); transform: scale(1); }
  50% { box-shadow: 0 0 0 8px rgba(249, 168, 37, 0); transform: scale(1.02); }
}

.login-logo {
  width: 100%;
  height: 100%;
  border-radius: 50%;
  background: linear-gradient(135deg, #0D47A1, #1565C0);
  display: flex;
  align-items: center;
  justify-content: center;
}

.login-logo-text {
  font-size: 22px;
  font-weight: 900;
  color: #F9A825;
  letter-spacing: 2px;
}

.login-title {
  font-size: 24px;
  font-weight: 900;
  color: #0D47A1;
  margin: 0 0 2px;
  letter-spacing: 3px;
}

.login-subtitle {
  font-size: 13px;
  color: #546E7A;
  margin: 0;
  font-weight: 600;
  letter-spacing: 1px;
}

.login-tagline {
  font-size: 11px;
  color: #90A4AE;
  margin-top: 8px;
  text-transform: uppercase;
  letter-spacing: 1.5px;
}

.login-divider {
  display: none;
}

.login-form {
  padding: 20px 32px 24px;
  gap: 14px;
}

.login-footer {
  padding: 12px 32px 20px;
  border-top: none;
  text-align: center;
}

.login-version {
  position: absolute;
  bottom: 12px;
  left: 50%;
  transform: translateX(-50%);
  background: transparent;
  color: rgba(255, 255, 255, 0.5);
  font-size: 10px;
}

/* Orbes animés en arrière-plan */
.login-bg-orb {
  position: absolute;
  border-radius: 50%;
  filter: blur(60px);
  opacity: 0.4;
  animation: orbFloat 6s ease-in-out infinite;
}

.login-bg-orb-1 {
  width: 300px;
  height: 300px;
  background: #F9A825;
  top: -50px;
  right: -50px;
  animation-delay: 0s;
}

.login-bg-orb-2 {
  width: 250px;
  height: 250px;
  background: #FF7043;
  bottom: -80px;
  left: -60px;
  animation-delay: 2s;
}

.login-bg-orb-3 {
  width: 200px;
  height: 200px;
  background: #FF8F00;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  animation-delay: 4s;
  opacity: 0.2;
}

@keyframes orbFloat {
  0%, 100% { transform: translate(0, 0) scale(1); }
  33% { transform: translate(20px, -20px) scale(1.05); }
  66% { transform: translate(-15px, 15px) scale(0.95); }
}

.login-bg-grid {
  position: absolute;
  inset: 0;
  background-image:
    radial-gradient(circle at 1px 1px, rgba(255,255,255,0.08) 1px, transparent 0);
  background-size: 40px 40px;
  opacity: 0.5;
}

/* Override bg pulse */
.login-bg::before {
  display: none;
}

@media (max-width: 480px) {
  .login-card {
    max-width: calc(100% - 24px);
    margin: 12px;
    border-radius: 24px;
  }
  .login-card-header {
    padding: 20px 16px 12px;
  }
  .login-form {
    padding: 16px 20px 20px;
  }
  .login-logo-ring {
    width: 56px;
    height: 56px;
  }
  .login-logo-text {
    font-size: 18px;
  }
  .login-title {
    font-size: 20px;
  }
}
</style>
