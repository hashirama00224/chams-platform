import { Controller, Get, Patch, Body, UseGuards, Req } from '@nestjs/common';
import { ParametresService } from './parametres.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { UpdateParametresDto } from './dto/parametres.dto';

@Controller('parametres')
@UseGuards(JwtAuthGuard, RolesGuard)
export class ParametresController {
  constructor(private service: ParametresService) {}

  @Get()
  @Roles('SUPER_ADMIN', 'ADMIN', 'DIRECTEUR', 'COMMERCIAL', 'COMPTABLE', 'GESTIONNAIRE_STOCK', 'CAISSIER', 'PREPARATEUR', 'LIVREUR', 'CLIENT')
  async findOne(@Req() req: any) {
    return this.service.findOne(req.user.tenantId);
  }

  @Patch()
  @Roles('SUPER_ADMIN', 'ADMIN', 'DIRECTEUR')
  async update(@Req() req: any, @Body() data: UpdateParametresDto) {
    return this.service.update(req.user.tenantId, data);
  }
}
