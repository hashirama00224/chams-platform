import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { PrismaService } from '../../prisma/prisma.service';
import { NotificationsService } from './notifications.service';

/**
 * Alertes automatiques (Chantier 3) : chaque matin à 07h00 (Abidjan),
 * génère pour chaque entreprise les notifications de rupture, stock faible,
 * créances en retard et clients inactifs. La déduplication par jour évite
 * les doublons si le traitement est relancé ou appelé manuellement.
 */
@Injectable()
export class AlertesCronService {
  private readonly logger = new Logger(AlertesCronService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
  ) {}

  @Cron('0 7 * * *', { timeZone: 'Africa/Abidjan' })
  async genererAlertesQuotidiennes() {
    if (process.env.ALERTES_CRON_DISABLED === 'true') return;
    const tenants = await this.prisma.tenant.findMany({
      where: { actif: true },
      select: { id: true, slug: true },
    });
    for (const tenant of tenants) {
      try {
        const resultat = await this.notifications.genererNotificationsAutomatiques(tenant.id);
        this.logger.log(
          `Alertes ${tenant.slug}: ${resultat.generated} créée(s), ${resultat.skipped || 0} déjà présente(s)`,
        );
      } catch (err: any) {
        this.logger.error(`Alertes ${tenant.slug} en échec: ${err?.message || err}`);
      }
    }
  }
}
