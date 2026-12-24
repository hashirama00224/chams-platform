<template>
  <div>
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px;flex-wrap:wrap;gap:10px;">
      <div>
        <h2 class="section-title" style="margin:0;"><AppIcon name="settings" :size="20" /> Paramètres de l'entreprise</h2>
        <p style="color:var(--texte-sec);font-size:13px;margin:4px 0 0;">
          Ces informations apparaissent sur vos documents (bons de livraison, proformas, rapports).
        </p>
      </div>
      <button v-if="peutModifier" class="btn btn-nouveau" @click="enregistrer" :disabled="saving">
        <AppIcon :name="saving ? 'clock' : 'save'" :size="15" />
        {{ saving ? 'Enregistrement…' : 'Enregistrer les paramètres' }}
      </button>
    </div>

    <div v-if="message" class="alert alert-vert" style="margin-bottom:16px;"><AppIcon name="check-circle" :size="16" /> {{ message }}</div>
    <div v-if="erreur" class="alert alert-rouge" style="margin-bottom:16px;"><AppIcon name="alert-triangle" :size="16" /> {{ erreur }}</div>
    <div v-if="!peutModifier" class="alert alert-warning" style="margin-bottom:16px;">
      <AppIcon name="eye" :size="16" /> Lecture seule — seuls les administrateurs, directeurs et super-admins peuvent modifier ces paramètres.
    </div>

    <fieldset :disabled="!peutModifier" style="border:0;padding:0;margin:0;min-width:0;">
    <div class="panel">
      <div class="panel-head"><h3><AppIcon name="building" :size="16" /> Identité de l'entreprise</h3></div>
      <div class="panel-body">
        <div class="form-grid form-grid-2">
          <div class="form-group"><label>Nom de l'entreprise *</label><input type="text" v-model="form.nomEntreprise" placeholder="CHAMS ENTREPRISE GROUPS"></div>
          <div class="form-group"><label>Slogan</label><input type="text" v-model="form.slogan" placeholder="Société de distribution"></div>
          <div class="form-group"><label>Téléphone</label><input type="tel" v-model="form.telephone" placeholder="+225 07 00 00 00 00"></div>
          <div class="form-group"><label>Email</label><input type="email" v-model="form.email" placeholder="contact@chams.ci"></div>
          <div class="form-group"><label>Site web</label><input type="text" v-model="form.siteWeb" placeholder="www.chams.ci"></div>
          <div class="form-group"><label>Devise</label>
            <select v-model="form.devise">
              <option value="XOF">FCFA (XOF)</option>
              <option value="XAF">FCFA (XAF)</option>
              <option value="EUR">Euro (EUR)</option>
              <option value="USD">Dollar (USD)</option>
            </select>
          </div>
          <div class="form-group"><label>RCCM</label><input type="text" v-model="form.rccm" placeholder="CI-ABJ-2020-B-00000"></div>
          <div class="form-group"><label>Compte contributeur</label><input type="text" v-model="form.compteContribuable" placeholder="0000000 A"></div>
        </div>
        <div class="form-group" style="margin-top:10px;"><label>Adresse complète</label><textarea v-model="form.adresse" placeholder="Abidjan, Côte d'Ivoire"></textarea></div>
        <div class="form-group" style="margin-top:10px;"><label>URL du logo</label><input type="text" v-model="form.logoUrl" placeholder="/chams-logo1.jpg"></div>
      </div>
    </div>

    <div class="panel">
      <div class="panel-head"><h3><AppIcon name="wallet" :size="16" /> Facturation & crédit</h3></div>
      <div class="panel-body">
        <div class="form-grid form-grid-2">
          <div class="form-group"><label>Taux de TVA par défaut (%)</label><input type="number" v-model.number="form.tvaTaux" min="0" max="100" step="0.1"></div>
          <div class="form-group"><label>Délai de paiement par défaut (jours)</label><input type="number" v-model.number="form.delaiPaiementDefaut" min="0"></div>
          <div class="form-group"><label>Plafond de crédit par défaut (FCFA)</label><input type="number" v-model.number="form.plafondCreditDefaut" min="0"></div>
        </div>
        <div class="form-group" style="margin-top:10px;"><label>Conditions de paiement</label><textarea v-model="form.conditionsPaiement" placeholder="Ex: Paiement à 30 jours. Escompte de 2% pour paiement comptant."></textarea></div>
        <div class="form-group" style="margin-top:10px;"><label>Mentions légales</label><textarea v-model="form.mentionsLegales" placeholder="Mentions affichées en bas des documents..."></textarea></div>
      </div>
    </div>

    <div class="panel">
      <div class="panel-head"><h3><AppIcon name="list-ordered" :size="16" /> Numérotation des documents</h3></div>
      <div class="panel-body">
        <div class="form-grid form-grid-2">
          <div class="form-group"><label>Préfixe commandes</label><input type="text" v-model="form.prefixeCommande" maxlength="10" placeholder="CMD"></div>
          <div class="form-group"><label>Préfixe proformas</label><input type="text" v-model="form.prefixeProforma" maxlength="10" placeholder="PRO"></div>
          <div class="form-group"><label>Préfixe livraisons</label><input type="text" v-model="form.prefixeLivraison" maxlength="10" placeholder="LIV"></div>
        </div>
        <p style="font-size:12px;color:var(--texte-sec);margin:10px 0 0;">
          Exemple : <strong>{{ form.prefixeCommande || 'CMD' }}-001</strong> · <strong>{{ form.prefixeProforma || 'PRO' }}-001</strong> · <strong>{{ form.prefixeLivraison || 'LIV' }}-001</strong>
        </p>
      </div>
    </div>

    <div style="display:flex;justify-content:flex-end;gap:10px;" v-if="peutModifier">
      <button class="btn btn-ghost" @click="charger" :disabled="saving"><AppIcon name="refresh" :size="15" /> Annuler les modifications</button>
      <button class="btn btn-nouveau" @click="enregistrer" :disabled="saving">
        <AppIcon :name="saving ? 'clock' : 'save'" :size="15" />
        {{ saving ? 'Enregistrement…' : 'Enregistrer' }}
      </button>
    </div>
    </fieldset>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue';
import api from '../../services/api';
import { can } from '../../config/permissions';

const utilisateur = ref(JSON.parse(localStorage.getItem('user') || 'null'));
const peutModifier = computed(() => can(utilisateur.value?.role, 'parametres.modifier'));

const form = ref({
  nomEntreprise: '',
  slogan: '',
  adresse: '',
  telephone: '',
  email: '',
  siteWeb: '',
  rccm: '',
  compteContribuable: '',
  devise: 'XOF',
  tvaTaux: 18,
  logoUrl: '',
  conditionsPaiement: '',
  mentionsLegales: '',
  delaiPaiementDefaut: 0,
  plafondCreditDefaut: 0,
  prefixeCommande: 'CMD',
  prefixeProforma: 'PRO',
  prefixeLivraison: 'LIV',
});
const saving = ref(false);
const message = ref('');
const erreur = ref('');

onMounted(charger);

async function charger() {
  message.value = '';
  erreur.value = '';
  try {
    const { data } = await api.get('/parametres');
    form.value = { ...form.value, ...data };
  } catch (err) {
    erreur.value = err.response?.data?.message || 'Impossible de charger les paramètres.';
  }
}

async function enregistrer() {
  saving.value = true;
  message.value = '';
  erreur.value = '';
  try {
    // N'envoyer que les champs modifiables (le GET renvoie aussi id, tenantId, dates…)
    const payload = {
      nomEntreprise: form.value.nomEntreprise,
      slogan: form.value.slogan,
      adresse: form.value.adresse,
      telephone: form.value.telephone,
      email: form.value.email,
      siteWeb: form.value.siteWeb,
      rccm: form.value.rccm,
      compteContribuable: form.value.compteContribuable,
      devise: form.value.devise,
      tvaTaux: Number(form.value.tvaTaux) || 0,
      logoUrl: form.value.logoUrl,
      conditionsPaiement: form.value.conditionsPaiement,
      mentionsLegales: form.value.mentionsLegales,
      delaiPaiementDefaut: Number(form.value.delaiPaiementDefaut) || 0,
      plafondCreditDefaut: Number(form.value.plafondCreditDefaut) || 0,
      prefixeCommande: form.value.prefixeCommande,
      prefixeProforma: form.value.prefixeProforma,
      prefixeLivraison: form.value.prefixeLivraison,
    };
    const { data } = await api.patch('/parametres', payload);
    form.value = { ...form.value, ...data };
    message.value = 'Paramètres enregistrés avec succès.';
    setTimeout(() => { message.value = ''; }, 4000);
  } catch (err) {
    erreur.value = err.response?.data?.message || 'Erreur lors de l’enregistrement.';
  } finally {
    saving.value = false;
  }
}
</script>
