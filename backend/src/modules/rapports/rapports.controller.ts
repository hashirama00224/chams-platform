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
}
