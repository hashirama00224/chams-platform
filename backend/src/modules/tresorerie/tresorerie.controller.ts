import { Controller, Get, Post, Param, Query, Body, UseGuards, Req } from '@nestjs/common';
import { TresorerieService } from './tresorerie.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import {
  CreateCompteDto,
  CreateMouvementDto,
  TransfertDto,
} from './dto/tresorerie.dto';

@Controller('tresorerie')
@UseGuards(JwtAuthGuard, RolesGuard)
export class TresorerieController {
  constructor(private service: TresorerieService) {}

  @Get('comptes')
  @Roles('SUPER_ADMIN', 'ADMIN', 'DIRECTEUR', 'COMPTABLE', 'CAISSIER')
  async getComptes(@Req() req: any) {
    return this.service.getComptes(req.user.tenantId);
  }

  @Post('comptes')
  @Roles('SUPER_ADMIN', 'ADMIN')
  async createCompte(@Req() req: any, @Body() data: CreateCompteDto) {
    return this.service.createCompte(req.user.tenantId, data);
  }

  @Get('mouvements')
  @Roles('SUPER_ADMIN', 'ADMIN', 'DIRECTEUR', 'COMPTABLE', 'CAISSIER')
  async getMouvements(@Req() req: any, @Query('compteId') compteId?: string, @Query('page') page?: string, @Query('limit') limit?: string) {
    return this.service.getMouvements(req.user.tenantId, compteId, page ? parseInt(page) : 1, limit ? parseInt(limit) : 50);
  }

  @Post('mouvements')
  @Roles('SUPER_ADMIN', 'ADMIN', 'COMPTABLE', 'CAISSIER')
  async createMouvement(@Req() req: any, @Body() data: CreateMouvementDto) {
    return this.service.createMouvement(req.user.tenantId, data, req.user.id);
  }

  @Post('transfert')
  @Roles('SUPER_ADMIN', 'ADMIN', 'COMPTABLE')
  async transfert(@Req() req: any, @Body() data: TransfertDto) {
    return this.service.transfert(req.user.tenantId, data, req.user.id);
  }

  @Get('situation')
  @Roles('SUPER_ADMIN', 'ADMIN', 'DIRECTEUR', 'COMPTABLE')
  async getSituation(@Req() req: any) {
    return this.service.getSituation(req.user.tenantId);
  }
}
