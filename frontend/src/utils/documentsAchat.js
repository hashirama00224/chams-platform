import {
  echapperHtml,
  formatMontant,
  formatDateCourte,
  urlLogoAbsolue,
} from './documents';

/**
 * Documents imprimables liés aux achats (Chantier 4).
 *
 * - Un achat manuel (saisi en comptabilité/magasin) donne un BON DE RÉCEPTION.
 * - Une commande fournisseur générée depuis les suggestions de stock donne un
 *   BON DE COMMANDE FOURNISSEUR, avec le suivi des quantités commandées/reçues.
 *
 * Toutes les valeurs venant de la base sont échappées avant insertion dans le
 * HTML ; le document final ne contient aucun script inline (compatible CSP).
 */

const BLEU = '#0D47A1';
const BLEU_CLAIR = '#1565C0';

function toNombre(valeur) {
  const n = Number(valeur);
  return Number.isFinite(n) ? n : 0;
}

/** Vrai si l'achat est une commande fournisseur générée (et non un achat direct). */
export function estCommandeFournisseur(achat) {
  if (!achat) return false;
  return (
    Boolean(achat.estApprovisionnement) ||
    String(achat.notes || '').includes('générée automatiquement')
  );
}

/** Numéro lisible et stable d'un achat (début de l'UUID). */
export function numeroAchat(achat) {
  const id = String(achat?.id || '');
  return id ? id.slice(0, 8).toUpperCase() : '—';
}

/** Calcule le statut de réception d'une commande fournisseur à partir des lignes. */
export function statutReception(achat) {
  const lignes = Array.isArray(achat?.lignes) ? achat.lignes : [];
  const commandees = lignes.reduce((s, l) => s + toNombre(l?.qte), 0);
  const recues = lignes.reduce((s, l) => s + toNombre(l?.qteRecue), 0);
  if (!lignes.length || recues <= 0) {
    return {
      code: 'EN_ATTENTE',
      libelle: 'À réceptionner',
      couleur: '#E65100',
      fond: '#FFF3E0',
      commandees,
      recues,
      restantes: Math.max(0, commandees - recues),
    };
  }
  if (lignes.every((l) => toNombre(l?.qteRecue) >= toNombre(l?.qte))) {
    return {
      code: 'RECEPTIONNEE',
      libelle: 'Réceptionnée',
      couleur: '#1B5E20',
      fond: '#E8F5E9',
      commandees,
      recues,
      restantes: 0,
    };
  }
  return {
    code: 'PARTIELLE',
    libelle: 'Partiellement reçue',
    couleur: '#795548',
    fond: '#FFF9C4',
    commandees,
    recues,
    restantes: Math.max(0, commandees - recues),
  };
}

/** Titre de la fenêtre d'impression / du PDF. */
export function titreDocumentAchat(achat) {
  const base = estCommandeFournisseur(achat)
    ? 'Bon de commande fournisseur'
    : 'Bon de réception';
  return `${base} ${numeroAchat(achat)}`;
}

/**
 * Construit le HTML autonome d'un document d'achat imprimable.
 * @param {object} achat Achat avec `lignes` (et idéalement `fournisseur`).
 * @param {object} entreprise Paramètres de l'entreprise (nom, adresse, logo...).
 * @param {{ logoAbsolue?: string }} options
 * @returns {string}
 */
export function construireDocumentAchat(achat, entreprise = {}, options = {}) {
  if (!achat) return '';
  const e = entreprise || {};
  const estCommande = estCommandeFournisseur(achat);
  const titre = estCommande ? 'BON DE COMMANDE FOURNISSEUR' : 'BON DE RÉCEPTION';
  const logo = options.logoAbsolue || urlLogoAbsolue(e.logoUrl);
  const nomEntreprise = e.nomEntreprise || 'CHAMS ENTREPRISE GROUPS';
  const lignes = Array.isArray(achat.lignes) ? achat.lignes : [];
  const fournisseur = achat.fournisseur || null;
  const nomFournisseur =
    fournisseur?.nom || (estCommande ? 'Fournisseur non renseigné' : 'Fournisseur non renseigné');
  const statut = statutReception(achat);
  const sommeLignes = lignes.reduce(
    (s, l) => s + toNombre(l?.qte) * toNombre(l?.prixUnit),
    0,
  );
  const totalGeneral = achat.total != null ? toNombre(achat.total) : sommeLignes;

  const identifiants = [
    e.rccm ? `RCCM : ${echapperHtml(e.rccm)}` : '',
    e.compteContribuable ? `CC : ${echapperHtml(e.compteContribuable)}` : '',
  ]
    .filter(Boolean)
    .join(' · ');

  const coordonnees = [
    e.adresse ? echapperHtml(e.adresse) : "Abidjan, Côte d'Ivoire",
    e.telephone ? `Tél : ${echapperHtml(e.telephone)}` : '',
    e.email ? `Email : ${echapperHtml(e.email)}` : '',
  ]
    .filter(Boolean)
    .map((ligne) => `<div style="font-size:12px;color:#546E7A;">${ligne}</div>`)
    .join('');

  const lignesHtml = lignes
    .map((l, i) => {
      const fond = i % 2 === 0 ? '#ffffff' : '#F4F6F9';
      const nom = echapperHtml(l?.produit?.nom || l?.produitNom || 'Produit');
      const ref = l?.produit?.ref || l?.produit?.codeBarres || '';
      const nomCell = `<td style="padding:9px 12px;font-size:13px;border-bottom:1px solid #ECEFF1;background:${fond};">${nom}${
        ref
          ? `<div style="font-size:11px;color:#78909C;">${echapperHtml(ref)}</div>`
          : ''
      }</td>`;
      const prixUnitHtml = `<td style="padding:9px 12px;text-align:right;font-size:13px;border-bottom:1px solid #ECEFF1;background:${fond};">${formatMontant(
        l?.prixUnit,
      )} FCFA</td>`;
      const totalHtml = `<td style="padding:9px 12px;text-align:right;font-size:13px;font-weight:700;border-bottom:1px solid #ECEFF1;background:${fond};">${formatMontant(
        toNombre(l?.qte) * toNombre(l?.prixUnit),
      )} FCFA</td>`;
      if (estCommande) {
        const qte = toNombre(l?.qte);
        const recue = toNombre(l?.qteRecue);
        const restant = Math.max(0, qte - recue);
        const cellStyle = `padding:9px 12px;text-align:center;font-size:13px;border-bottom:1px solid #ECEFF1;background:${fond};`;
        const restantStyle = `padding:9px 12px;text-align:center;font-size:13px;font-weight:700;border-bottom:1px solid #ECEFF1;background:${fond};color:${
          restant > 0 ? '#E65100' : '#1B5E20'
        };`;
        return `<tr>${nomCell}<td style="${cellStyle}">${qte}</td><td style="${cellStyle}">${recue}</td><td style="${restantStyle}">${restant}</td>${prixUnitHtml}${totalHtml}</tr>`;
      }
      const cellStyle = `padding:9px 12px;text-align:center;font-size:13px;border-bottom:1px solid #ECEFF1;background:${fond};`;
      return `<tr>${nomCell}<td style="${cellStyle}">${toNombre(l?.qte)}</td>${prixUnitHtml}${totalHtml}</tr>`;
    })
    .join('');

  const entetes = estCommande
    ? `<th style="padding:10px 12px;text-align:left;font-size:12px;">Produit</th>
       <th style="padding:10px 12px;text-align:center;font-size:12px;">Qté commandée</th>
       <th style="padding:10px 12px;text-align:center;font-size:12px;">Qté reçue</th>
       <th style="padding:10px 12px;text-align:center;font-size:12px;">Restant</th>
       <th style="padding:10px 12px;text-align:right;font-size:12px;">Prix unit.</th>
       <th style="padding:10px 12px;text-align:right;font-size:12px;">Total</th>`
    : `<th style="padding:10px 12px;text-align:left;font-size:12px;">Produit</th>
       <th style="padding:10px 12px;text-align:center;font-size:12px;">Quantité reçue</th>
       <th style="padding:10px 12px;text-align:right;font-size:12px;">Prix unit.</th>
       <th style="padding:10px 12px;text-align:right;font-size:12px;">Total</th>`;

  const infosDroite = estCommande
    ? `<div style="font-size:13px;margin-bottom:6px;">
         <strong>Statut :</strong>
         <span style="display:inline-block;padding:2px 8px;border-radius:10px;font-size:12px;font-weight:700;color:${
           statut.couleur
         };background:${statut.fond};">${statut.libelle}</span>
       </div>
       <div style="font-size:13px;"><strong>Commandé :</strong> ${statut.commandees} · <strong>Reçu :</strong> ${statut.recues} · <strong>Restant :</strong> ${statut.restantes}</div>
       <div style="font-size:13px;margin-top:4px;"><strong>Notes :</strong> ${echapperHtml(achat.notes || '—')}</div>`
    : `<div style="font-size:13px;"><strong>Mode de paiement :</strong> ${echapperHtml(achat.modePaiement || '—')}</div>
       <div style="font-size:13px;margin-top:4px;"><strong>Notes :</strong> ${echapperHtml(achat.notes || '—')}</div>`;

  const infosDroiteTitre = estCommande ? 'Suivi de la commande' : 'Réception';

  const signatures = estCommande
    ? `<div style="text-align:center;">
         <div style="font-size:12px;font-weight:700;color:${BLEU};margin-bottom:48px;">Émis par (magasin / achats)</div>
         <div style="border-top:1px solid #263238;padding-top:6px;font-size:11px;color:#78909C;font-style:italic;">Nom + Signature</div>
       </div>
       <div style="text-align:center;">
         <div style="font-size:12px;font-weight:700;color:${BLEU};margin-bottom:6px;">Visa de la direction</div>
         <div style="font-size:10px;color:#78909C;font-style:italic;margin-bottom:36px;">Bon pour accord</div>
         <div style="border-top:1px solid #263238;padding-top:6px;font-size:11px;color:#78909C;font-style:italic;">Cachet + Signature</div>
       </div>`
    : `<div style="text-align:center;">
         <div style="font-size:12px;font-weight:700;color:${BLEU};margin-bottom:48px;">Livré par (fournisseur)</div>
         <div style="border-top:1px solid #263238;padding-top:6px;font-size:11px;color:#78909C;font-style:italic;">Nom + Signature</div>
       </div>
       <div style="text-align:center;">
         <div style="font-size:12px;font-weight:700;color:${BLEU};margin-bottom:6px;">Reçu par (magasinier)</div>
         <div style="font-size:10px;color:#78909C;font-style:italic;margin-bottom:36px;">Marchandises vérifiées et conformes</div>
         <div style="border-top:1px solid #263238;padding-top:6px;font-size:11px;color:#78909C;font-style:italic;">Cachet + Signature</div>
       </div>`;

  const mention = estCommande
    ? `Ce bon de commande engage ${echapperHtml(nomEntreprise)} auprès du fournisseur.`
    : `Ce bon de réception fait foi de l'entrée des marchandises en stock — ${echapperHtml(nomEntreprise)}`;

  return `<div class="paper-doc" style="padding:28px;font-family:'Segoe UI',Arial,sans-serif;max-width:760px;margin:0 auto;background:white;color:#263238;border-radius:8px;">
  <div style="display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:20px;padding-bottom:16px;border-bottom:3px solid ${BLEU};">
    <div style="display:flex;align-items:center;gap:12px;">
      <img src="${echapperHtml(logo)}" alt="Logo" style="width:64px;height:64px;object-fit:contain;">
      <div>
        <div style="font-size:21px;font-weight:900;color:${BLEU};letter-spacing:1px;">${echapperHtml(nomEntreprise)}</div>
        <div style="font-size:12px;color:#546E7A;">${echapperHtml(e.slogan || 'Société de distribution')}</div>
        ${coordonnees}
        ${identifiants ? `<div style="font-size:11px;color:#78909C;">${identifiants}</div>` : ''}
      </div>
    </div>
    <div style="text-align:right;">
      <div style="font-size:18px;font-weight:700;color:${BLEU};">${titre}</div>
      <div style="font-size:13px;margin-top:4px;"><strong>N° :</strong> ${echapperHtml(numeroAchat(achat))}</div>
      <div style="font-size:13px;"><strong>Date :</strong> ${formatDateCourte(achat.date)}</div>
      <div style="font-size:13px;"><strong>Établi le :</strong> ${formatDateCourte(achat.createdAt || new Date())}</div>
    </div>
  </div>

  <div class="doc-grid-2" style="display:grid;grid-template-columns:1fr 1fr;gap:16px;margin-bottom:20px;">
    <div style="background:#E3F2FD;padding:14px;border-radius:8px;">
      <div style="font-size:11px;font-weight:700;color:${BLEU_CLAIR};margin-bottom:8px;text-transform:uppercase;">Fournisseur</div>
      <div style="font-weight:700;font-size:14px;">${echapperHtml(nomFournisseur)}</div>
      ${fournisseur?.telephone ? `<div style="font-size:12px;color:#546E7A;margin-top:4px;">Tél : ${echapperHtml(fournisseur.telephone)}</div>` : ''}
      ${fournisseur?.email ? `<div style="font-size:12px;color:#546E7A;">Email : ${echapperHtml(fournisseur.email)}</div>` : ''}
      ${fournisseur?.adresse ? `<div style="font-size:12px;color:#546E7A;">${echapperHtml(fournisseur.adresse)}</div>` : ''}
    </div>
    <div style="background:#F4F6F9;padding:14px;border-radius:8px;">
      <div style="font-size:11px;font-weight:700;color:#546E7A;margin-bottom:8px;text-transform:uppercase;">${infosDroiteTitre}</div>
      ${infosDroite}
    </div>
  </div>

  <table style="width:100%;border-collapse:collapse;margin-bottom:16px;">
    <thead>
      <tr style="background:${BLEU_CLAIR};color:white;">${entetes}</tr>
    </thead>
    <tbody>
      ${
        lignesHtml ||
        `<tr><td colspan="${estCommande ? 6 : 4}" style="padding:14px;text-align:center;font-size:13px;color:#78909C;">Aucune ligne</td></tr>`
      }
    </tbody>
  </table>

  <div style="display:flex;justify-content:flex-end;margin-bottom:24px;">
    <div style="min-width:250px;">
      <div style="display:flex;justify-content:space-between;padding:12px;background:${BLEU};border-radius:6px;color:white;font-weight:700;font-size:16px;">
        <span>TOTAL</span><span>${formatMontant(totalGeneral)} FCFA</span>
      </div>
    </div>
  </div>

  <div class="doc-grid-2" style="display:grid;grid-template-columns:1fr 1fr;gap:24px;margin-top:30px;padding-top:20px;border-top:1px solid #ECEFF1;">
    ${signatures}
  </div>

  <div style="text-align:center;margin-top:20px;font-size:11px;color:#90A4AE;border-top:1px solid #ECEFF1;padding-top:12px;">
    ${mention} — ${echapperHtml(e.adresse || "Abidjan, Côte d'Ivoire")}
  </div>
</div>`;
}
