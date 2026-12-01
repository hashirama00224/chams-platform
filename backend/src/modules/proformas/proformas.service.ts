import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { convertDecimalToNumber } from '../../common/utils/decimal.util';
import { getPrefixe } from '../../common/utils/numerotation.util';

function normaliserStatut(statut?: string): 'EN_ATTENTE' | 'ACCEPTEE' | 'REFUSEE' | 'EXPIREE' {
  const map: Record<string, 'EN_ATTENTE' | 'ACCEPTEE' | 'REFUSEE' | 'EXPIREE'> = {
    EN_ATTENTE: 'EN_ATTENTE',
    'En attente': 'EN_ATTENTE',
    ACCEPTEE: 'ACCEPTEE',
    Acceptée: 'ACCEPTEE',
    Acceptee: 'ACCEPTEE',
    REFUSEE: 'REFUSEE',
    Refusée: 'REFUSEE',
    Refusee: 'REFUSEE',
    EXPIREE: 'EXPIREE',
    Expirée: 'EXPIREE',
  };
  return map[statut || ''] || 'EN_ATTENTE';
}

function calculerTotaux(lignes: any[], remiseBrute: any) {
  const lignesValides = (lignes || []).filter((l) => l && l.produitId && Number(l.qte) > 0);
  if (!lignesValides.length) {
    throw new BadRequestException('Ajoutez au moins un produit à la proforma');
  }

  const subtotal = Math.round(
    lignesValides.reduce((s, l) => s + Number(l.qte) * Number(l.prixUnit || 0), 0),
  );
  const remiseDemandee = Number(remiseBrute || 0);
  const remise = Math.min(Math.max(Number.isFinite(remiseDemandee) ? remiseDemandee : 0, 0), subtotal);
  const total = subtotal - remise;

  return {
    lignes: lignesValides.map((l) => ({
      produitId: l.produitId,
      produitNom: String(l.produitNom || ''),
      qte: Math.round(Number(l.qte)),
      prixUnit: Math.round(Number(l.prixUnit || 0)),
      typePrix: l.typePrix === 'gros' ? 'gros' : 'public',
    })),
    subtotal,
    remise: Math.round(remise),
    total: Math.round(total),
  };
}

@Injectable()
export class ProformasService {
  constructor(private prisma: PrismaService) {}

  private async genererRef(tenantId: string) {
    const count = await this.prisma.proforma.count({ where: { tenantId } });
    const prefixe = await getPrefixe(this.prisma, tenantId, 'prefixeProforma', 'PRO');
    let index = count + 1;
    // Éviter les collisions si des proformas ont été supprimées
    for (let i = 0; i < 1000; i++) {
      const ref = `${prefixe}-${String(index).padStart(3, '0')}`;
      const exists = await this.prisma.proforma.findFirst({ where: { tenantId, ref } });
      if (!exists) return ref;
      index++;
    }
    return `${prefixe}-${Date.now()}`;
  }

  async findAll(tenantId: string, page = 1, limit = 50, statut?: string, search?: string) {
    const skip = (page - 1) * limit;
    const where: any = { tenantId };
    if (statut && statut !== 'TOUS') where.statut = normaliserStatut(statut);
    if (search) {
      where.OR = [
        { ref: { contains: search, mode: 'insensitive' } },
        { notes: { contains: search, mode: 'insensitive' } },
        { client: { nom: { contains: search, mode: 'insensitive' } } },
      ];
    }

    const [data, total] = await Promise.all([
      this.prisma.proforma.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          lignes: true,
          client: { select: { id: true, nom: true, type: true, tel: true, adresse: true } },
        },
      }),
      this.prisma.proforma.count({ where }),
    ]);

    return { data: convertDecimalToNumber(data), meta: { page, limit, total } };
  }

  async findOne(tenantId: string, id: string) {
    const proforma = await this.prisma.proforma.findFirst({
      where: { id, tenantId },
      include: {
        lignes: true,
        client: { select: { id: true, nom: true, type: true, tel: true, adresse: true, quartier: true, commune: true } },
      },
    });
    if (!proforma) throw new NotFoundException('Proforma non trouvée');
    return convertDecimalToNumber(proforma);
  }

  async create(tenantId: string, data: any, utilisateurId?: string) {
    const client = await this.prisma.client.findFirst({
      where: { id: data.clientId, tenantId },
    });
    if (!client) throw new NotFoundException('Client non trouvé');

    const totaux = calculerTotaux(data.lignes, data.remise);

    // Vérifier que les produits existent dans le tenant
    await this.verifierProduits(tenantId, totaux.lignes);

    const ref = data.ref
      ? String(data.ref).trim()
      : await this.genererRef(tenantId);

    const proforma = await this.prisma.proforma.create({
      data: {
        tenantId,
        ref,
        clientId: client.id,
        date: data.date ? new Date(data.date) : new Date(),
        validite: Math.max(1, Math.round(Number(data.validite) || 15)),
        subtotal: totaux.subtotal,
        remise: totaux.remise,
        total: totaux.total,
        notes: data.notes || null,
        statut: normaliserStatut(data.statut) as any,
        lignes: { create: totaux.lignes },
      },
      include: { lignes: true, client: { select: { id: true, nom: true, type: true } } },
    });

    return convertDecimalToNumber(proforma);
  }

  async update(tenantId: string, id: string, data: any) {
    const proforma = await this.prisma.proforma.findFirst({ where: { id, tenantId } });
    if (!proforma) throw new NotFoundException('Proforma non trouvée');
    if (proforma.commandeGenereeId) {
      throw new BadRequestException('Cette proforma a déjà été convertie en commande et ne peut plus être modifiée');
    }

    let clientId = proforma.clientId;
    if (data.clientId) {
      const client = await this.prisma.client.findFirst({ where: { id: data.clientId, tenantId } });
      if (!client) throw new NotFoundException('Client non trouvé');
      clientId = client.id;
    }

    const totaux = data.lignes ? calculerTotaux(data.lignes, data.remise) : null;
    if (totaux) await this.verifierProduits(tenantId, totaux.lignes);

    const result = await this.prisma.$transaction(async (tx) => {
      if (totaux) {
        await tx.ligneProforma.deleteMany({ where: { proformaId: id } });
      }

      await tx.proforma.update({
        where: { id },
        data: {
          clientId,
          date: data.date ? new Date(data.date) : undefined,
          validite:
            data.validite !== undefined
              ? Math.max(1, Math.round(Number(data.validite) || 15))
              : undefined,
          notes: data.notes !== undefined ? data.notes || null : undefined,
          statut: data.statut !== undefined ? (normaliserStatut(data.statut) as any) : undefined,
          ...(totaux
            ? {
                subtotal: totaux.subtotal,
                remise: totaux.remise,
                total: totaux.total,
                lignes: { create: totaux.lignes },
              }
            : {}),
        },
      });

      return tx.proforma.findUnique({
        where: { id },
        include: { lignes: true, client: { select: { id: true, nom: true, type: true } } },
      });
    });

    return convertDecimalToNumber(result);
  }

  async updateStatut(tenantId: string, id: string, statut: string) {
    const proforma = await this.prisma.proforma.findFirst({ where: { id, tenantId } });
    if (!proforma) throw new NotFoundException('Proforma non trouvée');

    const updated = await this.prisma.proforma.update({
      where: { id },
      data: { statut: normaliserStatut(statut) as any },
      include: { lignes: true, client: { select: { id: true, nom: true } } },
    });
    return convertDecimalToNumber(updated);
  }

  async remove(tenantId: string, id: string) {
    const proforma = await this.prisma.proforma.findFirst({ where: { id, tenantId } });
    if (!proforma) throw new NotFoundException('Proforma non trouvée');
    if (proforma.commandeGenereeId) {
      throw new BadRequestException('Impossible de supprimer une proforma déjà convertie en commande');
    }

    await this.prisma.proforma.delete({ where: { id } });
    return { success: true };
  }

  /**
   * Convertit une proforma en commande ferme : réserve le stock,
   * crée l'historique et marque la proforma comme acceptée.
   */
  async convertirEnCommande(tenantId: string, id: string, utilisateurId?: string) {
    const proforma = await this.prisma.proforma.findFirst({
      where: { id, tenantId },
      include: { lignes: true, client: true },
    });
    if (!proforma) throw new NotFoundException('Proforma non trouvée');
    if (proforma.commandeGenereeId) {
      throw new BadRequestException('Cette proforma a déjà été convertie en commande');
    }
    if (!proforma.lignes.length) {
      throw new BadRequestException('Impossible de convertir une proforma sans produit');
    }

    const produitIds = proforma.lignes.map((l) => l.produitId);
    const produits = await this.prisma.produit.findMany({
      where: { id: { in: produitIds }, tenantId },
    });
    const produitsParId = new Map(produits.map((p) => [p.id, p]));

    for (const ligne of proforma.lignes) {
      const produit = produitsParId.get(ligne.produitId);
      if (!produit) throw new NotFoundException(`Produit ${ligne.produitNom} non trouvé`);
      const stockDispo = produit.stock - produit.stockReserve;
      if (stockDispo < ligne.qte) {
        throw new BadRequestException(
          `Stock insuffisant pour ${produit.nom} (disponible: ${stockDispo}, demandé: ${ligne.qte})`,
        );
      }
    }

    const prefixe = await getPrefixe(this.prisma, tenantId, 'prefixeCommande', 'CMD');

    const commande = await this.prisma.$transaction(async (tx) => {
      const count = await tx.commande.count({ where: { tenantId } });
      const num = `${prefixe}-${String(count + 1).padStart(3, '0')}`;

      const created = await tx.commande.create({
        data: {
          tenantId,
          num,
          clientId: proforma.clientId,
          clientNom: proforma.client.nom,
          date: new Date(),
          subtotal: proforma.subtotal,
          remise: proforma.remise,
          total: proforma.total,
          statut: 'EN_ATTENTE_VALIDATION',
          paiementStatut: 'NON_PAYE',
          montantPaye: 0,
          notes: `Convertie depuis proforma ${proforma.ref}`,
          lignes: {
            create: proforma.lignes.map((l) => ({
              produitId: l.produitId,
              produitNom: l.produitNom,
              qte: l.qte,
              prixUnit: l.prixUnit,
              prixAchat: produitsParId.get(l.produitId)?.prixAchat ?? 0,
              typePrix: l.typePrix,
            })),
          },
        },
        include: { lignes: true },
      });

      for (const ligne of proforma.lignes) {
        await tx.produit.update({
          where: { id: ligne.produitId },
          data: { stockReserve: { increment: ligne.qte } },
        });
        await tx.mouvementStock.create({
          data: {
            tenantId,
            produitId: ligne.produitId,
            type: 'RESERVATION',
            quantite: ligne.qte,
            reference: num,
            motif: `Conversion proforma ${proforma.ref}`,
            utilisateurId,
          },
        });
      }

      await tx.client.update({
        where: { id: proforma.clientId },
        data: { lastPurchase: new Date(), caTotal: { increment: proforma.total } },
      });

      await tx.historiqueCommande.create({
        data: {
          commandeId: created.id,
          action: 'CREATION',
          details: `Commande créée depuis la proforma ${proforma.ref}`,
          utilisateurId,
        },
      });

      await tx.proforma.update({
        where: { id },
        data: { statut: 'ACCEPTEE', commandeGenereeId: created.id },
      });

      return created;
    });

    return convertDecimalToNumber(commande);
  }

  private async verifierProduits(tenantId: string, lignes: any[]) {
    const ids = [...new Set(lignes.map((l) => l.produitId))];
    const produits = await this.prisma.produit.findMany({
      where: { id: { in: ids }, tenantId },
      select: { id: true, nom: true },
    });
    const trouves = new Set(produits.map((p) => p.id));
    const manquant = ids.find((id) => !trouves.has(id));
    if (manquant) {
      throw new NotFoundException(`Produit ${manquant} non trouvé`);
    }
  }
}
