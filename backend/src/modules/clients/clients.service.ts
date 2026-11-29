import { Injectable, NotFoundException, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class ClientsService {
  constructor(private prisma: PrismaService) {}

  async findAll(tenantId: string, page = 1, limit = 50, search?: string) {
    const skip = (page - 1) * limit;
    const where: any = { tenantId };
    if (search) {
      where.OR = [
        { nom: { contains: search, mode: 'insensitive' } },
        { tel: { contains: search, mode: 'insensitive' } },
        { quartier: { contains: search, mode: 'insensitive' } },
      ];
    }

    const [data, total] = await Promise.all([
      this.prisma.client.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.client.count({ where }),
    ]);

    return { data, meta: { page, limit, total } };
  }

  async findOne(tenantId: string, id: string) {
    const client = await this.prisma.client.findFirst({
      where: { id, tenantId },
      include: {
        commandes: { orderBy: { createdAt: 'desc' }, take: 10 },
        paiements: { orderBy: { createdAt: 'desc' }, take: 10 },
      },
    });

    if (!client) throw new NotFoundException('Client non trouvé');
    return client;
  }

  async create(tenantId: string, data: any) {
    return this.prisma.client.create({
      data: { ...data, tenantId },
    });
  }

  async update(tenantId: string, id: string, data: any) {
    const existing = await this.prisma.client.findFirst({ where: { id, tenantId } });
    if (!existing) throw new NotFoundException('Client non trouvé');

    return this.prisma.client.update({
      where: { id },
      data,
    });
  }

  async remove(tenantId: string, id: string) {
    const existing = await this.prisma.client.findFirst({ where: { id, tenantId } });
    if (!existing) throw new NotFoundException('Client non trouvé');

    // Soft delete
    return this.prisma.client.update({
      where: { id },
      data: { actif: false },
    });
  }

  async getDashboard(tenantId: string, clientId: string) {
    const client = await this.findOne(tenantId, clientId);
    const commandes = await this.prisma.commande.findMany({
      where: { tenantId, clientId, statut: { not: 'ANNULEE' } },
      orderBy: { date: 'desc' },
      include: { lignes: true },
    });

    const totalAchats = commandes.reduce((s, c) => s + c.total, 0);
    const commandesLivrees = commandes.filter((c) => c.statut === 'LIVREE');
    const caLivre = commandesLivrees.reduce((s, c) => s + c.total, 0);
    const creances = commandes
      .filter((c) => c.paiementStatut !== 'PAYE_COMPTANT')
      .reduce((s, c) => s + (c.total - c.montantPaye), 0);

    // Produits fréquemment achetés
    const freqProduits: Record<string, { nom: string; qte: number; nb: number }> = {};
    commandes.forEach((c) => {
      c.lignes?.forEach((l: any) => {
        if (!freqProduits[l.produitId]) {
          freqProduits[l.produitId] = { nom: l.produitNom, qte: 0, nb: 0 };
        }
        freqProduits[l.produitId].qte += l.qte;
        freqProduits[l.produitId].nb += 1;
      });
    });

    const topProduits = Object.entries(freqProduits)
      .sort((a, b) => b[1].nb - a[1].nb)
      .slice(0, 5)
      .map(([id, d]) => ({ id, ...d }));

    return {
      client,
      totalAchats,
      caLivre,
      creances,
      nbCommandes: commandes.length,
      nbCommandesLivrees: commandesLivrees.length,
      topProduits,
      dernieresCommandes: commandes.slice(0, 5),
    };
  }
}
