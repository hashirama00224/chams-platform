import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { convertDecimalToNumber, convertDecimalArray } from '../../common/utils/decimal.util';

@Injectable()
export class ProduitsService {
  constructor(private prisma: PrismaService) {}

  async findAll(tenantId: string, page = 1, limit = 50, search?: string, categorie?: string) {
    const skip = (page - 1) * limit;
    const where: any = { tenantId, actif: true };
    if (search) {
      where.OR = [
        { nom: { contains: search, mode: 'insensitive' } },
        { ref: { contains: search, mode: 'insensitive' } },
        { fournisseur: { contains: search, mode: 'insensitive' } },
      ];
    }
    if (categorie) where.categorie = categorie;

    const [data, total] = await Promise.all([
      this.prisma.produit.findMany({ where, skip, take: limit, orderBy: { nom: 'asc' } }),
      this.prisma.produit.count({ where }),
    ]);

    return { data: convertDecimalArray(data), meta: { page, limit, total } };
  }

  async findOne(tenantId: string, id: string) {
    const produit = await this.prisma.produit.findFirst({ where: { id, tenantId } });
    if (!produit) throw new NotFoundException('Produit non trouvé');
    return convertDecimalToNumber(produit);
  }

  async create(tenantId: string, data: any) {
    const produit = await this.prisma.produit.create({ data: { ...data, tenantId } });
    return convertDecimalToNumber(produit);
  }

  async update(tenantId: string, id: string, data: any) {
    const existing = await this.prisma.produit.findFirst({ where: { id, tenantId } });
    if (!existing) throw new NotFoundException('Produit non trouvé');
    const updated = await this.prisma.produit.update({ where: { id }, data });
    return convertDecimalToNumber(updated);
  }

  async remove(tenantId: string, id: string) {
    const existing = await this.prisma.produit.findFirst({ where: { id, tenantId } });
    if (!existing) throw new NotFoundException('Produit non trouvé');
    return this.prisma.produit.update({ where: { id }, data: { actif: false } });
  }

  async getAlertes(tenantId: string) {
    const produits = await this.prisma.produit.findMany({
      where: { tenantId, actif: true },
      select: { id: true, nom: true, categorie: true, stock: true, stockReserve: true, seuilAlerte: true },
    });

    const ruptures = produits.filter((p) => p.stock - p.stockReserve <= 0);
    const faibles = produits.filter((p) => p.stock - p.stockReserve > 0 && p.stock - p.stockReserve <= p.seuilAlerte);

    return { ruptures, faibles, total: ruptures.length + faibles.length };
  }

  async updateStock(tenantId: string, produitId: string, quantite: number, type: string, motif?: string, utilisateurId?: string) {
    const produit = await this.prisma.produit.findFirst({ where: { id: produitId, tenantId } });
    if (!produit) throw new NotFoundException('Produit non trouvé');

    const nouveauStock = produit.stock + quantite;
    if (nouveauStock < 0) throw new Error('Stock insuffisant');

    await this.prisma.$transaction([
      this.prisma.produit.update({
        where: { id: produitId },
        data: { stock: nouveauStock },
      }),
      this.prisma.mouvementStock.create({
        data: {
          tenantId,
          produitId,
          type: type as any,
          quantite,
          motif,
          utilisateurId,
        },
      }),
    ]);

    const updated = await this.prisma.produit.findUnique({ where: { id: produitId } });
    return updated ? convertDecimalToNumber(updated) : null;
  }
}
