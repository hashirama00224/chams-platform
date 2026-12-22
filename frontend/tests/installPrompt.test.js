import { describe, it, expect, vi, beforeEach } from 'vitest';
import { mount, flushPromises } from '@vue/test-utils';

const UA_IPHONE_SAFARI =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1';
const UA_IPHONE_WHATSAPP =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 WhatsApp/2.24.12';

function setNavigator(userAgent) {
  Object.defineProperty(navigator, 'userAgent', { value: userAgent, configurable: true });
  Object.defineProperty(navigator, 'platform', { value: 'iPhone', configurable: true });
  Object.defineProperty(navigator, 'maxTouchPoints', { value: 5, configurable: true });
}

async function mountPrompt() {
  vi.resetModules();
  localStorage.clear();
  const { default: InstallPwaPrompt } = await import('../src/components/InstallPwaPrompt.vue');
  const wrapper = mount(InstallPwaPrompt);
  await flushPromises();
  return wrapper;
}

describe('InstallPwaPrompt — guide iOS', () => {
  beforeEach(() => {
    delete navigator.standalone;
  });

  it('affiche automatiquement les 4 étapes Safari sur iPhone', async () => {
    setNavigator(UA_IPHONE_SAFARI);
    const wrapper = await mountPrompt();

    expect(wrapper.find('.install-modal').exists()).toBe(true);
    expect(wrapper.text()).toContain('Installer Chams sur iPhone / iPad');
    expect(wrapper.findAll('.install-steps li')).toHaveLength(4);
    expect(wrapper.text()).toContain('Sur l’écran d’accueil');
    expect(wrapper.text()).toContain('Partager');
    expect(wrapper.text()).toContain('Copier le lien de l’application');
    // Pas d'avertissement navigateur intégré en Safari
    expect(wrapper.find('.alert-rouge').exists()).toBe(false);

    const okButton = wrapper.findAll('button').find((b) => b.text().includes('J’ai compris'));
    expect(okButton).toBeTruthy();
    await okButton.trigger('click');
    expect(wrapper.find('.install-modal').exists()).toBe(false);
    wrapper.unmount();
  });

  it('affiche l’avertissement dans WhatsApp (navigateur intégré)', async () => {
    setNavigator(UA_IPHONE_WHATSAPP);
    const wrapper = await mountPrompt();

    expect(wrapper.find('.install-modal').exists()).toBe(true);
    expect(wrapper.find('.alert-rouge').exists()).toBe(true);
    expect(wrapper.text()).toContain('navigateur intégré');
    expect(wrapper.text()).toContain('Safari');
    wrapper.unmount();
  });
});
