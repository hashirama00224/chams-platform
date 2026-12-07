import { Controller, Get, Post, Patch, Param, Query, Body, UseGuards, Req } from '@nestjs/common';
import { LivraisonsService } from './livraisons.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { CreateLivraisonDto } from './dto/livraison.dto';

@Controller('livraisons')
@UseGuards(JwtAuthGuard, RolesGuard)
export class LivraisonsController {
  constructor(private service: LivraisonsService) {}

  @Get()
  @Roles('SUPER_ADMIN', 'ADMIN', 'DIRECTEUR', 'COMMERCIAL', 'PREPARATEUR', 'LIVREUR')
  async findAll(@Req() req: any, @Query('page') page?: string, @Query('limit') limit?: string) {
    return this.service.findAll(
      req.user.tenantId,
      page ? parseInt(page) : 1,
      limit ? parseInt(limit) : 50,
      req.user.role === 'LIVREUR' ? req.user.id : undefined,
    );
  }

  @Post()
  @Roles('SUPER_ADMIN', 'ADMIN', 'PREPARATEUR')
  async create(@Req() req: any, @Body() data: CreateLivraisonDto) {
    return this.service.create(req.user.tenantId, data, req.user.id);
  }

  @Patch(':id/terminer')
  @Roles('SUPER_ADMIN', 'ADMIN', 'LIVREUR')
  async terminer(@Req() req: any, @Param('id') id: string) {
    return this.service.terminer(req.user.tenantId, id, req.user.id, req.user.role);
  }
}
