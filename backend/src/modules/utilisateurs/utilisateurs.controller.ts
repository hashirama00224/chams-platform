import { Controller, Get, Post, Patch, Delete, Param, Query, Body, UseGuards, Req } from '@nestjs/common';
import { UtilisateursService } from './utilisateurs.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import {
  CreateUtilisateurDto,
  ReinitialiserMotDePasseDto,
  UpdateUtilisateurDto,
  ValiderClientDto,
} from './dto/utilisateur.dto';

@Controller('utilisateurs')
@UseGuards(JwtAuthGuard, RolesGuard)
export class UtilisateursController {
  constructor(private service: UtilisateursService) {}

  @Get()
  @Roles('SUPER_ADMIN', 'ADMIN', 'DIRECTEUR')
  async findAll(@Req() req: any, @Query('search') search?: string) {
    return this.service.findAll(req.user.tenantId, search);
  }

  @Get('inscriptions-en-attente')
  @Roles('SUPER_ADMIN', 'ADMIN')
  async getInscriptionsEnAttente(@Req() req: any) {
    return this.service.findInscriptionsEnAttente(req.user.tenantId);
  }

  @Get('livreurs')
  @Roles('SUPER_ADMIN', 'ADMIN', 'DIRECTEUR', 'PREPARATEUR')
  async findLivreurs(@Req() req: any) {
    return this.service.findLivreurs(req.user.tenantId);
  }

  @Get(':id')
  @Roles('SUPER_ADMIN', 'ADMIN', 'DIRECTEUR')
  async findOne(@Req() req: any, @Param('id') id: string) {
    return this.service.findOne(req.user.tenantId, id);
  }

  @Post()
  @Roles('SUPER_ADMIN', 'ADMIN')
  async create(@Req() req: any, @Body() data: CreateUtilisateurDto) {
    return this.service.create(req.user.tenantId, data, req.user);
  }

  @Patch(':id')
  @Roles('SUPER_ADMIN', 'ADMIN')
  async update(@Req() req: any, @Param('id') id: string, @Body() data: UpdateUtilisateurDto) {
    return this.service.update(req.user.tenantId, id, data, req.user);
  }

  @Patch(':id/mot-de-passe')
  @Roles('SUPER_ADMIN', 'ADMIN')
  async reinitialiserMotDePasse(
    @Req() req: any,
    @Param('id') id: string,
    @Body() body: ReinitialiserMotDePasseDto,
  ) {
    return this.service.reinitialiserMotDePasse(req.user.tenantId, id, body?.password);
  }

  @Delete(':id')
  @Roles('SUPER_ADMIN', 'ADMIN')
  async remove(@Req() req: any, @Param('id') id: string) {
    return this.service.remove(req.user.tenantId, id, req.user);
  }

  @Post(':id/valider-client')
  @Roles('SUPER_ADMIN', 'ADMIN')
  async validerClient(
    @Req() req: any,
    @Param('id') id: string,
    @Body() body: ValiderClientDto,
  ) {
    return this.service.validerClient(req.user.tenantId, id, body || {}, req.user);
  }
}
