import { Controller, Get, Post, Body, Query, UseGuards, Req } from '@nestjs/common';
import { ApprovisionnementsService } from './approvisionnements.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { GenererApproDto, RecevoirApproDto } from './dto/approvisionnement.dto';

@Controller('approvisionnements')
@UseGuards(JwtAuthGuard, RolesGuard)
export class ApprovisionnementsController {
  constructor(private service: ApprovisionnementsService) {}

  @Get('suggestions')
  @Roles('SUPER_ADMIN', 'ADMIN', 'DIRECTEUR', 'GESTIONNAIRE_STOCK', 'COMPTABLE')
  getSuggestions(@Req() req: any) {
    return this.service.getSuggestions(req.user.tenantId);
  }

  @Get('commandes')
  @Roles('SUPER_ADMIN', 'ADMIN', 'DIRECTEUR', 'GESTIONNAIRE_STOCK', 'COMPTABLE')
  getCommandes(@Req() req: any, @Query('limit') limit?: string) {
    return this.service.getCommandesGenerees(req.user.tenantId, limit ? parseInt(limit) : 20);
  }

  @Post('generer')
  @Roles('SUPER_ADMIN', 'ADMIN', 'DIRECTEUR', 'GESTIONNAIRE_STOCK')
  generer(@Req() req: any, @Body() dto: GenererApproDto) {
    return this.service.generer(req.user.tenantId, dto, req.user.id);
  }

  @Post('recevoir')
  @Roles('SUPER_ADMIN', 'ADMIN', 'DIRECTEUR', 'GESTIONNAIRE_STOCK')
  async recevoir(@Req() req: any, @Body() dto: RecevoirApproDto) {
    return this.service.recevoir(req.user.tenantId, dto.achatId, dto.qtes, req.user.id);
  }
}
