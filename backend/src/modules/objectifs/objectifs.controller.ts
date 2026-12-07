import { Body, Controller, Get, Param, Put, Req, UseGuards } from '@nestjs/common';
import { ObjectifsService } from './objectifs.service';
import { UpdateObjectifDto } from './dto/update-objectif.dto';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';

@Controller('objectifs')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('SUPER_ADMIN', 'ADMIN', 'DIRECTEUR')
export class ObjectifsController {
  constructor(private objectifsService: ObjectifsService) {}

  @Get(':mois')
  async get(@Req() req: any, @Param('mois') mois: string) {
    return this.objectifsService.get(req.user.tenantId, mois);
  }

  @Put(':mois')
  async upsert(@Req() req: any, @Param('mois') mois: string, @Body() dto: UpdateObjectifDto) {
    return this.objectifsService.upsert(req.user.tenantId, mois, dto);
  }
}
