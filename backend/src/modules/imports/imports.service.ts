import { BadRequestException, Injectable } from '@nestjs/common';
import { parse } from 'csv-parse/sync';
import { PrismaService } from '../../prisma/prisma.service';
import { ImportCsvDto } from './dto/import.dto';

const CHAMPS_PRODUIT = [
  'nom',
  'categorie',
  'stock',
  'seuilalerte',
  'prixachat',
  'prixvente',
  'codebarres',
  'ref',
  'fournisseur',
  'unite',
];

const CHAMPS_FOURNISSEUR = [
  'nom',
  'contact',
  'tel',
  'email',
  'adresse',
  'delailivraison',
  'conditionspaiement',
];

function normaliserCle(cle: string) {
  return String(cle || '')
    .replace(/^\uFEFF/, '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

function detecterDelimiteur(csv: string) {
  const premiereLigne = csv.split(/\r?\n/).find((l) => l.trim().length) || '';
  const candidats = [';', ',', '\t'];
  let meilleur = ';';
  let max = -1;
  for (const c of candidats) {
    const n = premiereLigne.split(c).length - 1;
    if (n > max) {
      max = n;
      meilleur = c;
    }
  }
  return meilleur;
}

@Injectable()
export class ImportsService {
  constructor(private prisma: PrismaService) {}

  async importerCsv(tenantId: string, dto: ImportCsvDto, utilisateurId?: string) {
    const type = dto.type;
    const dryRun = dto.dryRun === true;
    let csvData = String(dto.csvData || '').replace(/^\uFEFF/, '').trim();
    if (!csvData) throw new BadRequestException('Données CSV vides');

    // Excel : ligne « sep=; » en tête de fichier.
    csvData = csvData.replace(/^sep=(.)\r?\n/i, '');

    const attendus = type === 'produits' ? CHAMPS_PRODUIT : CHAMPS_FOURNISSEUR;
    const delimiter = detecterDelimiteur(csvData);

    let records: any[];
    let entetes: string[] = [];
    try {
      records = parse(csvData, {
        delimiter,
        skip_empty_lines: true,
        trim: true,
        relax_column_count: true,
        columns: (header: string[]) => {
          entetes = header.map(normaliserCle);
          return entetes;
        },
      }) as any[];
    } catch (e: any) {
      throw new BadRequestException(`CSV illisible : ${e?.message || 'format invalide'}`);
    }

    if (!entetes.includes('nom')) {
      throw new BadRequestException(
        'Colonne « nom » manquante. En-têtes attendus : ' + attendus.join(', '),
      );
    }
    if (!records.length) throw new BadRequestException('CSV sans lignes de données');

    const resultat = {
      type,
      dryRun,
      total: records.length,
      crees: 0,
      misAJour: 0,
      ignores: 0,
      erreurs: [] as Array<{ ligne: number; message: string }>,
    };

    for (let i = 0; i < records.length; i++) {
      const ligne = i + 2; // +1 en-tête, +1 index 0
      try {
        if (type === 'produits') {
          await this.importerProduit(tenantId, records[i], dryRun, resultat, utilisateurId);
        } else {
          await this.importerFournisseur(tenantId, records[i], dryRun, resultat);
        }
      } catch (e: any) {
        resultat.ignores++;
        if (resultat.erreurs.length < 50) {
          resultat.erreurs.push({ ligne, message: String(e?.message || 'Ligne invalide') });
        }
      }
    }

    if (!dryRun && resultat.crees + resultat.misAJour > 0) {
      await this.prisma.auditLog.create({
        data: {
          tenantId,
          userId: utilisateurId || null,
          action: 'IMPORT_CSV',
          entite: type,
          details: {
            total: resultat.total,
            crees: resultat.crees,
            misAJour: resultat.misAJour,
            ignores: resultat.ignores,
          },
        },
      });
    }

    return resultat;
  }

  private nombre(valeur: any, defaut = 0) {
    if (valeur === undefined || valeur === null || valeur === '') return defaut;
    const n = Number(String(valeur).replace(/\s/g, '').replace(',', '.'));
    return Number.isFinite(n) ? n : defaut;
  }

  private entier(valeur: any, defaut = 0) {
    return Math.trunc(this.nombre(valeur, defaut));
  }

  private texte(record: any, ...cles: string[]) {
    for (const cle of cles) {
      const v = record[cle];
      if (v !== undefined && v !== null && String(v).trim() !== '') return String(v).trim();
    }
    return '';
  }

  private async importerProduit(
    tenantId: string,
    record: any,
    dryRun: boolean,
    resultat: { crees: number; misAJour: number; ignores: number },
    utilisateurId?: string,
  ) {
    const nom = this.texte(record, 'nom');
    if (!nom) throw new Error('Nom du produit manquant');

    const codeBarres = this.texte(record, 'codebarres', 'codebarre', 'ean');
    const ref = this.texte(record, 'ref', 'reference');
    const categorieCsv = this.texte(record, 'categorie');
    const categorie = categorieCsv || 'Autre';
    const fournisseur = this.texte(record, 'fournisseur');
    const unite = this.texte(record, 'unite');
    const prixAchatFourni = this.texte(record, 'prixachat', 'prixachatht', 'prixachatfacture') !== '';
    const prixVenteFourni = this.texte(record, 'prixvente', 'prixventeht') !== '';
    const prixAchat = this.nombre(this.texte(record, 'prixachat', 'prixachatht', 'prixachatfacture'), 0);
    const prixVente = this.nombre(this.texte(record, 'prixvente', 'prixventeht'), 0);
    const stockFourni = this.texte(record, 'stock') !== '';
    const stock = this.entier(this.texte(record, 'stock'), 0);
    const seuilFourni = this.texte(record, 'seuilalerte', 'seuil') !== '';
    const seuilAlerte = this.entier(this.texte(record, 'seuilalerte', 'seuil'), 5);

    const existant = await this.prisma.produit.findFirst({
      where: {
        tenantId,
        actif: true,
        ...(codeBarres
          ? { codeBarres: { equals: codeBarres, mode: 'insensitive' } }
          : { nom: { equals: nom, mode: 'insensitive' } }),
      },
    });

    if (existant) {
      if (!dryRun) {
        // Mise à jour partielle : seules les colonnes présentes dans le CSV
        // écrasent les valeurs existantes (pas de remise à zéro des prix).
        const data: any = { nom };
        if (categorieCsv) data.categorie = categorie;
        if (codeBarres) data.codeBarres = codeBarres;
        if (ref) data.ref = ref;
        if (fournisseur) data.fournisseur = fournisseur;
        if (unite) data.unite = unite;
        if (stockFourni) data.stock = stock;
        if (seuilFourni) data.seuilAlerte = seuilAlerte;
        if (prixAchatFourni) {
          data.prixAchat = prixAchat;
          data.prixAchatHT = prixAchat;
          data.prixAchatFacture = prixAchat;
        }
        if (prixVenteFourni) {
          data.prixVente = prixVente;
          data.prixVenteHT = prixVente;
        }
        if (prixAchatFourni || prixVenteFourni) {
          const achat = prixAchatFourni ? prixAchat : Number(existant.prixAchat);
          const vente = prixVenteFourni ? prixVente : Number(existant.prixVente);
          data.marge = vente > 0 ? ((vente - achat) / vente) * 100 : 0;
        }
        const differenceStock = stockFourni && stock !== existant.stock ? stock - existant.stock : 0;
        await this.prisma.$transaction(async (tx) => {
          await tx.produit.update({ where: { id: existant.id }, data });
          if (differenceStock !== 0) {
            await tx.mouvementStock.create({
              data: {
                tenantId,
                produitId: existant.id,
                type: 'AJUSTEMENT',
                quantite: differenceStock,
                motif: 'Import CSV',
                reference: 'import-csv',
                utilisateurId,
              },
            });
          }
        });
      }
      resultat.misAJour++;
      return;
    }

    if (!dryRun) {
      await this.prisma.$transaction(async (tx) => {
        if (fournisseur) await this.assurerFournisseur(tenantId, fournisseur, tx);
        const cree = await tx.produit.create({
          data: {
            tenantId,
            nom,
            categorie,
            codeBarres: codeBarres || null,
            ref: ref || null,
            fournisseur: fournisseur || null,
            unite: unite || null,
            prixAchat,
            prixAchatHT: prixAchat,
            prixAchatFacture: prixAchat,
            prixVente,
            prixVenteHT: prixVente,
            marge: prixVente > 0 ? ((prixVente - prixAchat) / prixVente) * 100 : 0,
            stock,
            seuilAlerte,
            actif: true,
          },
        });
        if (cree.stock > 0) {
          await tx.mouvementStock.create({
            data: {
              tenantId,
              produitId: cree.id,
              type: 'ENTREE',
              quantite: cree.stock,
              motif: 'Stock initial (import CSV)',
              reference: 'import-csv',
              utilisateurId,
            },
          });
        }
      });
    }
    resultat.crees++;
  }

  private async assurerFournisseur(tenantId: string, nom: string, client: any = this.prisma) {
    const existant = await client.fournisseur.findFirst({
      where: { tenantId, nom: { equals: nom, mode: 'insensitive' } },
    });
    if (existant) return existant;
    return client.fournisseur.create({ data: { tenantId, nom, actif: true } });
  }

  private async importerFournisseur(
    tenantId: string,
    record: any,
    dryRun: boolean,
    resultat: { crees: number; misAJour: number; ignores: number },
  ) {
    const nom = this.texte(record, 'nom');
    if (!nom) throw new Error('Nom du fournisseur manquant');

    const contact = this.texte(record, 'contact');
    const tel = this.texte(record, 'tel', 'telephone');
    const email = this.texte(record, 'email');
    const adresse = this.texte(record, 'adresse');
    const conditionsPaiement = this.texte(record, 'conditionspaiement');
    const delaiFourni = this.texte(record, 'delailivraison', 'delai') !== '';
    const delaiLivraison = this.entier(this.texte(record, 'delailivraison', 'delai'), 0);

    const existant = await this.prisma.fournisseur.findFirst({
      where: { tenantId, nom: { equals: nom, mode: 'insensitive' } },
    });

    if (existant) {
      if (!dryRun) {
        await this.prisma.fournisseur.update({
          where: { id: existant.id },
          data: {
            actif: true,
            contact: contact || existant.contact,
            tel: tel || existant.tel,
            email: email || existant.email,
            adresse: adresse || existant.adresse,
            conditionsPaiement: conditionsPaiement || existant.conditionsPaiement,
            ...(delaiFourni ? { delaiLivraison } : {}),
          },
        });
      }
      resultat.misAJour++;
      return;
    }

    if (!dryRun) {
      await this.prisma.fournisseur.create({
        data: {
          tenantId,
          nom,
          contact: contact || null,
          tel: tel || null,
          email: email || null,
          adresse: adresse || null,
          conditionsPaiement: conditionsPaiement || null,
          delaiLivraison: delaiFourni ? delaiLivraison : null,
          actif: true,
        },
      });
    }
    resultat.crees++;
  }
}
