import { Controller, Get, Post, Patch, Delete, Param, Query, Body, UseGuards, Req } from '@nestjs/common';
import { FournisseursService } from './fournisseurs.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { CreateFournisseurDto, UpdateFournisseurDto } from './dto/fournisseur.dto';

@Controller('fournisseurs')
@UseGuards(JwtAuthGuard, RolesGuard)
export class FournisseursController {
  constructor(private service: FournisseursService) {}

  @Get()
  @Roles('SUPER_ADMIN', 'ADMIN', 'DIRECTEUR', 'COMPTABLE', 'GESTIONNAIRE_STOCK')
  async findAll(@Req() req: any, @Query('page') page?: string, @Query('limit') limit?: string, @Query('search') search?: string) {
    return this.service.findAll(req.user.tenantId, page ? parseInt(page) : 1, limit ? parseInt(limit) : 50, search);
  }

  @Get(':id')
  @Roles('SUPER_ADMIN', 'ADMIN', 'DIRECTEUR', 'COMPTABLE', 'GESTIONNAIRE_STOCK')
  async findOne(@Req() req: any, @Param('id') id: string) {
    return this.service.findOne(req.user.tenantId, id);
  }

  @Post()
  @Roles('SUPER_ADMIN', 'ADMIN', 'GESTIONNAIRE_STOCK')
  async create(@Req() req: any, @Body() data: CreateFournisseurDto) {
    return this.service.create(req.user.tenantId, data);
  }

  @Patch(':id')
  @Roles('SUPER_ADMIN', 'ADMIN', 'GESTIONNAIRE_STOCK')
  async update(@Req() req: any, @Param('id') id: string, @Body() data: UpdateFournisseurDto) {
    return this.service.update(req.user.tenantId, id, data);
  }

  @Delete(':id')
  @Roles('SUPER_ADMIN', 'ADMIN')
  async remove(@Req() req: any, @Param('id') id: string) {
    return this.service.remove(req.user.tenantId, id);
  }
}
