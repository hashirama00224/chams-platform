import { Injectable, NotFoundException } from '@nestjs/common';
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
    if (achatData.date) achatData.date = new Date(achatData.date);
    if (achatData.fournisseurId === '') achatData.fournisseurId = null;
    if (achatData.fournisseurId === undefined) delete achatData.fournisseurId;

    return this.prisma.$transaction(async (tx) => {
      const achat = await tx.achat.create({
        data: {
          ...achatData,
          tenantId,
          lignes: {
            create: lignes.map((l: any) => ({
              produitId: l.produitId,
              produitNom: l.produitNom,
              qte: l.qte,
              prixUnit: l.prixUnit,
            })),
          },
        },
        include: { lignes: true },
      });

      // Mettre à jour le stock
      for (const ligne of lignes) {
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

  async remove(tenantId: string, id: string) {
    const achat = await this.prisma.achat.findFirst({ where: { id, tenantId } });
    if (!achat) throw new NotFoundException('Achat non trouvé');
    return this.prisma.achat.delete({ where: { id } });
  }
}
