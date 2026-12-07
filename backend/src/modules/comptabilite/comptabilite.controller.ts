import { Controller, Get, Post, Patch, Param, Query, Body, UseGuards, Req } from '@nestjs/common';
import { ComptabiliteService } from './comptabilite.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { CreateEcritureDto } from './dto/ecriture.dto';

@Controller('comptabilite')
@UseGuards(JwtAuthGuard, RolesGuard)
export class ComptabiliteController {
  constructor(private service: ComptabiliteService) {}

  @Get('ecritures')
  @Roles('SUPER_ADMIN', 'ADMIN', 'DIRECTEUR', 'COMPTABLE')
  async getEcritures(@Req() req: any, @Query('journal') journal?: string, @Query('compte') compte?: string, @Query('page') page?: string, @Query('limit') limit?: string) {
    return this.service.getEcritures(req.user.tenantId, journal, compte, page ? parseInt(page) : 1, limit ? parseInt(limit) : 50);
  }

  @Post('ecritures')
  @Roles('SUPER_ADMIN', 'ADMIN', 'COMPTABLE')
  async createEcriture(@Req() req: any, @Body() data: CreateEcritureDto) {
    return this.service.createEcriture(req.user.tenantId, data);
  }

  @Patch('ecritures/:id/valider')
  @Roles('SUPER_ADMIN', 'ADMIN', 'COMPTABLE')
  async valider(@Req() req: any, @Param('id') id: string) {
    return this.service.validerEcriture(req.user.tenantId, id, req.user.id);
  }

  @Get('balance')
  @Roles('SUPER_ADMIN', 'ADMIN', 'DIRECTEUR', 'COMPTABLE')
  async getBalance(@Req() req: any) {
    return this.service.getBalance(req.user.tenantId);
  }

  @Get('grand-livre/:compte')
  @Roles('SUPER_ADMIN', 'ADMIN', 'DIRECTEUR', 'COMPTABLE')
  async getGrandLivre(@Req() req: any, @Param('compte') compte: string) {
    return this.service.getGrandLivre(req.user.tenantId, compte);
  }

  @Get('compte-resultat')
  @Roles('SUPER_ADMIN', 'ADMIN', 'DIRECTEUR', 'COMPTABLE')
  async getCompteResultat(@Req() req: any) {
    return this.service.getCompteResultat(req.user.tenantId);
  }
}
