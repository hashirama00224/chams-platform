<template>
  <!-- Android / Chrome / Edge : petite invite native en bas de l'écran -->
  <div
    v-if="visible && mode === 'android'"
    class="install-prompt"
    role="region"
    aria-label="Installer l'application"
  >
    <div class="install-prompt-icon" aria-hidden="true">
      <AppIcon name="download" :size="18" />
    </div>
    <div class="install-prompt-text">
      <strong>Installer Chams</strong>
      <span>Accès rapide depuis l’écran d’accueil, même hors ligne.</span>
    </div>
    <button
      type="button"
      class="btn btn-primary btn-sm install-prompt-action"
      @click="requestInstall"
    >
      Installer
    </button>
    <button
      type="button"
      class="install-prompt-close"
      aria-label="Plus tard"
      title="Plus tard"
      @click="dismissInstallPrompt"
    >
      <AppIcon name="x" :size="15" />
    </button>
  </div>

  <!-- Guide d'installation : iOS (Safari), menu du navigateur, ou déjà installée -->
  <div
    v-else-if="visible"
    class="modal-overlay show install-overlay"
    role="presentation"
    @click.self="dismissInstallPrompt"
  >
    <div
      class="modal install-modal"
      role="dialog"
      aria-modal="true"
      aria-labelledby="install-title"
    >
      <div class="modal-head">
        <h3 id="install-title">
          <AppIcon :name="mode === 'installed' ? 'check-circle' : 'download'" :size="18" />
          {{ titre }}
        </h3>
        <button type="button" class="close-btn" aria-label="Fermer" @click="dismissInstallPrompt">
          <AppIcon name="x" :size="16" />
        </button>
      </div>

      <div class="modal-body install-body">
        <!-- Déjà installée -->
        <template v-if="mode === 'installed'">
          <p class="install-lead">Chams est déjà installée sur cet appareil.</p>
          <p class="install-note">
            Ouvrez l’application depuis son icône <strong>Chams</strong> sur l’écran d’accueil :
            elle se lance en plein écran, sans barre d’adresse.
          </p>
        </template>

        <!-- iPhone / iPad : guide Safari -->
        <template v-else-if="mode === 'ios'">
          <div v-if="isInApp" class="alert alert-rouge install-alert">
            <AppIcon name="alert-triangle" :size="18" />
            <div>
              Vous êtes dans le navigateur intégré d’une application (WhatsApp, Facebook,
              Instagram…). L’installation y est impossible : ouvrez d’abord cette page dans
              <strong>Safari</strong>.
            </div>
          </div>
          <div v-else-if="iosBrowser !== 'safari'" class="alert install-alert">
            <AppIcon name="info" :size="18" />
            <div>
              Vous utilisez {{ navigateurIos }} sur iPhone/iPad. Pour une installation fiable,
              ouvrez cette page dans <strong>Safari</strong>.
            </div>
          </div>

          <p class="install-lead">
            Sur iPhone et iPad, l’application s’ajoute à l’écran d’accueil depuis
            <strong>Safari</strong>, en 4 étapes :
          </p>

          <ol class="install-steps">
            <li>
              <span class="step-num">1</span>
              <div>
                <strong>Ouvrez cette page dans Safari.</strong> Si vous êtes dans WhatsApp,
                Facebook, Instagram ou Chrome, copiez le lien ci-dessous et collez-le dans Safari.
              </div>
            </li>
            <li>
              <span class="step-num">2</span>
              <div>
                Touchez l’icône <strong>Partager</strong>
                <AppIcon name="upload" :size="14" /> en bas de l’écran (en haut à droite sur iPad).
              </div>
            </li>
            <li>
              <span class="step-num">3</span>
              <div>
                Faites défiler le menu et touchez <strong>« Sur l’écran d’accueil »</strong>
                (ou « Ajouter à l’écran d’accueil »).
              </div>
            </li>
            <li>
              <span class="step-num">4</span>
              <div>
                Touchez <strong>« Ajouter »</strong> en haut à droite : l’icône
                <strong>Chams</strong> apparaît sur votre écran d’accueil.
              </div>
            </li>
          </ol>

          <p class="install-note">
            <AppIcon name="info" :size="14" />
            <span>
              Si « Sur l’écran d’accueil » n’apparaît pas : vérifiez que vous êtes bien dans
              Safari (pas en navigation privée), puis rechargez la page.
            </span>
          </p>

          <button type="button" class="btn btn-ghost btn-sm install-copy" @click="copyLink">
            <AppIcon :name="copied ? 'check' : 'clipboard'" :size="14" />
            {{ copied ? 'Lien copié !' : 'Copier le lien de l’application' }}
          </button>
        </template>

        <!-- Android / ordinateur sans invite native -->
        <template v-else>
          <div v-if="isInApp" class="alert alert-rouge install-alert">
            <AppIcon name="alert-triangle" :size="18" />
            <div>
              Vous êtes dans le navigateur intégré d’une application. Pour installer Chams,
              ouvrez cette page dans votre navigateur habituel (Chrome, Edge, Firefox…).
            </div>
          </div>

          <p class="install-lead">
            Ajoutez Chams à votre écran d’accueil depuis le menu du navigateur :
          </p>

          <ol class="install-steps">
            <li>
              <span class="step-num">1</span>
              <div>
                Ouvrez le menu du navigateur (<AppIcon name="more-vertical" :size="14" /> en haut
                à droite).
              </div>
            </li>
            <li>
              <span class="step-num">2</span>
              <div>
                Touchez <strong>« Installer l’application »</strong> ou
                <strong>« Ajouter à l’écran d’accueil »</strong>.
              </div>
            </li>
            <li>
              <span class="step-num">3</span>
              <div>Confirmez avec <strong>« Installer »</strong> ou <strong>« Ajouter »</strong>.</div>
            </li>
          </ol>

          <button type="button" class="btn btn-ghost btn-sm install-copy" @click="copyLink">
            <AppIcon :name="copied ? 'check' : 'clipboard'" :size="14" />
            {{ copied ? 'Lien copié !' : 'Copier le lien de l’application' }}
          </button>
        </template>
      </div>

      <div class="modal-foot">
        <button type="button" class="btn btn-primary" @click="dismissInstallPrompt">
          {{ mode === 'installed' ? 'Fermer' : 'J’ai compris' }}
        </button>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onBeforeUnmount } from 'vue';
import AppIcon from './common/AppIcon.vue';
import { usePwaInstall } from '../composables/usePwaInstall';

const { visible, mode, isInApp, iosBrowser, requestInstall, dismissInstallPrompt } =
  usePwaInstall();

const copied = ref(false);
let copiedTimer = null;

const navigateurIos = computed(() => {
  const noms = {
    chrome: 'Chrome',
    firefox: 'Firefox',
    edge: 'Edge',
    opera: 'Opera',
    other: 'un autre navigateur',
  };
  return noms[iosBrowser.value] || 'un autre navigateur';
});

const titre = computed(() => {
  if (mode.value === 'installed') return 'Chams est installée';
  if (mode.value === 'ios') return 'Installer Chams sur iPhone / iPad';
  return 'Installer l’application';
});

async function copyLink() {
  const url = `${window.location.origin}/`;
  let ok = false;
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(url);
      ok = true;
    }
  } catch {
    ok = false;
  }
  if (!ok) {
    // Repli pour les navigateurs intégrés / anciens Safari.
    try {
      const el = document.createElement('textarea');
      el.value = url;
      el.setAttribute('readonly', '');
      el.style.position = 'fixed';
      el.style.opacity = '0';
      document.body.appendChild(el);
      el.select();
      el.setSelectionRange(0, url.length);
      ok = document.execCommand('copy');
      document.body.removeChild(el);
    } catch {
      ok = false;
    }
  }
  if (ok) {
    copied.value = true;
    if (copiedTimer) clearTimeout(copiedTimer);
    copiedTimer = setTimeout(() => {
      copied.value = false;
    }, 2500);
  }
}

function handleKeydown(event) {
  if (event.key === 'Escape' && visible.value) dismissInstallPrompt();
}

onMounted(() => window.addEventListener('keydown', handleKeydown));
onBeforeUnmount(() => {
  window.removeEventListener('keydown', handleKeydown);
  if (copiedTimer) clearTimeout(copiedTimer);
});
</script>

<style scoped>
/* ---------- Bandeau Android (invite native) ---------- */
.install-prompt {
  position: fixed;
  left: max(var(--sp-4), env(safe-area-inset-left, 0px));
  bottom: max(var(--sp-4), env(safe-area-inset-bottom, 0px));
  z-index: 130;
  display: flex;
  align-items: center;
  gap: 10px;
  max-width: min(380px, calc(100vw - 32px));
  padding: 10px 12px;
  border-radius: var(--r-lg);
  border: 1px solid var(--glass-border-strong);
  background: rgba(20, 28, 92, 0.92);
  backdrop-filter: blur(var(--glass-blur));
  -webkit-backdrop-filter: blur(var(--glass-blur));
  box-shadow: var(--shadow-lg);
  color: var(--c-text);
}

.install-prompt-icon {
  flex: 0 0 auto;
  width: 36px;
  height: 36px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: var(--r-sm);
  background: var(--c-accent-soft);
  color: var(--c-accent-2);
}

.install-prompt-text {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
  font-size: var(--fs-sm);
  line-height: 1.35;
  color: var(--c-text-muted);
}

.install-prompt-text strong {
  font-size: var(--fs-md);
  font-weight: 700;
  color: var(--c-text);
}

.install-prompt-action {
  flex: 0 0 auto;
}

.install-prompt-close {
  flex: 0 0 auto;
  width: 32px;
  height: 32px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border: 0;
  border-radius: var(--r-sm);
  background: transparent;
  color: var(--c-text-muted);
  cursor: pointer;
}

.install-prompt-close:hover {
  color: var(--c-text);
  background: var(--glass-hover);
}

/* ---------- Guide d'installation (modale) ---------- */
.install-overlay {
  padding: max(16px, env(safe-area-inset-top, 0px)) 12px
    max(16px, env(safe-area-inset-bottom, 0px));
}

.install-modal {
  width: min(540px, 100%);
}

.install-body {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.install-lead {
  margin: 0;
  font-size: var(--fs-md);
  line-height: 1.5;
  color: var(--c-text);
}

.install-lead strong {
  color: var(--c-heading);
}

.install-note {
  margin: 0;
  display: flex;
  align-items: flex-start;
  gap: 6px;
  font-size: var(--fs-sm);
  line-height: 1.5;
  color: var(--c-text-muted);
}

.install-note :deep(.app-icon) {
  flex: 0 0 auto;
  margin-top: 3px;
  color: var(--c-accent-2);
}

.install-alert {
  margin: 0;
  align-items: flex-start;
  font-size: var(--fs-sm);
  line-height: 1.45;
}

.install-alert :deep(.app-icon) {
  flex: 0 0 auto;
  margin-top: 2px;
}

.install-steps {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.install-steps li {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  padding: 10px 12px;
  border-radius: var(--r-md);
  border: 1px solid var(--glass-border);
  background: var(--glass);
  font-size: var(--fs-sm);
  line-height: 1.5;
  color: var(--c-text-muted);
}

.install-steps li strong {
  color: var(--c-text);
}

.install-steps :deep(.app-icon) {
  vertical-align: -2px;
  color: var(--c-accent-2);
}

.step-num {
  flex: 0 0 auto;
  width: 24px;
  height: 24px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  background: var(--c-accent);
  color: #ffffff;
  font-weight: 700;
  font-size: var(--fs-sm);
}

.install-copy {
  align-self: flex-start;
}

@media (max-width: 600px) {
  .install-prompt {
    left: max(12px, env(safe-area-inset-left, 0px));
    right: max(12px, env(safe-area-inset-right, 0px));
    bottom: max(12px, env(safe-area-inset-bottom, 0px));
    max-width: none;
  }
}

@media (max-width: 380px) {
  .install-prompt {
    flex-wrap: wrap;
  }
  .install-prompt-text {
    flex: 1 1 140px;
  }
  .install-prompt-action {
    width: 100%;
    justify-content: center;
  }
}
</style>
