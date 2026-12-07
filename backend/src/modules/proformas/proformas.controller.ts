import { Controller, Get, Post, Patch, Delete, Param, Query, Body, UseGuards, Req } from '@nestjs/common';
import { ProformasService } from './proformas.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import {
  CreateProformaDto,
  StatutProformaDto,
  UpdateProformaDto,
} from './dto/proforma.dto';

@Controller('proformas')
@UseGuards(JwtAuthGuard, RolesGuard)
export class ProformasController {
  constructor(private service: ProformasService) {}

  @Get()
  @Roles('SUPER_ADMIN', 'ADMIN', 'DIRECTEUR', 'COMMERCIAL', 'COMPTABLE')
  async findAll(
    @Req() req: any,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('statut') statut?: string,
    @Query('search') search?: string,
  ) {
    return this.service.findAll(
      req.user.tenantId,
      page ? parseInt(page) : 1,
      limit ? parseInt(limit) : 50,
      statut,
      search,
    );
  }

  @Get(':id')
  @Roles('SUPER_ADMIN', 'ADMIN', 'DIRECTEUR', 'COMMERCIAL', 'COMPTABLE')
  async findOne(@Req() req: any, @Param('id') id: string) {
    return this.service.findOne(req.user.tenantId, id);
  }

  @Post()
  @Roles('SUPER_ADMIN', 'ADMIN', 'DIRECTEUR', 'COMMERCIAL')
  async create(@Req() req: any, @Body() data: CreateProformaDto) {
    return this.service.create(req.user.tenantId, data, req.user.id);
  }

  @Patch(':id')
  @Roles('SUPER_ADMIN', 'ADMIN', 'DIRECTEUR', 'COMMERCIAL')
  async update(@Req() req: any, @Param('id') id: string, @Body() data: UpdateProformaDto) {
    return this.service.update(req.user.tenantId, id, data);
  }

  @Patch(':id/statut')
  @Roles('SUPER_ADMIN', 'ADMIN', 'DIRECTEUR', 'COMMERCIAL')
  async updateStatut(@Req() req: any, @Param('id') id: string, @Body() body: StatutProformaDto) {
    return this.service.updateStatut(req.user.tenantId, id, body?.statut);
  }

  @Post(':id/convertir')
  @Roles('SUPER_ADMIN', 'ADMIN', 'DIRECTEUR', 'COMMERCIAL')
  async convertir(@Req() req: any, @Param('id') id: string) {
    return this.service.convertirEnCommande(req.user.tenantId, id, req.user.id);
  }

  @Delete(':id')
  @Roles('SUPER_ADMIN', 'ADMIN', 'DIRECTEUR')
  async remove(@Req() req: any, @Param('id') id: string) {
    return this.service.remove(req.user.tenantId, id);
  }
}
