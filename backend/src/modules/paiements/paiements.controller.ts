import { Body, Controller, Delete, Get, Param, Post, Query, Req, UseGuards } from '@nestjs/common';
import { PaiementsService } from './paiements.service';
import { CreatePaiementDto } from './dto/create-paiement.dto';
import { AnnulerPaiementDto } from './dto/annuler-paiement.dto';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';

@Controller('paiements')
@UseGuards(JwtAuthGuard, RolesGuard)
export class PaiementsController {
  constructor(private paiementsService: PaiementsService) {}

  @Get()
  @Roles('SUPER_ADMIN', 'ADMIN', 'DIRECTEUR', 'COMPTABLE', 'CAISSIER')
  async findAll(
    @Req() req: any,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('search') search?: string,
    @Query('mode') mode?: string,
    @Query('from') from?: string,
    @Query('to') to?: string,
  ) {
    return this.paiementsService.findAll(req.user.tenantId, { page, limit, search, mode, from, to });
  }

  @Post()
  @Roles('SUPER_ADMIN', 'ADMIN', 'COMPTABLE', 'CAISSIER')
  async create(@Req() req: any, @Body() dto: CreatePaiementDto) {
    return this.paiementsService.create(req.user.tenantId, dto, req.user.id);
  }

  @Delete(':id')
  @Roles('SUPER_ADMIN', 'ADMIN', 'COMPTABLE')
  async remove(@Req() req: any, @Param('id') id: string, @Body() dto?: AnnulerPaiementDto) {
    return this.paiementsService.remove(req.user.tenantId, id, dto?.motif, req.user.id);
  }
}
