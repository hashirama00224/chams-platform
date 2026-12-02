import { Controller, Get, Param, Query, UseGuards, Req } from '@nestjs/common';
import { RapportsService } from './rapports.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';

@Controller('rapports')
@UseGuards(JwtAuthGuard, RolesGuard)
export class RapportsController {
  constructor(private service: RapportsService) {}

  @Get('mois-disponibles')
  @Roles('SUPER_ADMIN', 'ADMIN', 'DIRECTEUR', 'COMMERCIAL', 'COMPTABLE')
  async getMoisDisponibles(@Req() req: any) {
    return this.service.getMoisDisponibles(req.user.tenantId);
  }

  @Get('mensuel')
  @Roles('SUPER_ADMIN', 'ADMIN', 'DIRECTEUR', 'COMMERCIAL', 'COMPTABLE')
  async getMensuel(@Req() req: any, @Query('mois') mois?: string) {
    const moisDemande = mois || new Date().toISOString().slice(0, 7);
    return this.service.getRapportMensuel(req.user.tenantId, moisDemande);
  }

  @Get('bon-livraison/:commandeId')
  @Roles('SUPER_ADMIN', 'ADMIN', 'DIRECTEUR', 'COMMERCIAL', 'COMPTABLE', 'PREPARATEUR', 'LIVREUR')
  async getBonLivraison(@Req() req: any, @Param('commandeId') commandeId: string) {
    return this.service.getBonLivraison(req.user.tenantId, commandeId);
  }

  @Get('feuille-tournee/:livraisonId')
  @Roles('SUPER_ADMIN', 'ADMIN', 'DIRECTEUR', 'PREPARATEUR', 'LIVREUR')
  async getFeuilleTournee(@Req() req: any, @Param('livraisonId') livraisonId: string) {
    return this.service.getFeuilleTournee(req.user.tenantId, livraisonId, req.user);
  }

  @Get('proposition/:clientId')
  @Roles('SUPER_ADMIN', 'ADMIN', 'DIRECTEUR', 'COMMERCIAL')
  async getProposition(
    @Req() req: any,
    @Param('clientId') clientId: string,
    @Query('produitIds') produitIds?: string,
  ) {
    const ids = (produitIds || '')
      .split(',')
      .map((id) => id.trim())
      .filter(Boolean);
    return this.service.getProposition(req.user.tenantId, clientId, ids);
  }
}
