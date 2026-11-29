<template>
  <div>
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px;">
      <h2 class="section-title" style="margin:0;">📒 Comptabilité</h2>
      <button class="btn btn-ghost btn-sm" @click="showHelp = !showHelp">❓ Aide</button>
    </div>

    <!-- Panneau d'aide -->
    <div v-if="showHelp" class="panel" style="border-left:4px solid var(--bleu);">
      <div class="panel-body" style="font-size:13px; line-height:1.7; color:#263238;">
        <h3 style="font-weight:700; color:var(--bleu-fonce); margin-bottom:8px;">Guide de la comptabilité simplifiée</h3>
        <p><strong>Qu'est-ce que la comptabilité ?</strong> C'est l'enregistrement de toutes les opérations financières de l'entreprise (ventes, achats, paiements) dans un système structuré.</p>
        <p><strong>Écritures comptables :</strong> Chaque opération génère une écriture avec un débit et un crédit. Le débit = ce que l'entreprise reçoit ou dépense. Le crédit = ce que l'entreprise doit ou reçoit. La règle d'or : débit = crédit.</p>
        <p><strong>Validation :</strong> Les écritures sont créées en brouillon. Le comptable les vérifie puis les valide. Une écriture validée ne peut plus être modifiée.</p>
        <p><strong>Classes de comptes (OHADA) :</strong></p>
        <ul style="margin:6px 0 6px 20px;">
          <li><strong>Classe 4</strong> : Tiers (clients 411, fournisseurs 401)</li>
          <li><strong>Classe 6</strong> : Charges (achats 601, salaires, loyer, etc.)</li>
          <li><strong>Classe 7</strong> : Produits (ventes 701)</li>
        </ul>
        <p><strong>Balance générale :</strong> Résumé de tous les comptes avec leur solde débiteur ou créditeur.</p>
        <p><strong>Compte de résultat :</strong> Bénéfice ou perte = Produits (classe 7) − Charges (classe 6).</p>
        <p><strong>Journal :</strong> VTE = ventes, ACH = achats, CAI = caisse, BAN = banque, OD = opérations diverses.</p>
        <button class="btn btn-ghost btn-sm" @click="showHelp = false" style="margin-top:8px;">Fermer l'aide</button>
      </div>
    </div>

    <div class="kpi-grid">
      <div class="kpi rouge">
        <div class="kpi-label">Charges (classe 6)</div>
        <div class="kpi-val">{{ formatMoney(resultat.totalCharges) }} FCFA</div>
        <div class="kpi-icon">📉</div>
      </div>
      <div class="kpi vert">
        <div class="kpi-label">Produits (classe 7)</div>
        <div class="kpi-val">{{ formatMoney(resultat.totalProduits) }} FCFA</div>
        <div class="kpi-icon">📈</div>
      </div>
      <div class="kpi" style="border-left:4px solid var(--bleu);">
        <div class="kpi-label">Résultat</div>
        <div class="kpi-val" :style="{ color: (resultat.resultat || 0) >= 0 ? 'var(--vert)' : 'var(--rouge)' }">{{ formatMoney(resultat.resultat) }} FCFA</div>
        <div class="kpi-icon">💰</div>
      </div>
    </div>

    <div class="panel">
      <div class="panel-head"><h3>Balance générale</h3></div>
      <div class="panel-body" style="padding:0;">
        <table>
          <thead><tr><th>Compte</th><th>Débit</th><th>Crédit</th><th>Solde</th></tr></thead>
          <tbody>
            <tr v-for="b in balance" :key="b.compte">
              <td><strong>{{ b.compte }}</strong></td>
              <td>{{ formatMoney(b.debit) }}</td>
              <td>{{ formatMoney(b.credit) }}</td>
              <td :style="{ color: b.solde >= 0 ? 'var(--bleu-fonce)' : 'var(--rouge)', fontWeight: 700 }">{{ formatMoney(b.solde) }}</td>
            </tr>
            <tr v-if="!balance.length">
              <td colspan="4" class="text-center" style="color:var(--texte-sec);padding:24px;">Aucune écriture validée. Validez des écritures dans le module Comptabilité pour voir la balance.</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue';
import api from '../../services/api';

const balance = ref([]);
const resultat = ref({});
const loading = ref(true);
const showHelp = ref(false);

onMounted(async () => {
  loading.value = true;
  try {
    const [b, r] = await Promise.all([
      api.get('/comptabilite/balance'),
      api.get('/comptabilite/compte-resultat'),
    ]);
    balance.value = b.data || [];
    resultat.value = r.data || {};
  } catch (err) { console.error(err); }
  finally { loading.value = false; }
});

function formatMoney(n) { return (n || 0).toLocaleString('fr-FR'); }
</script>
