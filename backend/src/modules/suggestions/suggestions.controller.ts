import { Controller, Get, UseGuards, Req } from '@nestjs/common';
import { SuggestionsService } from './suggestions.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';

@Controller('suggestions')
@UseGuards(JwtAuthGuard, RolesGuard)
export class SuggestionsController {
  constructor(private service: SuggestionsService) {}

  @Get('reapprovisionnement')
  @Roles('SUPER_ADMIN', 'ADMIN', 'DIRECTEUR', 'GESTIONNAIRE_STOCK')
  async getReapprovisionnement(@Req() req: any) {
    return this.service.getSuggestionsReapprovisionnement(req.user.tenantId);
  }

  @Get('commandes-clients')
  @Roles('SUPER_ADMIN', 'ADMIN', 'DIRECTEUR', 'COMMERCIAL')
  async getCommandesClients(@Req() req: any) {
    return this.service.getSuggestionsCommandesClients(req.user.tenantId);
  }

  @Get('clients-a-risque')
  @Roles('SUPER_ADMIN', 'ADMIN', 'DIRECTEUR', 'COMMERCIAL')
  async getClientsARisque(@Req() req: any) {
    return this.service.getClientsARisque(req.user.tenantId);
  }

  @Get('prevision-ventes')
  @Roles('SUPER_ADMIN', 'ADMIN', 'DIRECTEUR')
  async getPrevisionVentes(@Req() req: any) {
    return this.service.getPrevisionVentes(req.user.tenantId);
  }
}
