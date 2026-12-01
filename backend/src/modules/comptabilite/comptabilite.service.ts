import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { convertDecimalToNumber, convertDecimalArray } from '../../common/utils/decimal.util';

@Injectable()
export class ComptabiliteService {
  constructor(private prisma: PrismaService) {}

  // Créer une écriture comptable
  async createEcriture(tenantId: string, data: any) {
    return this.prisma.ecritureComptable.create({
      data: {
        tenantId,
        date: data.date ? new Date(data.date) : new Date(),
        journal: data.journal,
        compte: data.compte,
        libelle: data.libelle,
        debit: data.debit || 0,
        credit: data.credit || 0,
        reference: data.reference || null,
        validee: false,
      },
    });
  }

  // Lister les écritures
  async getEcritures(tenantId: string, journal?: string, compte?: string, page = 1, limit = 50) {
    const skip = (page - 1) * limit;
    const where: any = { tenantId };
    if (journal) where.journal = journal;
    if (compte) where.compte = compte;

    const [data, total] = await Promise.all([
      this.prisma.ecritureComptable.findMany({
        where,
        skip,
        take: limit,
        orderBy: { date: 'desc' },
      }),
      this.prisma.ecritureComptable.count({ where }),
    ]);

    return { data: convertDecimalArray(data), meta: { page, limit, total } };
  }

  // Valider une écriture
  async validerEcriture(tenantId: string, id: string, utilisateurId: string) {
    const ecriture = await this.prisma.ecritureComptable.findFirst({ where: { id, tenantId } });
    if (!ecriture) throw new Error('Écriture non trouvée');
    if (ecriture.validee) throw new Error('Écriture déjà validée');

    return this.prisma.ecritureComptable.update({
      where: { id },
      data: {
        validee: true,
        valideePar: utilisateurId,
        valideeAt: new Date(),
      },
    });
  }

  // Balance générale
  async getBalance(tenantId: string) {
    const ecritures = await this.prisma.ecritureComptable.findMany({
      where: { tenantId, validee: true },
    });

    const comptes: Record<string, { debit: number; credit: number }> = {};
    ecritures.forEach((e) => {
      if (!comptes[e.compte]) comptes[e.compte] = { debit: 0, credit: 0 };
      comptes[e.compte].debit += Number(e.debit);
      comptes[e.compte].credit += Number(e.credit);
    });

    return Object.entries(comptes).map(([compte, v]) => ({
      compte,
      debit: Math.round(Number(v.debit) * 100) / 100,
      credit: Math.round(Number(v.credit) * 100) / 100,
      solde: Math.round((Number(v.debit) - Number(v.credit)) * 100) / 100,
    })).sort((a, b) => a.compte.localeCompare(b.compte));
  }

  // Grand livre d'un compte
  async getGrandLivre(tenantId: string, compte: string) {
    const ecritures = await this.prisma.ecritureComptable.findMany({
      where: { tenantId, compte, validee: true },
      orderBy: { date: 'asc' },
    });
    return convertDecimalArray(ecritures);
  }

  // Compte de résultat (charges et produits)
  async getCompteResultat(tenantId: string) {
    const balance = await this.getBalance(tenantId);

    // Classes OHADA : 6 = charges, 7 = produits
    const charges = balance.filter((b) => b.compte.startsWith('6'));
    const produits = balance.filter((b) => b.compte.startsWith('7'));

    const totalCharges = charges.reduce((s, c) => s + Math.max(0, Number(c.solde)), 0);
    const totalProduits = produits.reduce((s, c) => s + Math.max(0, -Number(c.solde)), 0);
    const resultat = totalProduits - totalCharges;

    return {
      charges,
      produits,
      totalCharges: Math.round(totalCharges * 100) / 100,
      totalProduits: Math.round(totalProduits * 100) / 100,
      resultat: Math.round(resultat * 100) / 100,
    };
  }

  // Enregistrement automatique d'une vente (écritures comptables)
  async enregistrerVente(tenantId: string, commande: any) {
    const date = new Date();
    const num = commande.num;

    // Débit compte client (411) / Crédit vente (701) + TVA collectée (4431)
    await this.createEcriture(tenantId, {
      date,
      journal: 'VTE',
      compte: '411',
      libelle: `Vente ${num} - ${commande.clientNom}`,
      debit: commande.total,
      credit: 0,
      reference: num,
    });

    await this.createEcriture(tenantId, {
      date,
      journal: 'VTE',
      compte: '701',
      libelle: `Vente ${num}`,
      debit: 0,
      credit: commande.subtotal - (commande.remise || 0),
      reference: num,
    });

    if (commande.remise > 0) {
      await this.createEcriture(tenantId, {
        date,
        journal: 'VTE',
        compte: '709',
        libelle: `Remise ${num}`,
        debit: commande.remise,
        credit: 0,
        reference: num,
      });
    }

    return { success: true };
  }

  // Enregistrement automatique d'un achat (écritures comptables)
  async enregistrerAchat(tenantId: string, achat: any) {
    const date = new Date();
    const ref = achat.id;

    await this.createEcriture(tenantId, {
      date,
      journal: 'ACH',
      compte: '601',
      libelle: `Achat ${ref} - ${achat.fournisseur?.nom || 'Fournisseur'}`,
      debit: achat.total,
      credit: 0,
      reference: ref,
    });

    await this.createEcriture(tenantId, {
      date,
      journal: 'ACH',
      compte: '401',
      libelle: `Dette fournisseur ${ref}`,
      debit: 0,
      credit: achat.total,
      reference: ref,
    });

    return { success: true };
  }
}
