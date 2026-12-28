import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { convertDecimalToNumber, convertDecimalArray } from '../../common/utils/decimal.util';
import { presenterProduit } from '../../common/utils/produit-image.util';

@Injectable()
export class AchatsService {
  constructor(private prisma: PrismaService) {}

  async findAll(tenantId: string, page = 1, limit = 50) {
    const skip = (page - 1) * limit;
    const where = { tenantId };

    const [data, total] = await Promise.all([
      this.prisma.achat.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: { lignes: true, fournisseur: true },
      }),
      this.prisma.achat.count({ where }),
    ]);

    return { data: convertDecimalArray(data), meta: { page, limit, total } };
  }

  async findOne(tenantId: string, id: string) {
    const achat = await this.prisma.achat.findFirst({
      where: { id, tenantId },
      include: { lignes: { include: { produit: true } }, fournisseur: true },
    });
    if (!achat) throw new NotFoundException('Achat non trouvé');
    const lignes = achat.lignes.map((ligne) => ({
      ...ligne,
      produit: ligne.produit ? presenterProduit(ligne.produit) : ligne.produit,
    }));
    return convertDecimalToNumber({ ...achat, lignes });
  }

  async create(tenantId: string, data: any, utilisateurId?: string) {
    const { lignes, ...achatData } = data;

    const MODES: Record<string, string> = {
      especes: 'ESPECES',
      especes_: 'ESPECES',
      orange_money: 'ORANGE_MONEY',
      wave: 'WAVE',
      mtn_money: 'MTN_MONEY',
      virement: 'VIREMENT',
      credit: 'CREDIT',
      cheque: 'CHEQUE',
    };
    const cleMode = String(achatData.modePaiement || 'ESPECES')
      .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .trim().toLowerCase().replace(/[\s-]+/g, '_');
    achatData.modePaiement = MODES[cleMode] || 'ESPECES';
    if (achatData.date) {
      const dateAchat = new Date(achatData.date);
      if (Number.isNaN(dateAchat.getTime())) throw new BadRequestException("Date d'achat invalide");
      achatData.date = dateAchat;
    } else {
      achatData.date = new Date();
    }
    if (achatData.fournisseurId === '') achatData.fournisseurId = null;
    if (achatData.fournisseurId === undefined) delete achatData.fournisseurId;

    // Les produits (et le fournisseur) doivent appartenir à l'établissement.
    const lignesListe = Array.isArray(lignes) ? lignes : [];
    const produitIds: string[] = Array.from(
      new Set<string>(lignesListe.map((l: any) => String(l.produitId))),
    );
    if (!produitIds.length) throw new BadRequestException('Un achat doit contenir au moins un produit');
    const produits = await this.prisma.produit.findMany({
      where: { tenantId, id: { in: produitIds } },
      select: { id: true, nom: true },
    });
    const produitsParId = new Map(produits.map((p) => [p.id, p]));
    if (produitsParId.size !== produitIds.length) {
      throw new BadRequestException('Produit introuvable pour cet établissement');
    }
    if (achatData.fournisseurId) {
      const fournisseur = await this.prisma.fournisseur.findFirst({
        where: { id: achatData.fournisseurId, tenantId },
        select: { id: true },
      });
      if (!fournisseur) throw new BadRequestException('Fournisseur introuvable pour cet établissement');
    }
    // Le total est toujours recalculé à partir des lignes (cohérence comptable).
    achatData.total = lignesListe.reduce(
      (somme: number, l: any) => somme + Number(l.qte) * Number(l.prixUnit),
      0,
    );

    return this.prisma.$transaction(async (tx) => {
      const achat = await tx.achat.create({
        data: {
          ...achatData,
          tenantId,
          lignes: {
            create: lignesListe.map((l: any) => ({
              produitId: l.produitId,
              produitNom: l.produitNom || produitsParId.get(l.produitId)!.nom,
              qte: l.qte,
              prixUnit: l.prixUnit,
            })),
          },
        },
        include: { lignes: true },
      });

      // Mettre à jour le stock
      for (const ligne of lignesListe) {
        await tx.produit.update({
          where: { id: ligne.produitId },
          data: { stock: { increment: ligne.qte } },
        });

        await tx.mouvementStock.create({
          data: {
            tenantId,
            produitId: ligne.produitId,
            type: 'ENTREE',
            quantite: ligne.qte,
            motif: `Achat ${achat.id}`,
            reference: achat.id,
            utilisateurId,
          },
        });
      }

      return convertDecimalToNumber(achat);
    });
  }

  async remove(tenantId: string, id: string, utilisateurId?: string) {
    return this.prisma.$transaction(async (tx) => {
      const achat = await tx.achat.findFirst({
        where: { id, tenantId },
        include: { lignes: true },
      });
      if (!achat) throw new NotFoundException('Achat non trouvé');

      // Annuler un achat rend les quantités entrées en stock.
      // Pour une commande fournisseur générée, seules les quantités réellement
      // réceptionnées avaient été ajoutées au stock.
      const estCommandeFournisseur =
        achat.estApprovisionnement || (achat.notes || '').includes('générée automatiquement');
      const aRetirer = new Map<string, number>();
      for (const ligne of achat.lignes) {
        const quantite = estCommandeFournisseur ? ligne.qteRecue : ligne.qte;
        if (quantite > 0) {
          aRetirer.set(ligne.produitId, (aRetirer.get(ligne.produitId) || 0) + quantite);
        }
      }

      for (const [produitId, quantite] of aRetirer) {
        const produit = await tx.produit.findFirst({ where: { id: produitId, tenantId } });
        if (!produit) throw new BadRequestException('Produit introuvable pour cet achat');
        if (produit.stock < quantite) {
          throw new BadRequestException(
            `Suppression impossible : stock insuffisant pour ${produit.nom} (stock actuel ${produit.stock}, quantité à retirer ${quantite})`,
          );
        }
        await tx.produit.update({
          where: { id: produitId },
          data: { stock: { decrement: quantite } },
        });
        await tx.mouvementStock.create({
          data: {
            tenantId,
            produitId,
            type: 'SORTIE',
            quantite,
            motif: `Suppression achat ${achat.id}`,
            reference: achat.id,
            utilisateurId,
          },
        });
      }

      await tx.achat.delete({ where: { id } });
      return convertDecimalToNumber(achat);
    });
  }
}
