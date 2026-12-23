import { echapperHtml, formatMontant, formatDateCourte } from './documents';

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

export { STATUTS as STATUTS_COMMANDE, PAIEMENTS as PAIEMENTS_COMMANDE, formatHorodatage };
