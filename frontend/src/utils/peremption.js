import {
  echapperHtml,
  formatMontant,
  urlLogoAbsolue,
} from './documents';

/**
 * Lots et péremption des produits (Chantier 6) : statuts, échéances,
 * valorisation et état imprimable des péremptions.
 *
 * Les règles de date sont identiques au backend (jours calendaires UTC) :
 * - PERIME    : date strictement antérieure à aujourd'hui ;
 * - PROCHE    : expire aujourd'hui ou dans les `seuilJours` prochains jours ;
 * - OK        : expire après l'horizon ;
 * - SANS_DATE : aucune date renseignée.
 */

export const SEUIL_PEREMPTION_JOURS = 30;
export const HORIZONS_PEREMPTION = [30, 60, 90];

export const STATUTS_PEREMPTION = {
  PERIME: { libelle: 'Périmé', libelleCourt: 'Périmé', classe: 'badge-rouge' },
  PROCHE: { libelle: 'Bientôt périmé', libelleCourt: 'Bientôt', classe: 'badge-or' },
  OK: { libelle: 'Conforme', libelleCourt: 'Conforme', classe: 'badge-vert' },
  SANS_DATE: { libelle: 'Sans date', libelleCourt: 'Sans date', classe: 'badge-gris' },
};

const BLEU = '#0D47A1';
const BLEU_CLAIR = '#1565C0';
const MS_PAR_JOUR = 86_400_000;

function toNombre(valeur) {
  const n = Number(valeur);
  return Number.isFinite(n) ? n : 0;
}

function jourUtc(date) {
  return Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
}

function enDate(valeur) {
  if (!valeur) return null;
  const date = valeur instanceof Date ? valeur : new Date(valeur);
  return Number.isNaN(date.getTime()) ? null : date;
}

/** Nombre de jours calendaires avant la péremption (négatif si déjà périmé). */
export function joursAvantPeremption(datePeremption, reference = new Date()) {
  const date = enDate(datePeremption);
  if (!date) return null;
  const ref = enDate(reference) || new Date();
  return Math.round((jourUtc(date) - jourUtc(ref)) / MS_PAR_JOUR);
}

export function statutPeremption(datePeremption, seuilJours = SEUIL_PEREMPTION_JOURS, reference = new Date()) {
  const jours = joursAvantPeremption(datePeremption, reference);
  if (jours === null) return 'SANS_DATE';
  if (jours < 0) return 'PERIME';
  if (jours <= seuilJours) return 'PROCHE';
  return 'OK';
}

export function libelleStatutPeremption(statut) {
  return STATUTS_PEREMPTION[String(statut || '').toUpperCase()]?.libelle || 'Sans date';
}

export function libelleCourtStatutPeremption(statut) {
  return STATUTS_PEREMPTION[String(statut || '').toUpperCase()]?.libelleCourt || 'Sans date';
}

export function classeStatutPeremption(statut) {
  return STATUTS_PEREMPTION[String(statut || '').toUpperCase()]?.classe || 'badge-gris';
}

/** Échéance lisible : « Expire dans 12 jours », « Expire aujourd'hui », « Périmé depuis 3 jours ». */
export function libelleEcheance(jours) {
  if (jours === null || jours === undefined || jours === '') return '—';
  const n = Number(jours);
  if (!Number.isFinite(n)) return '—';
  if (n === 0) return "Expire aujourd'hui";
  if (n === 1) return 'Expire demain';
  if (n > 1) return `Expire dans ${n} jours`;
  if (n === -1) return 'Périmé depuis hier';
  return `Périmé depuis ${Math.abs(n)} jours`;
}

/** Date au format jj/mm/aaaa (lecture UTC pour ne pas décaler d'un jour). */
export function formaterDatePeremption(datePeremption) {
  const date = enDate(datePeremption);
  if (!date) return '—';
  const jour = String(date.getUTCDate()).padStart(2, '0');
  const mois = String(date.getUTCMonth() + 1).padStart(2, '0');
  return `${jour}/${mois}/${date.getUTCFullYear()}`;
}

/** Valeur pour un champ <input type="date"> : aaaa-mm-jj (ou chaîne vide). */
export function datePourInput(datePeremption) {
  const date = enDate(datePeremption);
  if (!date) return '';
  const mois = String(date.getUTCMonth() + 1).padStart(2, '0');
  const jour = String(date.getUTCDate()).padStart(2, '0');
  return `${date.getUTCFullYear()}-${mois}-${jour}`;
}

export function valeurStockProduit(produit) {
  const montant = toNombre(produit?.stock) * toNombre(produit?.prixAchat);
  return Math.round(montant * 100) / 100;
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

function badgeImprimable(statut, libelle) {
  const styles = {
    PERIME: 'color:#B71C1C;background:#FFEBEE;',
    PROCHE: 'color:#E65100;background:#FFF3E0;',
    OK: 'color:#1B5E20;background:#E8F5E9;',
    SANS_DATE: 'color:#546E7A;background:#ECEFF1;',
  };
  const style = styles[String(statut || '').toUpperCase()] || styles.SANS_DATE;
  return `<span style="display:inline-block;padding:2px 8px;border-radius:10px;font-size:11.5px;font-weight:700;${style}">${echapperHtml(libelle)}</span>`;
}

export function titreEtatPeremption(seuilJours = SEUIL_PEREMPTION_JOURS) {
  return `État des péremptions (≤ ${seuilJours} j)`;
}

/**
 * État imprimable des lots et péremptions (produits listés à l'écran).
 * Aucune donnée n'est injectée sans échappement HTML ; pas de script inline.
 */
export function construireEtatPeremption({
  produits = [],
  stats = {},
  filtres = {},
  entreprise = {},
  seuilJours = SEUIL_PEREMPTION_JOURS,
  options = {},
} = {}) {
  const e = entreprise || {};
  const logo = options.logoAbsolue || urlLogoAbsolue(e.logoUrl);
  const nomEntreprise = e.nomEntreprise || 'CHAMS ENTREPRISE GROUPS';
  const identifiants = identifiantsEntreprise(e);
  const coordonnees = coordonneesEntreprise(e);
  const lignes = Array.isArray(produits) ? produits : [];
  const reference = options.reference || new Date();

  const statutFiltre = String(filtres.statut || '').toUpperCase();
  const terme = String(filtres.search || '').trim();
  const morceauxFiltre = [];
  if (STATUTS_PEREMPTION[statutFiltre]) morceauxFiltre.push(`statut « ${libelleStatutPeremption(statutFiltre)} »`);
  if (terme) morceauxFiltre.push(`recherche « ${terme} »`);
  const filtreHtml = morceauxFiltre.length
    ? `<div style="background:#F4F6F9;border-radius:8px;padding:10px 14px;margin-bottom:16px;font-size:12.5px;color:#546E7A;">
         <strong>Filtre appliqué :</strong> ${echapperHtml(morceauxFiltre.join(' · '))}
       </div>`
    : '';

  const corps = lignes
    .map((p, index) => {
      const fond = index % 2 === 0 ? '#ffffff' : '#F4F6F9';
      const base = `padding:9px 12px;font-size:12.5px;border-bottom:1px solid #ECEFF1;background:${fond};`;
      const centre = `${base}text-align:center;`;
      const droite = `${base}text-align:right;white-space:nowrap;`;
      const statut = STATUTS_PEREMPTION[String(p.statutPeremption || '').toUpperCase()]
        ? String(p.statutPeremption).toUpperCase()
        : statutPeremption(p.datePeremption, seuilJours, reference);
      const jours =
        p.joursAvantPeremption !== null && p.joursAvantPeremption !== undefined
          ? p.joursAvantPeremption
          : joursAvantPeremption(p.datePeremption, reference);
      const echeance = jours === null ? '' : libelleEcheance(jours);
      const dateTexte = formaterDatePeremption(p.datePeremption);
      return `<tr>
        <td style="${centre}color:#78909C;">${index + 1}</td>
        <td style="${base}">
          <strong>${echapperHtml(p.nom || 'Produit')}</strong>
          ${p.categorie ? `<div style="font-size:11px;color:#78909C;">${echapperHtml(p.categorie)}</div>` : ''}
        </td>
        <td style="${base}">${p.numeroLot ? echapperHtml(p.numeroLot) : '—'}</td>
        <td style="${base}white-space:nowrap;">
          ${echapperHtml(dateTexte)}
          ${echeance ? `<div style="font-size:11px;color:#78909C;">${echapperHtml(echeance)}</div>` : ''}
        </td>
        <td style="${centre}font-weight:700;">${toNombre(p.stock)}${p.unite ? ` <span style="font-weight:400;color:#78909C;">${echapperHtml(p.unite)}</span>` : ''}</td>
        <td style="${droite}">${formatMontant(valeurStockProduit(p))} FCFA</td>
        <td style="${centre}">${badgeImprimable(statut, libelleStatutPeremption(statut))}</td>
      </tr>`;
    })
    .join('');

  const valeurPerimee = toNombre(stats.valeurPerimee);
  const valeurProche = toNombre(stats.valeurProche);

  return `<div class="paper-doc" style="padding:28px;font-family:'Segoe UI',Arial,sans-serif;max-width:880px;margin:0 auto;background:white;color:#263238;border-radius:8px;">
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
      <div style="font-size:18px;font-weight:700;color:${BLEU};">ÉTAT DES PÉREMPTIONS</div>
      <div style="font-size:13px;margin-top:4px;"><strong>Édité le :</strong> ${formaterDatePeremption(reference)}</div>
      <div style="font-size:13px;"><strong>Horizon :</strong> ≤ ${toNombre(seuilJours)} jours</div>
      <div style="font-size:13px;"><strong>Produits listés :</strong> ${lignes.length}</div>
    </div>
  </div>

  <div class="doc-grid-2" style="display:grid;grid-template-columns:repeat(4,1fr);gap:12px;margin-bottom:18px;">
    <div style="background:#FFEBEE;border-radius:8px;padding:12px 14px;">
      <div style="font-size:11px;font-weight:700;color:#B71C1C;text-transform:uppercase;">Périmés</div>
      <div style="font-size:22px;font-weight:800;color:#B71C1C;">${toNombre(stats.perimes)}</div>
      <div style="font-size:11.5px;color:#546E7A;">${formatMontant(valeurPerimee)} FCFA</div>
    </div>
    <div style="background:#FFF3E0;border-radius:8px;padding:12px 14px;">
      <div style="font-size:11px;font-weight:700;color:#E65100;text-transform:uppercase;">Bientôt périmés (≤ ${toNombre(seuilJours)} j)</div>
      <div style="font-size:22px;font-weight:800;color:#E65100;">${toNombre(stats.proches)}</div>
      <div style="font-size:11.5px;color:#546E7A;">${formatMontant(valeurProche)} FCFA</div>
    </div>
    <div style="background:#E8F5E9;border-radius:8px;padding:12px 14px;">
      <div style="font-size:11px;font-weight:700;color:#1B5E20;text-transform:uppercase;">Conformes</div>
      <div style="font-size:22px;font-weight:800;color:#1B5E20;">${toNombre(stats.ok)}</div>
      <div style="font-size:11.5px;color:#546E7A;">au-delà de l'horizon</div>
    </div>
    <div style="background:#ECEFF1;border-radius:8px;padding:12px 14px;">
      <div style="font-size:11px;font-weight:700;color:#546E7A;text-transform:uppercase;">Sans date</div>
      <div style="font-size:22px;font-weight:800;color:#546E7A;">${toNombre(stats.sansDate)}</div>
      <div style="font-size:11.5px;color:#546E7A;">lot / date à renseigner</div>
    </div>
  </div>

  ${filtreHtml}

  <table style="width:100%;border-collapse:collapse;margin-bottom:16px;">
    <thead>
      <tr style="background:${BLEU_CLAIR};color:white;">
        <th style="padding:10px 8px;text-align:center;font-size:12px;width:30px;">#</th>
        <th style="padding:10px 12px;text-align:left;font-size:12px;">Produit</th>
        <th style="padding:10px 12px;text-align:left;font-size:12px;">N° de lot</th>
        <th style="padding:10px 12px;text-align:left;font-size:12px;">Péremption</th>
        <th style="padding:10px 12px;text-align:center;font-size:12px;">Stock</th>
        <th style="padding:10px 12px;text-align:right;font-size:12px;">Valeur stock</th>
        <th style="padding:10px 12px;text-align:center;font-size:12px;">Statut</th>
      </tr>
    </thead>
    <tbody>
      ${
        corps ||
        `<tr><td colspan="7" style="padding:14px;text-align:center;font-size:13px;color:#78909C;">Aucun produit ne correspond à ce filtre</td></tr>`
      }
    </tbody>
  </table>

  <div style="background:#FFF8E1;border:1px solid #FFE082;border-radius:8px;padding:10px 14px;margin-bottom:18px;font-size:12px;color:#795548;">
    Document de contrôle interne : les produits périmés doivent être retirés de la vente et leur stock ajusté
    (mouvement de sortie ou inventaire). Les produits proches de la péremption sont à écouler en priorité.
  </div>

  <div style="display:grid;grid-template-columns:1fr 1fr;gap:24px;margin-top:26px;padding-top:20px;border-top:1px solid #ECEFF1;">
    <div style="text-align:center;">
      <div style="font-size:12px;font-weight:700;color:${BLEU};margin-bottom:48px;">Le responsable du magasin</div>
      <div style="border-top:1px solid #263238;padding-top:6px;font-size:11px;color:#78909C;font-style:italic;">Nom, date + Signature</div>
    </div>
    <div style="text-align:center;">
      <div style="font-size:12px;font-weight:700;color:${BLEU};margin-bottom:48px;">La direction</div>
      <div style="border-top:1px solid #263238;padding-top:6px;font-size:11px;color:#78909C;font-style:italic;">Cachet + Signature</div>
    </div>
  </div>

  <div style="text-align:center;margin-top:20px;font-size:11px;color:#90A4AE;border-top:1px solid #ECEFF1;padding-top:12px;">
    État des péremptions — ${echapperHtml(e.adresse || "Abidjan, Côte d'Ivoire")}
  </div>
</div>`;
}
