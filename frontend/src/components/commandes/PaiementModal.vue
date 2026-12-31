<template>
  <BaseModal v-model="ouvert" :title="titre" width="620px">
    <div v-if="erreurChargement" class="alert alert-or" style="margin-bottom:12px;">
      <AppIcon name="alert-triangle" :size="16" />
      <span>{{ erreurChargement }}</span>
    </div>

    <div v-if="erreur" class="alert alert-rouge" style="margin-bottom:12px;">
      <AppIcon name="alert-triangle" :size="16" />
      <span style="flex:1;">{{ erreur }}</span>
    </div>

    <div v-if="succes" class="alert alert-vert pay-succes" style="margin-bottom:14px;">
      <AppIcon name="check-circle" :size="16" />
      <span style="flex:1;">{{ succes }}</span>
      <button
        v-if="dernierPaiement"
        type="button"
        class="btn btn-ghost btn-sm"
        @click="imprimerRecu(dernierPaiement)"
      >
        <AppIcon name="printer" :size="14" /> Imprimer le reçu
      </button>
    </div>

    <div class="pay-resume">
      <div class="pay-resume-item">
        <span>Client</span>
        <strong>{{ commandeCourante?.clientNom || '—' }}</strong>
      </div>
      <div class="pay-resume-item">
        <span>Total commande</span>
        <strong>{{ formatMoney(total) }} FCFA</strong>
      </div>
      <div class="pay-resume-item">
        <span>Déjà payé</span>
        <strong>{{ formatMoney(montantPaye) }} FCFA</strong>
      </div>
      <div class="pay-resume-item" :class="reste > 0 ? 'is-reste' : 'is-ok'">
        <span>{{ reste > 0 ? 'Reste à payer' : 'Paiement' }}</span>
        <strong v-if="reste > 0">{{ formatMoney(reste) }} FCFA</strong>
        <strong v-else class="pay-ok-label"><AppIcon name="check-circle" :size="15" /> Entièrement payée</strong>
      </div>
    </div>

    <div class="pay-statut-row">
      <span class="badge" :class="paiementBadge(commandeCourante?.paiementStatut)">
        {{ paiementLabel(commandeCourante?.paiementStatut) }}
      </span>
      <span class="pay-num">Commande {{ commandeCourante?.num || '' }}</span>
    </div>

    <template v-if="peutEncaisserCommande">
      <h4 class="pay-section-title"><AppIcon name="wallet" :size="14" /> Encaisser un paiement</h4>
      <form class="pay-form" @submit.prevent="soumettre">
        <div class="form-group">
          <label for="pay-montant">Montant reçu (FCFA)</label>
          <input
            id="pay-montant"
            v-model="montant"
            type="number"
            inputmode="numeric"
            min="1"
            :max="reste"
            step="1"
            :disabled="enCours"
            aria-describedby="pay-aide"
            @input="montantModifie = true"
          >
          <small id="pay-aide" class="pay-aide">
            {{ aideMontant }}
          </small>
        </div>
        <div class="pay-form-row">
          <div class="form-group">
            <label for="pay-mode">Mode de paiement</label>
            <select id="pay-mode" v-model="mode" :disabled="enCours">
              <option v-for="m in MODES_PAIEMENT" :key="m.value" :value="m.value">{{ m.label }}</option>
            </select>
          </div>
          <div class="form-group">
            <label for="pay-reference">Référence (facultatif)</label>
            <input
              id="pay-reference"
              v-model="reference"
              type="text"
              maxlength="120"
              placeholder="N° de reçu, transaction…"
              :disabled="enCours"
            >
          </div>
        </div>
        <div v-if="montant !== '' && !validation.valide" class="pay-erreur" role="alert">
          <AppIcon name="alert-triangle" :size="14" /> {{ validation.erreur }}
        </div>
      </form>
    </template>

    <div v-if="estAnnulee" class="alert alert-or" style="margin-top:12px;">
      <AppIcon name="alert-triangle" :size="16" />
      <span>Commande annulée : aucun encaissement n'est possible.</span>
    </div>

    <h4 class="pay-section-title"><AppIcon name="receipt" :size="14" /> Paiements enregistrés</h4>
    <div v-if="chargementDetail && !paiements.length" class="pay-vide">Chargement de l'historique…</div>
    <div v-else-if="paiements.length" class="pay-liste">
      <div v-for="p in paiements" :key="p.id" class="pay-ligne">
        <div class="pay-ligne-info">
          <strong>{{ formatMoney(p.montant) }} FCFA</strong>
          <span class="pay-ligne-meta">
            <span class="badge badge-bleu">{{ modePaiementLabel(p.mode) }}</span>
            <span v-if="p.reference">Réf. {{ p.reference }}</span>
            <span>{{ formatDateHeure(p.date || p.createdAt) }}</span>
          </span>
        </div>
        <div class="pay-ligne-actions">
          <button
            type="button"
            class="btn btn-ghost btn-sm"
            title="Imprimer le reçu de ce paiement"
            @click="imprimerRecu(p)"
          >
            <AppIcon name="printer" :size="14" /> Reçu
          </button>
          <button
            v-if="peutAnnuler && p.id"
            type="button"
            class="btn btn-delete btn-sm"
            :disabled="annulationEnCours === p.id"
            title="Annuler ce paiement"
            @click="annulerPaiement(p)"
          >
            <AppIcon name="x-circle" :size="14" /> Annuler
          </button>
        </div>
      </div>
    </div>
    <div v-else-if="montantPaye > 0" class="pay-vide">
      Montant payé enregistré ({{ formatMoney(montantPaye) }} FCFA) sans détail d'encaissement.
    </div>
    <div v-else class="pay-vide">Aucun paiement enregistré pour cette commande.</div>

    <template #footer>
      <button type="button" class="btn btn-ghost" :disabled="enCours" @click="fermer">Fermer</button>
      <button
        v-if="peutEncaisserCommande"
        type="button"
        class="btn btn-nouveau"
        :disabled="enCours || !validation.valide"
        @click="soumettre"
      >
        <AppIcon :name="enCours ? 'clock' : 'wallet'" :size="15" />
        {{ libelleBouton }}
      </button>
    </template>
  </BaseModal>
</template>

<script setup>
import { computed, ref, watch } from 'vue';
import api from '../../services/api';
import AppIcon from '../common/AppIcon.vue';
import BaseModal from '../common/BaseModal.vue';
import { useToast } from '../../composables/useToast';
import { useConfirm } from '../../composables/useConfirm';
import { useAuthStore } from '../../stores/auth';
import { can } from '../../config/permissions';
import { imprimerDocument } from '../../utils/documents';
import { construireRecuPaiement } from '../../utils/recu';
import {
  MODES_PAIEMENT,
  modePaiementLabel,
  paiementBadge,
  paiementLabel,
  peutEncaisser,
  resteAPayer,
  validerMontantPaiement,
} from '../../utils/paiement';

const props = defineProps({
  modelValue: { type: Boolean, default: false },
  commande: { type: Object, default: null },
});
const emit = defineEmits(['update:modelValue', 'updated']);
const { toast } = useToast();
const { confirm } = useConfirm();
const auth = useAuthStore();
const peutAnnuler = computed(() => can(auth.user?.role, 'paiements.annuler'));

const detail = ref(null);
const chargementDetail = ref(false);
const erreurChargement = ref('');
const montant = ref('');
const montantModifie = ref(false);
const mode = ref('ESPECES');
const reference = ref('');
const enCours = ref(false);
const erreur = ref('');
const succes = ref('');
const dernierPaiement = ref(null);
const annulationEnCours = ref(null);

const ouvert = computed({
  get: () => props.modelValue,
  set: (valeur) => emit('update:modelValue', valeur),
});

const commandeCourante = computed(() => detail.value || props.commande);
const titre = computed(() => `Paiement · ${commandeCourante.value?.num || 'Commande'}`);
const total = computed(() => Math.max(0, Number(commandeCourante.value?.total || 0)));
const montantPaye = computed(() => Math.max(0, Number(commandeCourante.value?.montantPaye || 0)));
const reste = computed(() => resteAPayer(commandeCourante.value));
const estAnnulee = computed(() => String(commandeCourante.value?.statut || '').toUpperCase() === 'ANNULEE');
const peutEncaisserCommande = computed(() => peutEncaisser(commandeCourante.value));

const paiements = computed(() => {
  const liste = Array.isArray(detail.value?.paiements)
    ? detail.value.paiements
    : Array.isArray(props.commande?.paiements)
      ? props.commande.paiements
      : [];
  return [...liste].sort(
    (a, b) => new Date(b.date || b.createdAt || 0).getTime() - new Date(a.date || a.createdAt || 0).getTime(),
  );
});

const validation = computed(() => validerMontantPaiement(montant.value, commandeCourante.value));
const libelleBouton = computed(() => {
  if (enCours.value) return 'Encaissement…';
  if (validation.value.valide && validation.value.nouveauReste === 0) return 'Encaisser et marquer payée';
  return 'Enregistrer le paiement partiel';
});
const aideMontant = computed(() => {
  if (reste.value <= 0) return '';
  if (validation.value.valide) {
    if (validation.value.nouveauReste === 0) return 'Solde intégral : la commande sera marquée payée.';
    return `Reste après ce paiement : ${formatMoney(validation.value.nouveauReste)} FCFA.`;
  }
  if (montant.value === '') return `Montant proposé : ${formatMoney(reste.value)} FCFA pour solder la commande.`;
  return '';
});

function formatMoney(n) {
  return Math.round(Number(n || 0)).toLocaleString('fr-FR');
}

function formatDateHeure(valeur) {
  if (!valeur) return '—';
  const date = new Date(valeur);
  if (Number.isNaN(date.getTime())) return '—';
  return `${date.toLocaleDateString('fr-FR')} à ${date.toLocaleTimeString('fr-FR', {
    hour: '2-digit',
    minute: '2-digit',
  })}`;
}

function initialiser() {
  detail.value = null;
  erreurChargement.value = '';
  erreur.value = '';
  succes.value = '';
  enCours.value = false;
  dernierPaiement.value = null;
  annulationEnCours.value = null;
  montantModifie.value = false;
  mode.value = 'ESPECES';
  reference.value = '';
  const resteInitial = resteAPayer(props.commande);
  montant.value = resteInitial > 0 && !estAnnulee.value ? String(resteInitial) : '';
  chargerDetail();
}

async function chargerDetail() {
  if (!props.commande?.id) return;
  chargementDetail.value = true;
  erreurChargement.value = '';
  try {
    const { data } = await api.get(`/commandes/${props.commande.id}`);
    detail.value = data;
    if (!montantModifie.value) {
      const nouveauReste = resteAPayer(data);
      montant.value = nouveauReste > 0 && !estAnnulee.value ? String(nouveauReste) : '';
    }
  } catch (err) {
    erreurChargement.value =
      err.response?.data?.message || 'Impossible de charger le détail des paiements.';
  } finally {
    chargementDetail.value = false;
  }
}

async function soumettre() {
  if (enCours.value || !commandeCourante.value?.id) return;
  if (!validation.value.valide) {
    erreur.value = validation.value.erreur;
    return;
  }
  if (estAnnulee.value) return;

  enCours.value = true;
  erreur.value = '';
  try {
    const payload = {
      commandeId: commandeCourante.value.id,
      montant: validation.value.montant,
      mode: mode.value,
    };
    const ref = reference.value.trim();
    if (ref) payload.reference = ref;

    const { data: paiementCree } = await api.post('/paiements', payload);
    dernierPaiement.value = paiementCree;

    const message =
      validation.value.nouveauReste === 0
        ? `Paiement de ${formatMoney(validation.value.montant)} FCFA enregistré : commande entièrement payée.`
        : `Paiement de ${formatMoney(validation.value.montant)} FCFA enregistré. Reste à payer : ${formatMoney(validation.value.nouveauReste)} FCFA.`;
    succes.value = message;
    toast({ type: 'success', message });
    reference.value = '';
    montantModifie.value = false;
    await chargerDetail();
    emit('updated', detail.value);
  } catch (err) {
    const message = err.response?.data?.message || "Impossible d'enregistrer le paiement. Réessayez.";
    erreur.value = message;
    toast({ type: 'danger', message });
  } finally {
    enCours.value = false;
  }
}

function imprimerRecu(paiement) {
  if (!paiement || !commandeCourante.value) return;
  const html = construireRecuPaiement(paiement, commandeCourante.value);
  if (!html) return;
  imprimerDocument(html, `Reçu ${commandeCourante.value.num || ''}`.trim());
}

async function annulerPaiement(paiement) {
  if (!paiement?.id || annulationEnCours.value) return;
  const ok = await confirm({
    title: 'Annuler ce paiement ?',
    message:
      `Le paiement de ${formatMoney(paiement.montant)} FCFA (${modePaiementLabel(paiement.mode)}) ` +
      `sera annulé définitivement. Le montant payé de la commande sera recalculé et l'opération sera journalisée.`,
    danger: true,
  });
  if (!ok) return;

  annulationEnCours.value = paiement.id;
  erreur.value = '';
  try {
    await api.delete(`/paiements/${paiement.id}`, { data: { motif: 'Annulation manuelle' } });
    const message = `Paiement de ${formatMoney(paiement.montant)} FCFA annulé. Le reste à payer a été recalculé.`;
    succes.value = message;
    dernierPaiement.value = null;
    toast({ type: 'success', message });
    montantModifie.value = false;
    await chargerDetail();
    emit('updated', detail.value);
  } catch (err) {
    const message = err.response?.data?.message || "Impossible d'annuler ce paiement. Réessayez.";
    erreur.value = message;
    toast({ type: 'danger', message });
  } finally {
    annulationEnCours.value = null;
  }
}

function fermer() {
  emit('update:modelValue', false);
}

watch(
  () => props.modelValue,
  (ouvertNouveau) => {
    if (ouvertNouveau) initialiser();
  },
);

watch(
  () => props.commande?.id,
  (id, ancienId) => {
    if (props.modelValue && id && id !== ancienId) initialiser();
  },
);
</script>

<style scoped>
.pay-resume {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
  margin-bottom: 10px;
}

.pay-resume-item {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 10px 12px;
  border-radius: 12px;
  background: rgba(148, 163, 184, 0.09);
}

.pay-resume-item span {
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  color: var(--c-text-muted, #64748b);
}

.pay-resume-item strong {
  font-size: 14px;
}

.pay-resume-item.is-reste {
  background: rgba(239, 68, 68, 0.1);
}

.pay-resume-item.is-reste strong {
  color: var(--c-danger, #ef4444);
}

.pay-resume-item.is-ok strong {
  color: var(--c-success, #16a34a);
}

.pay-ok-label {
  display: inline-flex;
  align-items: center;
  gap: 5px;
}

.pay-statut-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 12px;
}

.pay-num {
  margin-left: auto;
  font-size: 12px;
  color: var(--c-text-muted, #64748b);
}

.pay-section-title {
  display: flex;
  align-items: center;
  gap: 6px;
  margin: 16px 0 8px;
  font-size: 13.5px;
}

.pay-form-row {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
  margin-top: 10px;
}

.pay-aide {
  display: block;
  min-height: 16px;
  margin-top: 4px;
  font-size: 11.5px;
  color: var(--c-text-muted, #64748b);
}

.pay-erreur {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-top: 8px;
  font-size: 12.5px;
  color: var(--c-danger, #ef4444);
}

.pay-liste {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.pay-ligne {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
  padding: 9px 11px;
  border-radius: 10px;
  border: 1px solid rgba(148, 163, 184, 0.18);
}

.pay-ligne-info {
  display: flex;
  flex: 1;
  min-width: 190px;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
}

.pay-ligne-actions {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}

.pay-succes {
  align-items: center;
  flex-wrap: wrap;
}

.pay-ligne-meta {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  font-size: 12px;
  color: var(--c-text-muted, #64748b);
}

.pay-vide {
  padding: 12px;
  border-radius: 10px;
  background: rgba(148, 163, 184, 0.08);
  font-size: 12.5px;
  color: var(--c-text-muted, #64748b);
}

@media (max-width: 520px) {
  .pay-resume,
  .pay-form-row {
    grid-template-columns: 1fr;
  }
}
</style>
