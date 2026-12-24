import { Controller, Get, Post, Patch, Delete, Param, Query, Body, UseGuards, Req, ForbiddenException } from '@nestjs/common';
import { ClientsService } from './clients.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { OwnershipGuard } from '../../common/guards/ownership.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { CreateClientDto, UpdateClientDto } from './dto/client.dto';

@Controller('clients')
@UseGuards(JwtAuthGuard, RolesGuard, OwnershipGuard)
export class ClientsController {
  constructor(private clientsService: ClientsService) {}

  @Get()
  @Roles('SUPER_ADMIN', 'ADMIN', 'DIRECTEUR', 'COMMERCIAL', 'COMPTABLE', 'CAISSIER')
  async findAll(
    @Req() req: any,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('search') search?: string,
    @Query('sort') sort?: string,
    @Query('order') order?: string,
  ) {
    return this.clientsService.findAll(
      req.user.tenantId,
      page ? parseInt(page, 10) : 1,
      limit ? parseInt(limit, 10) : 50,
      search,
      sort,
      order,
    );
  }

  @Get(':id')
  @Roles('SUPER_ADMIN', 'ADMIN', 'DIRECTEUR', 'COMMERCIAL', 'COMPTABLE', 'CAISSIER', 'CLIENT')
  async findOne(@Req() req: any, @Param('id') id: string) {
    // Client ne peut voir que sa propre fiche
    if (req.user.role === 'CLIENT' && req.user.clientId !== id) {
      throw new ForbiddenException('Accès refusé');
    }
    return this.clientsService.findOne(req.user.tenantId, id);
  }

  @Get(':id/dashboard')
  @Roles('SUPER_ADMIN', 'ADMIN', 'DIRECTEUR', 'COMMERCIAL', 'COMPTABLE', 'CAISSIER', 'CLIENT')
  async getDashboard(@Req() req: any, @Param('id') id: string) {
    if (req.user.role === 'CLIENT' && req.user.clientId !== id) {
      throw new ForbiddenException('Accès refusé');
    }
    return this.clientsService.getDashboard(req.user.tenantId, id);
  }

  @Post()
  @Roles('SUPER_ADMIN', 'ADMIN', 'COMMERCIAL')
  async create(@Req() req: any, @Body() data: CreateClientDto) {
    return this.clientsService.create(req.user.tenantId, data);
  }

  @Patch(':id')
  @Roles('SUPER_ADMIN', 'ADMIN', 'COMMERCIAL')
  async update(@Req() req: any, @Param('id') id: string, @Body() data: UpdateClientDto) {
    return this.clientsService.update(req.user.tenantId, id, data);
  }

  @Delete(':id')
  @Roles('SUPER_ADMIN', 'ADMIN')
  async remove(@Req() req: any, @Param('id') id: string) {
    return this.clientsService.remove(req.user.tenantId, id);
  }
}
