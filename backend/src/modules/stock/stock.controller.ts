import { Controller, Get, Query, Req, UseGuards } from '@nestjs/common';
import { StockService } from './stock.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';

@Controller('stock')
@UseGuards(JwtAuthGuard, RolesGuard)
export class StockController {
  constructor(private service: StockService) {}

  @Get('mouvements')
  @Roles('SUPER_ADMIN', 'ADMIN', 'DIRECTEUR', 'COMPTABLE', 'GESTIONNAIRE_STOCK')
  async getMouvements(
    @Req() req: any,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('produitId') produitId?: string,
    @Query('type') type?: string,
    @Query('debut') debut?: string,
    @Query('fin') fin?: string,
    @Query('search') search?: string,
  ) {
    return this.service.getMouvements(req.user.tenantId, {
      page,
      limit,
      produitId,
      type,
      debut,
      fin,
      search,
    });
  }
}
