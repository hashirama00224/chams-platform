import { BadRequestException, Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { UpdateObjectifDto } from './dto/update-objectif.dto';

const MOIS_REGEX = /^\d{4}-(0[1-9]|1[0-2])$/;

@Injectable()
export class ObjectifsService {
  constructor(private prisma: PrismaService) {}

  private validerMois(mois: string) {
    if (!MOIS_REGEX.test(mois)) {
      throw new BadRequestException('Le mois doit être au format YYYY-MM');
    }
  }

  private bornesMois(mois: string) {
    const [annee, m] = mois.split('-').map(Number);
    return {
      debut: new Date(Date.UTC(annee, m - 1, 1)),
      fin: new Date(Date.UTC(annee, m, 1)),
    };
  }

  /** Retourne l'objectif du mois et le réalisé calculé côté serveur (tenant courant uniquement). */
  async get(tenantId: string, mois: string) {
    this.validerMois(mois);
    const { debut, fin } = this.bornesMois(mois);

    const [objectif, caRealise, nbCommandes, nbClients] = await Promise.all([
      this.prisma.objectif.findUnique({
        where: { tenantId_mois: { tenantId, mois } },
      }),
      this.prisma.commande.aggregate({
        _sum: { total: true },
        where: { tenantId, statut: 'LIVREE', date: { gte: debut, lt: fin } },
      }),
      this.prisma.commande.count({
        where: { tenantId, statut: 'LIVREE', date: { gte: debut, lt: fin } },
      }),
      this.prisma.client.count({
        where: { tenantId, createdAt: { gte: debut, lt: fin } },
      }),
    ]);

    return {
      mois,
      objectif: objectif
        ? {
            ca: Number(objectif.ca),
            cmds: objectif.cmds,
            clients: objectif.clients,
          }
        : null,
      realise: {
        ca: Number(caRealise._sum.total || 0),
        cmds: nbCommandes,
        clients: nbClients,
      },
    };
  }

  /** Crée ou met à jour l'objectif et renvoie l'état complet (objectif + réalisé serveur). */
  async upsert(tenantId: string, mois: string, dto: UpdateObjectifDto) {
    this.validerMois(mois);

    await this.prisma.objectif.upsert({
      where: { tenantId_mois: { tenantId, mois } },
      create: {
        tenantId,
        mois,
        ca: dto.ca ?? 0,
        cmds: dto.cmds ?? 0,
        clients: dto.clients ?? 0,
      },
      update: {
        ...(dto.ca !== undefined ? { ca: dto.ca } : {}),
        ...(dto.cmds !== undefined ? { cmds: dto.cmds } : {}),
        ...(dto.clients !== undefined ? { clients: dto.clients } : {}),
      },
    });

    return this.get(tenantId, mois);
  }
}
