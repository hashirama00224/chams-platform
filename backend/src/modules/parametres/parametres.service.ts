import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { convertDecimalToNumber } from '../../common/utils/decimal.util';

const CHAMPS_AUTORISES = [
  'nomEntreprise',
  'slogan',
  'adresse',
  'telephone',
  'email',
  'siteWeb',
  'rccm',
  'compteContribuable',
  'devise',
  'tvaTaux',
  'logoUrl',
  'conditionsPaiement',
  'mentionsLegales',
  'delaiPaiementDefaut',
  'plafondCreditDefaut',
  'prefixeCommande',
  'prefixeProforma',
  'prefixeLivraison',
];

@Injectable()
export class ParametresService {
  constructor(private prisma: PrismaService) {}

  /**
   * Récupère les paramètres du tenant ou crée des paramètres par défaut.
   */
  private async getOrCreate(tenantId: string) {
    let parametres = await this.prisma.parametresEntreprise.findUnique({
      where: { tenantId },
    });

    if (!parametres) {
      const tenant = await this.prisma.tenant.findUnique({ where: { id: tenantId } });
      parametres = await this.prisma.parametresEntreprise.create({
        data: {
          tenantId,
          nomEntreprise: tenant?.nom || 'CHAMS ENTREPRISE GROUPS',
        },
      });
    }

    return parametres;
  }

  async findOne(tenantId: string) {
    const parametres = await this.getOrCreate(tenantId);
    return convertDecimalToNumber(parametres);
  }

  async update(tenantId: string, data: any) {
    await this.getOrCreate(tenantId);

    const payload: any = {};
    for (const champ of CHAMPS_AUTORISES) {
      if (data[champ] !== undefined && data[champ] !== null) {
        payload[champ] = data[champ];
      }
    }

    // Garde-fous : préfixes non vides et TVA dans une plage réaliste
    for (const prefixe of ['prefixeCommande', 'prefixeProforma', 'prefixeLivraison']) {
      if (payload[prefixe] !== undefined) {
        payload[prefixe] = String(payload[prefixe]).trim().toUpperCase().slice(0, 10) || undefined;
      }
    }
    if (payload.tvaTaux !== undefined) {
      const taux = Number(payload.tvaTaux);
      payload.tvaTaux = Number.isFinite(taux) ? Math.min(Math.max(taux, 0), 100) : 0;
    }

    const parametres = await this.prisma.parametresEntreprise.update({
      where: { tenantId },
      data: payload,
    });

    return convertDecimalToNumber(parametres);
  }
}
