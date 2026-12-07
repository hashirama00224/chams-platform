import { Body, Controller, Post, Req, UseGuards } from '@nestjs/common';
import { PaiementsService } from './paiements.service';
import { CreatePaiementDto } from './dto/create-paiement.dto';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';

@Controller('paiements')
@UseGuards(JwtAuthGuard, RolesGuard)
export class PaiementsController {
  constructor(private paiementsService: PaiementsService) {}

  @Post()
  @Roles('SUPER_ADMIN', 'ADMIN', 'COMPTABLE', 'CAISSIER')
  async create(@Req() req: any, @Body() dto: CreatePaiementDto) {
    return this.paiementsService.create(req.user.tenantId, dto, req.user.id);
  }
}
