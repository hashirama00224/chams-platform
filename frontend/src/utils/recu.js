import { echapperHtml, formatMontant, formatDateCourte } from './documents';
import { modePaiementLabel, paiementLabel } from './paiement';

const STATUTS = {
  BROUILLON: 'Brouillon',
  EN_ATTENTE_VALIDATION: 'En attente de validation',
  VALIDEE: 'Validée',
  EN_PREPARATION: 'En préparation',
  PRETE: 'Prête',
  EXPEDIEE: 'Expédiée',
  LIVREE: 'Livrée',
  ANNULEE: 'Annulée',
};

const PAIEMENTS = {
  NON_PAYE: 'Non payé',
  PARTIEL: 'Partiellement payé',
  PARTIELLEMENT_PAYE: 'Partiellement payé',
  PAYE: 'Payé',
  PAYE_COMPTANT: 'Payé comptant',
};

function formatHorodatage(valeur) {
  if (!valeur) return '—';
  const date = new Date(valeur);
  if (Number.isNaN(date.getTime())) return '—';
  return `${date.toLocaleDateString('fr-FR')} à ${date.toLocaleTimeString('fr-FR', {
    hour: '2-digit',
    minute: '2-digit',
  })}`;
}

/**
 * Construit le HTML autonome d'un reçu de commande (imprimable / PDF).
 * Toutes les valeurs sont échappées ; aucune ressource externe n'est chargée.
 */
export function construireRecuCommande(commande) {
  if (!commande) return '';
  const lignes = Array.isArray(commande.lignes) ? commande.lignes : [];
  const mode = commande.modeLivraison === 'LIVRAISON' ? 'Livraison à domicile' : 'Retrait en boutique';

  const lignesHtml = lignes
    .map((ligne) => {
      const qte = Number(ligne.qte || 0);
      const prix = Number(ligne.prixUnit || 0);
      return `<tr>
        <td>${echapperHtml(ligne.produitNom || 'Produit')}</td>
        <td style="text-align:center">${qte}</td>
        <td style="text-align:right">${formatMontant(prix)} FCFA</td>
        <td style="text-align:right">${formatMontant(qte * prix)} FCFA</td>
      </tr>`;
    })
    .join('');

  const remise = Number(commande.remise || 0);
  const remiseHtml = remise > 0
    ? `<tr><td>Remise</td><td style="text-align:right;color:#c62828">− ${formatMontant(remise)} FCFA</td></tr>`
    : '';

  const livraisonHtml =
    commande.modeLivraison === 'LIVRAISON'
      ? `<p style="margin:4px 0"><strong>Adresse de livraison :</strong> ${echapperHtml(commande.adresseLivraison || '—')}</p>
         ${commande.telephoneLivraison ? `<p style="margin:4px 0"><strong>Téléphone :</strong> ${echapperHtml(commande.telephoneLivraison)}</p>` : ''}`
      : '';

  return `
  <div style="max-width:720px;margin:0 auto;color:#1f2937;font-size:13px;line-height:1.5">
    <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:16px;border-bottom:2px solid #1d4ed8;padding-bottom:12px">
      <div>
        <div style="font-size:19px;font-weight:800;letter-spacing:0.4px">CHAMS ENTREPRISE GROUPS</div>
        <div style="color:#6b7280">Distribution — Abidjan</div>
      </div>
      <div style="text-align:right">
        <div style="font-size:16px;font-weight:800">REÇU DE COMMANDE</div>
        <div>N° <strong>${echapperHtml(commande.num || '—')}</strong></div>
        <div>${echapperHtml(formatDateCourte(commande.date))}</div>
      </div>
    </div>

    <div style="display:flex;justify-content:space-between;gap:16px;flex-wrap:wrap;margin:14px 0">
      <div>
        <div><strong>Client :</strong> ${echapperHtml(commande.clientNom || '—')}</div>
        <div><strong>Statut :</strong> ${echapperHtml(STATUTS[commande.statut] || commande.statut || '—')}</div>
        <div><strong>Paiement :</strong> ${echapperHtml(PAIEMENTS[commande.paiementStatut] || commande.paiementStatut || '—')}</div>
      </div>
      <div style="text-align:right">
        <div><strong>Mode de réception :</strong> ${echapperHtml(mode)}</div>
        ${livraisonHtml}
      </div>
    </div>

    <table style="width:100%;border-collapse:collapse;margin-top:8px">
      <thead>
        <tr style="background:#eff6ff">
          <th style="text-align:left;padding:8px;border:1px solid #d1d5db">Produit</th>
          <th style="text-align:center;padding:8px;border:1px solid #d1d5db;width:56px">Qté</th>
          <th style="text-align:right;padding:8px;border:1px solid #d1d5db;width:120px">Prix unitaire</th>
          <th style="text-align:right;padding:8px;border:1px solid #d1d5db;width:120px">Montant</th>
        </tr>
      </thead>
      <tbody>${lignesHtml || '<tr><td colspan="4" style="padding:10px;text-align:center;border:1px solid #d1d5db">Aucune ligne</td></tr>'}</tbody>
    </table>

    <table style="width:100%;margin-top:12px;border-collapse:collapse">
      <tr><td>Sous-total</td><td style="text-align:right">${formatMontant(commande.subtotal)} FCFA</td></tr>
      ${remiseHtml}
      <tr>
        <td style="font-size:15px;font-weight:800;padding-top:6px;border-top:2px solid #1f2937">TOTAL</td>
        <td style="text-align:right;font-size:15px;font-weight:800;padding-top:6px;border-top:2px solid #1f2937">${formatMontant(commande.total)} FCFA</td>
      </tr>
      <tr><td>Montant payé</td><td style="text-align:right">${formatMontant(commande.montantPaye)} FCFA</td></tr>
    </table>

    ${commande.notes ? `<p style="margin-top:12px"><strong>Note :</strong> ${echapperHtml(commande.notes)}</p>` : ''}

    <p style="margin-top:18px;color:#6b7280;font-size:11px">
      Reçu généré le ${echapperHtml(formatHorodatage(new Date()))}. Les montants sont exprimés en francs CFA (XOF).
    </p>
  </div>`;
}

/**
 * Construit le HTML autonome d'un reçu de paiement (encaissement) imprimable / PDF.
 * `paiement` : { id, montant, mode, reference, date } ; `commande` : { num, clientNom, total, montantPaye, paiementStatut }.
 * Toutes les valeurs sont échappées ; aucune ressource externe n'est chargée.
 */
export function construireRecuPaiement(paiement, commande) {
  if (!paiement) return '';
  const infos = commande || {};
  const montant = Number(paiement.montant || 0);
  const total = Number(infos.total || 0);
  const dejaPaye = Number(infos.montantPaye || 0);
  const reste = Math.max(0, total - dejaPaye);
  const datePaiement = paiement.date || paiement.createdAt || new Date();
  const numeroRecu = paiement.id ? String(paiement.id).slice(0, 8).toUpperCase() : '—';

  return `
  <div style="max-width:720px;margin:0 auto;color:#1f2937;font-size:13px;line-height:1.5">
    <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:16px;border-bottom:2px solid #1d4ed8;padding-bottom:12px">
      <div>
        <div style="font-size:19px;font-weight:800;letter-spacing:0.4px">CHAMS ENTREPRISE GROUPS</div>
        <div style="color:#6b7280">Distribution — Abidjan</div>
      </div>
      <div style="text-align:right">
        <div style="font-size:16px;font-weight:800">REÇU DE PAIEMENT</div>
        <div>Reçu n° <strong>${echapperHtml(numeroRecu)}</strong></div>
        <div>${echapperHtml(formatHorodatage(datePaiement))}</div>
      </div>
    </div>

    <div style="display:flex;justify-content:space-between;gap:16px;flex-wrap:wrap;margin:14px 0">
      <div>
        <div><strong>Client :</strong> ${echapperHtml(infos.clientNom || '—')}</div>
        <div><strong>Commande :</strong> ${echapperHtml(infos.num || '—')}</div>
      </div>
      <div style="text-align:right">
        <div><strong>Mode de paiement :</strong> ${echapperHtml(modePaiementLabel(paiement.mode))}</div>
        <div><strong>Référence :</strong> ${echapperHtml(paiement.reference || '—')}</div>
      </div>
    </div>

    <div style="border:2px solid #1d4ed8;border-radius:10px;background:#eff6ff;padding:14px 16px;margin:12px 0;display:flex;justify-content:space-between;align-items:center;gap:12px">
      <div style="font-size:13px;font-weight:700;text-transform:uppercase;letter-spacing:0.5px;color:#1d4ed8">Montant reçu</div>
      <div style="font-size:24px;font-weight:800">${formatMontant(montant)} FCFA</div>
    </div>

    <table style="width:100%;margin-top:8px;border-collapse:collapse">
      <tr><td style="padding:4px 0">Total de la commande</td><td style="text-align:right">${formatMontant(total)} FCFA</td></tr>
      <tr><td style="padding:4px 0">Total déjà payé</td><td style="text-align:right">${formatMontant(dejaPaye)} FCFA</td></tr>
      <tr>
        <td style="padding:6px 0;font-weight:800;border-top:2px solid #1f2937">Reste à payer</td>
        <td style="text-align:right;padding:6px 0;font-weight:800;border-top:2px solid #1f2937">${formatMontant(reste)} FCFA</td>
      </tr>
      <tr><td style="padding:4px 0">Statut de paiement</td><td style="text-align:right">${echapperHtml(paiementLabel(infos.paiementStatut))}</td></tr>
    </table>

    <div style="display:flex;justify-content:space-between;gap:24px;margin-top:32px;color:#374151">
      <div style="flex:1;border-top:1px solid #9ca3af;padding-top:6px;font-size:12px">Signature du client</div>
      <div style="flex:1;border-top:1px solid #9ca3af;padding-top:6px;font-size:12px;text-align:right">Cachet de l'entreprise</div>
    </div>

    <p style="margin-top:18px;color:#6b7280;font-size:11px">
      Ce reçu atteste du paiement mentionné ci-dessus. Situation de la commande à la date d'édition du document
      (${echapperHtml(formatHorodatage(new Date()))}). Les montants sont exprimés en francs CFA (XOF).
    </p>
  </div>`;
}

export { STATUTS as STATUTS_COMMANDE, PAIEMENTS as PAIEMENTS_COMMANDE, formatHorodatage };
