<template>
  <div class="modal-overlay" :class="{ show: open }" @click.self="$emit('close')">
    <div class="modal modal-detail" role="dialog" aria-modal="true" aria-label="Détail de la commande">
      <div class="modal-head">
        <h3>
          <AppIcon name="clipboard" :size="16" />
          Commande {{ commande?.num || '' }}
        </h3>
        <button class="close-btn" type="button" aria-label="Fermer" @click="$emit('close')">
          <AppIcon name="x" :size="18" />
        </button>
      </div>

      <div class="modal-body">
        <div v-if="loading && !commande" class="cmd-loading">
          <span class="cmd-spinner" aria-hidden="true"></span> Chargement du détail de la commande…
        </div>
        <div v-else-if="!commande" class="cmd-loading">Détail indisponible pour le moment.</div>

        <template v-else>
          <div class="cmd-status-row">
            <span class="badge" :class="statutBadge(commande.statut)">{{ statutLabel(commande.statut) }}</span>
            <span class="badge" :class="paiementBadge(commande.paiementStatut)">
              {{ paiementLabel(commande.paiementStatut) }}
            </span>
            <span class="cmd-date">
              <AppIcon name="clock" :size="13" /> {{ formatDateHeure(commande.date) }}
            </span>
          </div>

          <div class="cmd-grid">
            <div class="cmd-info">
              <span class="cmd-label">Client</span>
              <strong>{{ commande.clientNom || '—' }}</strong>
            </div>
            <div class="cmd-info">
              <span class="cmd-label">Mode de réception</span>
              <strong>
                <AppIcon :name="commande.modeLivraison === 'LIVRAISON' ? 'truck' : 'store'" :size="13" />
                {{ commande.modeLivraison === 'LIVRAISON' ? 'Livraison à domicile' : 'Retrait en boutique' }}
              </strong>
            </div>
            <div v-if="commande.modeLivraison === 'LIVRAISON'" class="cmd-info cmd-info-full">
              <span class="cmd-label">Adresse de livraison</span>
              <span>{{ commande.adresseLivraison || '—' }}</span>
            </div>
            <div v-if="commande.modeLivraison === 'LIVRAISON'" class="cmd-info">
              <span class="cmd-label">Téléphone à joindre</span>
              <span>{{ commande.telephoneLivraison || '—' }}</span>
            </div>
            <div
              v-if="commande.statut === 'EN_ATTENTE_VALIDATION' && commande.reservationExpireAt"
              class="cmd-info cmd-info-full cmd-reservation"
            >
              <span class="cmd-label">Réservation de stock</span>
              <span>
                <AppIcon name="clock" :size="13" />
                Valable jusqu’au <strong>{{ formatDateHeure(commande.reservationExpireAt) }}</strong>
                (annulation automatique passé ce délai).
              </span>
            </div>
            <div v-if="commande.notes" class="cmd-info cmd-info-full">
              <span class="cmd-label">Note de la commande</span>
              <span>{{ commande.notes }}</span>
            </div>
          </div>

          <h4 class="cmd-section-title"><AppIcon name="package" :size="14" /> Produits commandés</h4>
          <div class="cmd-lines-wrap">
            <table class="cmd-lines">
              <thead>
                <tr>
                  <th>Produit</th>
                  <th class="num">Qté</th>
                  <th class="num">Prix unitaire</th>
                  <th class="num">Sous-total</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="(ligne, index) in lignes" :key="ligne.id || index">
                  <td>
                    <strong>{{ ligne.produitNom || 'Produit' }}</strong>
                  </td>
                  <td class="num">{{ ligne.qte }}</td>
                  <td class="num">{{ formatMoney(ligne.prixUnit) }} FCFA</td>
                  <td class="num">{{ formatMoney(Number(ligne.qte || 0) * Number(ligne.prixUnit || 0)) }} FCFA</td>
                </tr>
                <tr v-if="!lignes.length">
                  <td colspan="4" class="cmd-empty">Aucune ligne enregistrée pour cette commande.</td>
                </tr>
              </tbody>
            </table>
          </div>

          <div class="cmd-totaux">
            <div><span>Sous-total</span><span>{{ formatMoney(commande.subtotal) }} FCFA</span></div>
            <div v-if="Number(commande.remise || 0) > 0" class="cmd-remise">
              <span>Remise</span><span>− {{ formatMoney(commande.remise) }} FCFA</span>
            </div>
            <div class="cmd-total"><span>Total</span><strong>{{ formatMoney(commande.total) }} FCFA</strong></div>
            <div><span>Montant payé</span><span>{{ formatMoney(commande.montantPaye) }} FCFA</span></div>
            <div v-if="reste > 0" class="cmd-reste">
              <span>Reste à payer</span><strong>{{ formatMoney(reste) }} FCFA</strong>
            </div>
          </div>

          <template v-if="paiements.length">
            <h4 class="cmd-section-title"><AppIcon name="wallet" :size="14" /> Paiements</h4>
            <ul class="cmd-paiements">
              <li v-for="(paiement, index) in paiements" :key="paiement.id || index">
                <span>
                  <strong>{{ formatMoney(paiement.montant) }} FCFA</strong>
                  · {{ modePaiementLabel(paiement.mode) }}
                  <template v-if="paiement.reference">· Réf. {{ paiement.reference }}</template>
                </span>
                <small>{{ formatDateHeure(paiement.date || paiement.createdAt) }}</small>
              </li>
            </ul>
          </template>

          <template v-if="historique.length">
            <h4 class="cmd-section-title"><AppIcon name="clock" :size="14" /> Historique</h4>
            <ul class="cmd-timeline">
              <li v-for="(h, index) in historique" :key="h.id || index">
                <span class="cmd-timeline-dot" aria-hidden="true"></span>
                <div>
                  <strong>{{ actionLabel(h.action) }}</strong>
                  <p v-if="h.details">{{ h.details }}</p>
                  <small>{{ formatDateHeure(h.createdAt || h.date) }}</small>
                </div>
              </li>
            </ul>
          </template>
        </template>
      </div>

      <div class="modal-foot">
        <slot name="actions" :commande="commande" />
        <button type="button" class="btn btn-ghost" @click="$emit('close')">Fermer</button>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed, watch, onBeforeUnmount } from 'vue';
import { modePaiementLabel, paiementBadge, paiementLabel, resteAPayer } from '../../utils/paiement';

const props = defineProps({
  open: { type: Boolean, default: false },
  commande: { type: Object, default: null },
  loading: { type: Boolean, default: false },
});
const emit = defineEmits(['close']);

const lignes = computed(() => (Array.isArray(props.commande?.lignes) ? props.commande.lignes : []));
const reste = computed(() => resteAPayer(props.commande));
const paiements = computed(() => {
  const liste = Array.isArray(props.commande?.paiements) ? [...props.commande.paiements] : [];
  return liste.sort((a, b) => new Date(b.date || b.createdAt || 0) - new Date(a.date || a.createdAt || 0));
});
const historique = computed(() => {
  const liste = Array.isArray(props.commande?.historique) ? [...props.commande.historique] : [];
  return liste.sort((a, b) => new Date(b.createdAt || b.date || 0) - new Date(a.createdAt || a.date || 0));
});

function formatMoney(n) {
  return Number(n || 0).toLocaleString('fr-FR');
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

function statutBadge(s) {
  const map = {
    BROUILLON: 'badge-gris',
    EN_ATTENTE_VALIDATION: 'badge-or',
    VALIDEE: 'badge-bleu',
    EN_PREPARATION: 'badge-or',
    PRETE: 'badge-bleu',
    EXPEDIEE: 'badge-bleu',
    LIVREE: 'badge-vert',
    ANNULEE: 'badge-rouge',
  };
  return map[s] || 'badge-gris';
}

function statutLabel(s) {
  const map = {
    BROUILLON: 'Brouillon',
    EN_ATTENTE_VALIDATION: 'En attente de validation',
    VALIDEE: 'Validée',
    EN_PREPARATION: 'En préparation',
    PRETE: 'Prête',
    EXPEDIEE: 'Expédiée',
    LIVREE: 'Livrée',
    ANNULEE: 'Annulée',
  };
  return map[s] || s || '—';
}

function actionLabel(action) {
  const map = {
    CREATION: 'Commande créée',
    CHANGEMENT_STATUT: 'Changement de statut',
    ANNULATION: 'Commande annulée',
    ANNULATION_CLIENT: 'Commande annulée par le client',
    EXPIRATION: 'Réservation expirée',
    LIVRAISON: 'Commande livrée',
    PAIEMENT: 'Paiement enregistré',
    ANNULATION_PAIEMENT: 'Paiement annulé',
  };
  return map[action] || action || 'Mise à jour';
}

function onKeydown(event) {
  if (event.key === 'Escape' && props.open) emit('close');
}

watch(
  () => props.open,
  (ouvert) => {
    if (typeof window === 'undefined') return;
    if (ouvert) window.addEventListener('keydown', onKeydown);
    else window.removeEventListener('keydown', onKeydown);
  },
);

onBeforeUnmount(() => {
  if (typeof window !== 'undefined') window.removeEventListener('keydown', onKeydown);
});
</script>

<style scoped>
.modal-detail {
  max-width: 760px;
  width: calc(100vw - 28px);
}

.cmd-loading {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 22px 0;
  color: var(--c-text-muted, #64748b);
  font-size: 13.5px;
}

.cmd-spinner {
  width: 18px;
  height: 18px;
  border-radius: 50%;
  border: 2px solid rgba(61, 90, 254, 0.25);
  border-top-color: var(--c-primary, #3d5afe);
  animation: cmd-spin 0.8s linear infinite;
}

@keyframes cmd-spin {
  to { transform: rotate(360deg); }
}

.cmd-status-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 14px;
}

.cmd-date {
  margin-left: auto;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 12.5px;
  color: var(--c-text-muted, #64748b);
}

.cmd-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(190px, 1fr));
  gap: 10px;
  margin-bottom: 16px;
}

.cmd-info {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 10px 12px;
  border-radius: 12px;
  background: rgba(148, 163, 184, 0.09);
  font-size: 13px;
  line-height: 1.45;
}

.cmd-info strong {
  display: inline-flex;
  align-items: center;
  gap: 5px;
}

.cmd-info-full {
  grid-column: 1 / -1;
}

.cmd-label {
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  color: var(--c-text-muted, #64748b);
}

.cmd-reservation span:last-child {
  display: inline-flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 4px;
}

.cmd-section-title {
  display: flex;
  align-items: center;
  gap: 6px;
  margin: 16px 0 8px;
  font-size: 13.5px;
}

.cmd-lines-wrap {
  overflow-x: auto;
  border: 1px solid rgba(148, 163, 184, 0.2);
  border-radius: 12px;
}

table.cmd-lines {
  width: 100%;
  border-collapse: collapse;
  min-width: 420px;
}

table.cmd-lines th,
table.cmd-lines td {
  padding: 9px 11px;
  text-align: left;
  font-size: 13px;
  border-bottom: 1px solid rgba(148, 163, 184, 0.16);
}

table.cmd-lines th {
  font-size: 11.5px;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  color: var(--c-text-muted, #64748b);
}

table.cmd-lines tbody tr:last-child td {
  border-bottom: none;
}

table.cmd-lines .num {
  text-align: right;
  white-space: nowrap;
}

.cmd-empty {
  text-align: center !important;
  color: var(--c-text-muted, #64748b);
}

.cmd-totaux {
  display: flex;
  flex-direction: column;
  gap: 5px;
  margin-top: 12px;
  font-size: 13px;
}

.cmd-totaux > div {
  display: flex;
  justify-content: space-between;
  gap: 12px;
}

.cmd-remise {
  color: #c62828;
}

.cmd-total {
  padding-top: 6px;
  margin-top: 2px;
  border-top: 1px solid rgba(148, 163, 184, 0.3);
  font-size: 14.5px;
}

.cmd-reste {
  color: var(--c-danger, #ef4444);
}

.cmd-paiements {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.cmd-paiements li {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
  padding: 8px 11px;
  border-radius: 10px;
  border: 1px solid rgba(148, 163, 184, 0.18);
  font-size: 13px;
}

.cmd-paiements small {
  color: var(--c-text-muted, #64748b);
  font-size: 11.5px;
}

.cmd-timeline {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.cmd-timeline li {
  display: flex;
  gap: 10px;
  align-items: flex-start;
  font-size: 13px;
}

.cmd-timeline-dot {
  flex: none;
  width: 9px;
  height: 9px;
  margin-top: 5px;
  border-radius: 50%;
  background: var(--c-primary, #3d5afe);
}

.cmd-timeline p {
  margin: 1px 0;
  color: var(--c-text-muted, #64748b);
}

.cmd-timeline small {
  color: var(--c-text-muted, #64748b);
  font-size: 11.5px;
}

@media (max-width: 520px) {
  .cmd-date {
    margin-left: 0;
    width: 100%;
  }
}
</style>
