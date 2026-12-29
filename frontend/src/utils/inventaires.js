import {
  echapperHtml,
  formatMontant,
  formatDateCourte,
  urlLogoAbsolue,
} from './documents';
import { nomUtilisateur } from './mouvements';

/**
 * Inventaire physique (Chantier 5) : libellés, calculs d'écarts et documents
 * imprimables (fiche de comptage + procès-verbal d'inventaire).
 *
 * Toutes les valeurs venant de la base sont échappées avant insertion dans le
 * HTML ; les documents ne contiennent aucun script inline (compatible CSP).
 */

export const STATUTS_INVENTAIRE = {
  EN_COURS: { libelle: 'En cours', classe: 'badge-or' },
  VALIDE: { libelle: 'Validé', classe: 'badge-vert' },
  ANNULE: { libelle: 'Annulé', classe: 'badge-gris' },
};

const BLEU = '#0D47A1';
const BLEU_CLAIR = '#1565C0';

function toNombre(valeur) {
  const n = Number(valeur);
  return Number.isFinite(n) ? n : 0;
}

export function libelleStatutInventaire(statut) {
  return STATUTS_INVENTAIRE[String(statut || '').toUpperCase()]?.libelle || statut || '—';
}

export function classeStatutInventaire(statut) {
  return STATUTS_INVENTAIRE[String(statut || '').toUpperCase()]?.classe || 'badge-gris';
}

/** Seul un inventaire en cours peut encore être compté, modifié ou validé. */
export function estInventaireModifiable(inventaire) {
  return String(inventaire?.statut || '').toUpperCase() === 'EN_COURS';
}

/** Vrai si la ligne porte une quantité physique comptée (0 compris). */
export function estLigneComptee(ligne) {
  const valeur = ligne?.stockCompte;
  return valeur !== null && valeur !== undefined && valeur !== '';
}

/** Écart entre quantité comptée et stock théorique (null si non comptée). */
export function calculerEcart(stockCompte, stockTheorique) {
  if (stockCompte === null || stockCompte === undefined || stockCompte === '') return null;
  const compte = Number(stockCompte);
  if (!Number.isFinite(compte)) return null;
  return compte - toNombre(stockTheorique);
}

/** Affichage signé d'un écart : « +2 », « -3 », « 0 » ou « — ». */
export function formaterEcart(ecart) {
  if (ecart === null || ecart === undefined || ecart === '') return '—';
  const n = Number(ecart);
  if (!Number.isFinite(n)) return '—';
  return `${n > 0 ? '+' : ''}${n}`;
}

/** Valorisation d'un écart au prix d'achat (positive en plus, négative en moins). */
export function valoriserEcart(ligne) {
  const ecart =
    ligne?.ecart !== null && ligne?.ecart !== undefined
      ? Number(ligne.ecart)
      : calculerEcart(ligne?.stockCompte, ligne?.stockTheorique);
  if (ecart === null || ecart === undefined || !Number.isFinite(ecart)) return 0;
  return ecart * toNombre(ligne?.prixAchat);
}

/** Montant signé prêt à afficher, ex. « +2 000 FCFA » ou « -3 000 FCFA ». */
export function formaterMontantSigne(valeur, avecDevise = true) {
  const n = Number(valeur) || 0;
  const signe = n > 0 ? '+' : n < 0 ? '-' : '';
  const montant = formatMontant(Math.abs(n));
  return `${signe}${montant}${avecDevise ? ' FCFA' : ''}`;
}

/** Synthèse d'un inventaire à partir de ses lignes (mêmes règles que l'API). */
export function calculerResumeInventaire(lignes = []) {
  const resume = {
    nbLignes: 0,
    nbComptes: 0,
    nbNonComptes: 0,
    nbEcarts: 0,
    nbSurplus: 0,
    nbManquants: 0,
    unitesSurplus: 0,
    unitesManquant: 0,
    valorisationSurplus: 0,
    valorisationManquant: 0,
    valorisationNette: 0,
  };
  for (const ligne of Array.isArray(lignes) ? lignes : []) {
    resume.nbLignes += 1;
    if (!estLigneComptee(ligne)) {
      resume.nbNonComptes += 1;
      continue;
    }
    resume.nbComptes += 1;
    const ecart =
      ligne.ecart !== null && ligne.ecart !== undefined
        ? Number(ligne.ecart)
        : calculerEcart(ligne.stockCompte, ligne.stockTheorique);
    if (!ecart) continue;
    resume.nbEcarts += 1;
    const valeur = ecart * toNombre(ligne.prixAchat);
    if (ecart > 0) {
      resume.nbSurplus += 1;
      resume.unitesSurplus += ecart;
      resume.valorisationSurplus += valeur;
    } else {
      resume.nbManquants += 1;
      resume.unitesManquant += Math.abs(ecart);
      resume.valorisationManquant += Math.abs(valeur);
    }
  }
  resume.valorisationNette = resume.valorisationSurplus - resume.valorisationManquant;
  return resume;
}

/** Portée lisible d'un inventaire (catégorie ciblée ou tous les produits). */
export function libellePortee(inventaire) {
  return inventaire?.categorie
    ? `Catégorie : ${inventaire.categorie}`
    : 'Tous les produits';
}

function identifiantsEntreprise(entreprise) {
  return [
    entreprise?.rccm ? `RCCM : ${echapperHtml(entreprise.rccm)}` : '',
    entreprise?.compteContribuable ? `CC : ${echapperHtml(entreprise.compteContribuable)}` : '',
  ]
    .filter(Boolean)
    .join(' · ');
}

function coordonneesEntreprise(entreprise) {
  return [
    entreprise?.adresse ? echapperHtml(entreprise.adresse) : "Abidjan, Côte d'Ivoire",
    entreprise?.telephone ? `Tél : ${echapperHtml(entreprise.telephone)}` : '',
    entreprise?.email ? `Email : ${echapperHtml(entreprise.email)}` : '',
  ]
    .filter(Boolean)
    .map((ligne) => `<div style="font-size:12px;color:#546E7A;">${ligne}</div>`)
    .join('');
}

function badgeStatut(statut) {
  const libelle = echapperHtml(libelleStatutInventaire(statut));
  const styles = {
    EN_COURS: 'color:#E65100;background:#FFF3E0;',
    VALIDE: 'color:#1B5E20;background:#E8F5E9;',
    ANNULE: 'color:#546E7A;background:#ECEFF1;',
  };
  const style = styles[String(statut || '').toUpperCase()] || styles.ANNULE;
  return `<span style="display:inline-block;padding:2px 8px;border-radius:10px;font-size:12px;font-weight:700;${style}">${libelle}</span>`;
}

function enTeteDocument(inventaire, entreprise, options, titre) {
  const e = entreprise || {};
  const logo = options.logoAbsolue || urlLogoAbsolue(e.logoUrl);
  const nomEntreprise = e.nomEntreprise || 'CHAMS ENTREPRISE GROUPS';
  const identifiants = identifiantsEntreprise(e);
  const coordonnees = coordonneesEntreprise(e);
  const numero = echapperHtml(inventaire?.num || '—');
  const dateOuverture = formatDateCourte(inventaire?.createdAt || new Date());
  return `<div style="display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:20px;padding-bottom:16px;border-bottom:3px solid ${BLEU};">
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
      <div style="font-size:13px;margin-top:4px;"><strong>N° :</strong> ${numero}</div>
      <div style="font-size:13px;"><strong>Ouvert le :</strong> ${dateOuverture}</div>
      <div style="font-size:13px;margin-top:4px;"><strong>Statut :</strong> ${badgeStatut(inventaire?.statut)}</div>
    </div>
  </div>`;
}

function piedDocument(entreprise, mention) {
  const e = entreprise || {};
  return `<div style="text-align:center;margin-top:20px;font-size:11px;color:#90A4AE;border-top:1px solid #ECEFF1;padding-top:12px;">
    ${mention} — ${echapperHtml(e.adresse || "Abidjan, Côte d'Ivoire")}
  </div>`;
}

function lignesInventaire(inventaire) {
  return Array.isArray(inventaire?.lignes) ? inventaire.lignes : [];
}

function nomProduitLigne(ligne) {
  return ligne?.produitNom || 'Produit';
}

function referenceLigne(ligne) {
  return [ligne?.produitRef, ligne?.codeBarres].filter(Boolean).join(' · ');
}

// ============================================================
// Fiche de comptage (vierge, pour le comptage physique)
// ============================================================

export function titreFicheComptage(inventaire) {
  return `Fiche de comptage ${inventaire?.num || ''}`.trim();
}

export function construireFicheComptage(inventaire, entreprise = {}, options = {}) {
  if (!inventaire) return '';
  const e = entreprise || {};
  const nomEntreprise = e.nomEntreprise || 'CHAMS ENTREPRISE GROUPS';
  const lignes = lignesInventaire(inventaire);
  const auteur = nomUtilisateur(inventaire.utilisateur);

  const corps = lignes
    .map((ligne, index) => {
      const fond = index % 2 === 0 ? '#ffffff' : '#F4F6F9';
      const reference = referenceLigne(ligne);
      const nomCell = `<td style="padding:10px 12px;font-size:13px;border-bottom:1px solid #ECEFF1;background:${fond};">
        ${echapperHtml(nomProduitLigne(ligne))}
        ${reference ? `<div style="font-size:11px;color:#78909C;">${echapperHtml(reference)}</div>` : ''}
      </td>`;
      const texte = `padding:10px 12px;font-size:12px;border-bottom:1px solid #ECEFF1;background:${fond};color:#546E7A;`;
      const caseVide = `padding:10px 12px;border-bottom:1px solid #ECEFF1;background:${fond};`;
      return `<tr>
        <td style="padding:10px 8px;text-align:center;font-size:12px;color:#78909C;border-bottom:1px solid #ECEFF1;background:${fond};">${index + 1}</td>
        ${nomCell}
        <td style="${texte}">${echapperHtml(ligne.categorie || '—')}</td>
        <td style="${texte}text-align:center;">${echapperHtml(ligne.unite || '—')}</td>
        <td style="${caseVide}"><div style="border:1px solid #B0BEC5;border-radius:4px;height:24px;min-width:70px;background:#fff;"></div></td>
        <td style="${caseVide}"><div style="border-bottom:1px solid #CFD8DC;height:18px;"></div></td>
      </tr>`;
    })
    .join('');

  const notesHtml = inventaire.notes
    ? `<div style="background:#FFF8E1;border:1px solid #FFE082;border-radius:8px;padding:12px 14px;margin-bottom:18px;font-size:12.5px;">
         <strong style="color:#795548;">Consignes / notes :</strong> ${echapperHtml(inventaire.notes)}
       </div>`
    : '';

  return `<div class="paper-doc" style="padding:28px;font-family:'Segoe UI',Arial,sans-serif;max-width:820px;margin:0 auto;background:white;color:#263238;border-radius:8px;">
  ${enTeteDocument(inventaire, e, options, 'FICHE DE COMPTAGE')}

  <div class="doc-grid-2" style="display:grid;grid-template-columns:1fr 1fr;gap:16px;margin-bottom:18px;">
    <div style="background:#E3F2FD;padding:14px;border-radius:8px;">
      <div style="font-size:11px;font-weight:700;color:${BLEU_CLAIR};margin-bottom:8px;text-transform:uppercase;">Portée de l'inventaire</div>
      <div style="font-weight:700;font-size:14px;">${echapperHtml(libellePortee(inventaire))}</div>
      ${inventaire.libelle ? `<div style="font-size:12.5px;color:#546E7A;margin-top:4px;">${echapperHtml(inventaire.libelle)}</div>` : ''}
      <div style="font-size:12.5px;color:#546E7A;margin-top:6px;"><strong>Produits à compter :</strong> ${lignes.length}</div>
    </div>
    <div style="background:#F4F6F9;padding:14px;border-radius:8px;">
      <div style="font-size:11px;font-weight:700;color:#546E7A;margin-bottom:8px;text-transform:uppercase;">Organisation du comptage</div>
      <div style="font-size:12.5px;"><strong>Ouvert par :</strong> ${echapperHtml(auteur)}</div>
      <div style="font-size:12.5px;margin-top:4px;"><strong>Date d'ouverture :</strong> ${formatDateCourte(inventaire.createdAt)}</div>
      <div style="font-size:12.5px;margin-top:4px;color:#546E7A;font-style:italic;">Comptage à l'aveugle : le stock théorique n'est pas reporté sur cette fiche.</div>
    </div>
  </div>

  <table style="width:100%;border-collapse:collapse;margin-bottom:18px;">
    <thead>
      <tr style="background:${BLEU_CLAIR};color:white;">
        <th style="padding:10px 8px;text-align:center;font-size:12px;width:32px;">#</th>
        <th style="padding:10px 12px;text-align:left;font-size:12px;">Produit</th>
        <th style="padding:10px 12px;text-align:left;font-size:12px;">Catégorie</th>
        <th style="padding:10px 12px;text-align:center;font-size:12px;">Unité</th>
        <th style="padding:10px 12px;text-align:left;font-size:12px;width:110px;">Quantité comptée</th>
        <th style="padding:10px 12px;text-align:left;font-size:12px;width:150px;">Observation</th>
      </tr>
    </thead>
    <tbody>
      ${
        corps ||
        `<tr><td colspan="6" style="padding:14px;text-align:center;font-size:13px;color:#78909C;">Aucun produit à compter</td></tr>`
      }
    </tbody>
  </table>

  ${notesHtml}

  <div class="doc-grid-2" style="display:grid;grid-template-columns:1fr 1fr;gap:24px;margin-top:30px;padding-top:20px;border-top:1px solid #ECEFF1;">
    <div style="text-align:center;">
      <div style="font-size:12px;font-weight:700;color:${BLEU};margin-bottom:48px;">Compté par (magasinier)</div>
      <div style="border-top:1px solid #263238;padding-top:6px;font-size:11px;color:#78909C;font-style:italic;">Nom, date + Signature</div>
    </div>
    <div style="text-align:center;">
      <div style="font-size:12px;font-weight:700;color:${BLEU};margin-bottom:48px;">Vérifié par (responsable)</div>
      <div style="border-top:1px solid #263238;padding-top:6px;font-size:11px;color:#78909C;font-style:italic;">Nom, date + Signature</div>
    </div>
  </div>

  ${piedDocument(e, `Fiche de comptage — ${echapperHtml(nomEntreprise)}`)}
</div>`;
}

// ============================================================
// Procès-verbal d'inventaire
// ============================================================

export function titrePvInventaire(inventaire) {
  return `PV d'inventaire ${inventaire?.num || ''}`.trim();
}

export function construirePvInventaire(inventaire, entreprise = {}, options = {}) {
  if (!inventaire) return '';
  const e = entreprise || {};
  const nomEntreprise = e.nomEntreprise || 'CHAMS ENTREPRISE GROUPS';
  const lignes = lignesInventaire(inventaire);
  const resume = calculerResumeInventaire(lignes);
  const statut = String(inventaire.statut || '').toUpperCase();

  const corps = lignes
    .map((ligne, index) => {
      const fond = index % 2 === 0 ? '#ffffff' : '#F4F6F9';
      const base = `padding:9px 12px;font-size:13px;border-bottom:1px solid #ECEFF1;background:${fond};`;
      const centre = `${base}text-align:center;`;
      const droite = `${base}text-align:right;white-space:nowrap;`;
      const comptee = estLigneComptee(ligne);
      const ecart = comptee
        ? ligne.ecart !== null && ligne.ecart !== undefined
          ? Number(ligne.ecart)
          : calculerEcart(ligne.stockCompte, ligne.stockTheorique)
        : null;
      const couleurEcart = ecart > 0 ? '#1B5E20' : ecart < 0 ? '#C62828' : '#607D8B';
      const valeur = comptee ? (ecart || 0) * toNombre(ligne.prixAchat) : 0;
      const couleurValeur = valeur > 0 ? '#1B5E20' : valeur < 0 ? '#C62828' : '#607D8B';
      const reference = referenceLigne(ligne);
      return `<tr>
        <td style="${base}">
          ${echapperHtml(nomProduitLigne(ligne))}
          ${reference ? `<div style="font-size:11px;color:#78909C;">${echapperHtml(reference)}</div>` : ''}
        </td>
        <td style="${base}color:#546E7A;">${echapperHtml(ligne.categorie || '—')}</td>
        <td style="${centre}">${toNombre(ligne.stockTheorique)}</td>
        <td style="${centre}font-weight:700;">${comptee ? toNombre(ligne.stockCompte) : '—'}</td>
        <td style="${centre}font-weight:700;color:${couleurEcart};">${comptee ? formaterEcart(ecart) : '—'}</td>
        <td style="${droite}">${formatMontant(toNombre(ligne.prixAchat))} FCFA</td>
        <td style="${droite}font-weight:700;color:${couleurValeur};">${comptee ? formaterMontantSigne(valeur) : '—'}</td>
      </tr>`;
    })
    .join('');

  const notesHtml = inventaire.notes
    ? `<div style="background:#F4F6F9;border-radius:8px;padding:12px 14px;margin-bottom:18px;font-size:12.5px;">
         <strong style="color:#546E7A;">Notes :</strong> ${echapperHtml(inventaire.notes)}
       </div>`
    : '';

  const statutMention =
    statut === 'VALIDE'
      ? `Les écarts constatés ont été ajustés en stock et tracés dans l'historique des mouvements de stock.`
      : statut === 'ANNULE'
        ? `Inventaire annulé : aucun ajustement de stock n'a été appliqué.`
        : `Document provisoire : l'inventaire est en cours et n'a pas encore été validé.`;
  const couleurMention = statut === 'VALIDE' ? '#1B5E20' : statut === 'ANNULE' ? '#C62828' : '#E65100';

  const blocValidation =
    statut === 'VALIDE'
      ? `<div style="font-size:13px;"><strong>Validé le :</strong> ${formatDateCourte(inventaire.valideAt)}</div>
         <div style="font-size:13px;margin-top:4px;"><strong>Validé par :</strong> ${echapperHtml(nomUtilisateur(inventaire.validePar))}</div>`
      : `<div style="font-size:13px;color:#546E7A;">${statut === 'ANNULE' ? 'Inventaire annulé' : 'En attente de validation'}</div>`;

  return `<div class="paper-doc" style="padding:28px;font-family:'Segoe UI',Arial,sans-serif;max-width:860px;margin:0 auto;background:white;color:#263238;border-radius:8px;">
  ${enTeteDocument(inventaire, e, options, "PROCÈS-VERBAL D'INVENTAIRE")}

  <div class="doc-grid-2" style="display:grid;grid-template-columns:1fr 1fr;gap:16px;margin-bottom:18px;">
    <div style="background:#E3F2FD;padding:14px;border-radius:8px;">
      <div style="font-size:11px;font-weight:700;color:${BLEU_CLAIR};margin-bottom:8px;text-transform:uppercase;">Portée de l'inventaire</div>
      <div style="font-weight:700;font-size:14px;">${echapperHtml(libellePortee(inventaire))}</div>
      ${inventaire.libelle ? `<div style="font-size:12.5px;color:#546E7A;margin-top:4px;">${echapperHtml(inventaire.libelle)}</div>` : ''}
      <div style="font-size:12.5px;color:#546E7A;margin-top:6px;"><strong>Ouvert par :</strong> ${echapperHtml(nomUtilisateur(inventaire.utilisateur))} · ${formatDateCourte(inventaire.createdAt)}</div>
    </div>
    <div style="background:#F4F6F9;padding:14px;border-radius:8px;">
      <div style="font-size:11px;font-weight:700;color:#546E7A;margin-bottom:8px;text-transform:uppercase;">Synthèse</div>
      <div style="font-size:12.5px;"><strong>Lignes :</strong> ${resume.nbLignes} · <strong>Comptées :</strong> ${resume.nbComptes} · <strong>Non comptées :</strong> ${resume.nbNonComptes}</div>
      <div style="font-size:12.5px;margin-top:4px;"><strong>Écarts :</strong> ${resume.nbEcarts} (${resume.nbSurplus} en plus, ${resume.nbManquants} en moins)</div>
      <div style="font-size:12.5px;margin-top:4px;"><strong>Valorisation nette :</strong> <span style="font-weight:700;color:${resume.valorisationNette < 0 ? '#C62828' : resume.valorisationNette > 0 ? '#1B5E20' : '#546E7A'};">${formaterMontantSigne(resume.valorisationNette)}</span></div>
      <div style="font-size:12.5px;margin-top:6px;">${blocValidation}</div>
    </div>
  </div>

  <table style="width:100%;border-collapse:collapse;margin-bottom:16px;">
    <thead>
      <tr style="background:${BLEU_CLAIR};color:white;">
        <th style="padding:10px 12px;text-align:left;font-size:12px;">Produit</th>
        <th style="padding:10px 12px;text-align:left;font-size:12px;">Catégorie</th>
        <th style="padding:10px 12px;text-align:center;font-size:12px;">Stock théorique</th>
        <th style="padding:10px 12px;text-align:center;font-size:12px;">Qté comptée</th>
        <th style="padding:10px 12px;text-align:center;font-size:12px;">Écart</th>
        <th style="padding:10px 12px;text-align:right;font-size:12px;">Prix achat</th>
        <th style="padding:10px 12px;text-align:right;font-size:12px;">Valorisation écart</th>
      </tr>
    </thead>
    <tbody>
      ${
        corps ||
        `<tr><td colspan="7" style="padding:14px;text-align:center;font-size:13px;color:#78909C;">Aucune ligne d'inventaire</td></tr>`
      }
      <tr style="background:${BLEU};color:white;font-weight:700;">
        <td colspan="6" style="padding:11px 12px;text-align:right;font-size:13px;">Valorisation nette des écarts</td>
        <td style="padding:11px 12px;text-align:right;font-size:13px;white-space:nowrap;">${formaterMontantSigne(resume.valorisationNette)}</td>
      </tr>
    </tbody>
  </table>

  ${notesHtml}

  <div style="background:#FFF8E1;border:1px solid #FFE082;border-radius:8px;padding:10px 14px;margin-bottom:18px;font-size:12.5px;color:${couleurMention};font-weight:600;">
    ${echapperHtml(statutMention)}
  </div>

  <div class="doc-grid-2" style="display:grid;grid-template-columns:1fr 1fr;gap:24px;margin-top:26px;padding-top:20px;border-top:1px solid #ECEFF1;">
    <div style="text-align:center;">
      <div style="font-size:12px;font-weight:700;color:${BLEU};margin-bottom:48px;">Le responsable du magasin</div>
      <div style="border-top:1px solid #263238;padding-top:6px;font-size:11px;color:#78909C;font-style:italic;">Nom, date + Signature</div>
    </div>
    <div style="text-align:center;">
      <div style="font-size:12px;font-weight:700;color:${BLEU};margin-bottom:48px;">La direction (validation)</div>
      <div style="border-top:1px solid #263238;padding-top:6px;font-size:11px;color:#78909C;font-style:italic;">Cachet + Signature</div>
    </div>
  </div>

  ${piedDocument(e, `Procès-verbal d'inventaire — ${echapperHtml(nomEntreprise)}`)}
</div>`;
}
