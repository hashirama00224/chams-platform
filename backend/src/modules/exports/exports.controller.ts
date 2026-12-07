import { Controller, Get, Param, Query, Res, UseGuards, Req } from '@nestjs/common';
import type { Response } from 'express';
import { ExportsService } from './exports.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';

@Controller('exports')
@UseGuards(JwtAuthGuard, RolesGuard)
export class ExportsController {
  constructor(private service: ExportsService) {}

  @Get()
  @Roles('SUPER_ADMIN', 'ADMIN', 'DIRECTEUR', 'COMPTABLE', 'GESTIONNAIRE_STOCK', 'COMMERCIAL')
  getEntites(@Req() req: any) {
    return this.service.entitesDisponibles(req.user.role);
  }

  @Get(':entite')
  @Roles('SUPER_ADMIN', 'ADMIN', 'DIRECTEUR', 'COMPTABLE', 'GESTIONNAIRE_STOCK', 'COMMERCIAL')
  async exporter(
    @Req() req: any,
    @Param('entite') entite: string,
    @Res({ passthrough: true }) res: Response,
    @Query('debut') debut?: string,
    @Query('fin') fin?: string,
  ) {
    const { filename, contenu } = await this.service.generer(
      req.user.tenantId,
      entite,
      debut,
      fin,
      { id: req.user.id, role: req.user.role, ip: req.ip },
    );
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.setHeader('Cache-Control', 'no-store');
    // Passthrough : la réponse est envoyée après le commit de la transaction
    // de requête (donc après l'écriture du journal d'audit).
    return contenu;
  }
}
