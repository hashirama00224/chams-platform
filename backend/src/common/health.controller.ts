import { Controller, Get } from '@nestjs/common';
import { Public } from './decorators/public.decorator';
import { PrismaService } from '../prisma/prisma.service';

/**
 * Sonde de santé publique (healthcheck Railway, supervision).
 * Ne divulgue aucune donnée métier.
 */
@Controller('health')
export class HealthController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  @Public()
  async health() {
    let db: 'ok' | 'error' = 'ok';
    try {
      await this.prisma.$queryRaw`SELECT 1`;
    } catch {
      db = 'error';
    }
    return {
      status: db === 'ok' ? 'ok' : 'degraded',
      db,
      uptime: Math.round(process.uptime()),
      timestamp: new Date().toISOString(),
    };
  }
}
