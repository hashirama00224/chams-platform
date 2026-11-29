import { Controller, Get, UseGuards, Req } from '@nestjs/common';
import { FinancesService } from './finances.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';

@Controller('finances')
@UseGuards(JwtAuthGuard, RolesGuard)
export class FinancesController {
  constructor(private service: FinancesService) {}

  @Get('dashboard')
  @Roles('SUPER_ADMIN', 'ADMIN', 'DIRECTEUR', 'COMPTABLE')
  async getDashboard(@Req() req: any) {
    return this.service.getDashboard(req.user.tenantId);
  }

  @Get('creances')
  @Roles('SUPER_ADMIN', 'ADMIN', 'DIRECTEUR', 'COMPTABLE')
  async getCreances(@Req() req: any) {
    return this.service.getCreances(req.user.tenantId);
  }

  @Get('synthese-mensuelle')
  @Roles('SUPER_ADMIN', 'ADMIN', 'DIRECTEUR', 'COMPTABLE')
  async getSyntheseMensuelle(@Req() req: any) {
    return this.service.getSyntheseMensuelle(req.user.tenantId);
  }

  @Get('top-clients')
  @Roles('SUPER_ADMIN', 'ADMIN', 'DIRECTEUR', 'COMPTABLE', 'COMMERCIAL')
  async getTopClients(@Req() req: any) {
    return this.service.getTopClients(req.user.tenantId);
  }
}
