import { Controller, Get, Post, Patch, Delete, Param, Query, Body, UseGuards, Req } from '@nestjs/common';
import { ProduitsService } from './produits.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { CreateProduitDto, UpdateProduitDto, UpdateStockDto } from './dto/produit.dto';

@Controller('produits')
@UseGuards(JwtAuthGuard, RolesGuard)
export class ProduitsController {
  constructor(private produitsService: ProduitsService) {}

  @Get()
  @Roles('SUPER_ADMIN', 'ADMIN', 'DIRECTEUR', 'COMMERCIAL', 'COMPTABLE', 'GESTIONNAIRE_STOCK', 'CAISSIER', 'CLIENT')
  async findAll(
    @Req() req: any,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('search') search?: string,
    @Query('categorie') categorie?: string,
    @Query('sort') sort?: string,
    @Query('order') order?: string,
  ) {
    return this.produitsService.findAll(
      req.user.tenantId,
      page ? parseInt(page, 10) : 1,
      limit ? parseInt(limit, 10) : 50,
      search,
      categorie,
      sort,
      order,
    );
  }

  @Get('alertes')
  @Roles('SUPER_ADMIN', 'ADMIN', 'DIRECTEUR', 'COMMERCIAL', 'COMPTABLE', 'GESTIONNAIRE_STOCK', 'CAISSIER')
  async getAlertes(@Req() req: any) {
    return this.produitsService.getAlertes(req.user.tenantId);
  }

  // Écran Péremption (doit rester avant @Get(':id')).
  @Get('peremption')
  @Roles('SUPER_ADMIN', 'ADMIN', 'DIRECTEUR', 'COMPTABLE', 'GESTIONNAIRE_STOCK')
  async getPeremption(
    @Req() req: any,
    @Query('statut') statut?: string,
    @Query('search') search?: string,
    @Query('jours') jours?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.produitsService.getPeremption(req.user.tenantId, {
      statut,
      search,
      jours: jours ? parseInt(jours, 10) : undefined,
      page: page ? parseInt(page, 10) : undefined,
      limit: limit ? parseInt(limit, 10) : undefined,
    });
  }

  // Scan code-barres (doit rester avant @Get(':id')).
  @Get('code-barres/:code')
  @Roles('SUPER_ADMIN', 'ADMIN', 'DIRECTEUR', 'COMMERCIAL', 'COMPTABLE', 'GESTIONNAIRE_STOCK', 'CAISSIER', 'PREPARATEUR')
  async findByCodeBarres(@Req() req: any, @Param('code') code: string) {
    return this.produitsService.findByCodeBarres(req.user.tenantId, code);
  }

  @Get(':id')
  @Roles('SUPER_ADMIN', 'ADMIN', 'DIRECTEUR', 'COMMERCIAL', 'COMPTABLE', 'GESTIONNAIRE_STOCK', 'CAISSIER', 'CLIENT')
  async findOne(@Req() req: any, @Param('id') id: string) {
    return this.produitsService.findOne(req.user.tenantId, id);
  }

  @Post()
  @Roles('SUPER_ADMIN', 'ADMIN', 'GESTIONNAIRE_STOCK')
  async create(@Req() req: any, @Body() data: CreateProduitDto) {
    return this.produitsService.create(req.user.tenantId, data, req.user.id);
  }

  @Patch(':id')
  @Roles('SUPER_ADMIN', 'ADMIN', 'GESTIONNAIRE_STOCK')
  async update(@Req() req: any, @Param('id') id: string, @Body() data: UpdateProduitDto) {
    return this.produitsService.update(req.user.tenantId, id, data, req.user.id);
  }

  @Delete(':id')
  @Roles('SUPER_ADMIN', 'ADMIN')
  async remove(@Req() req: any, @Param('id') id: string) {
    return this.produitsService.remove(req.user.tenantId, id);
  }

  @Post(':id/stock')
  @Roles('SUPER_ADMIN', 'ADMIN', 'GESTIONNAIRE_STOCK', 'CAISSIER')
  async updateStock(@Req() req: any, @Param('id') id: string, @Body() body: UpdateStockDto) {
    return this.produitsService.updateStock(
      req.user.tenantId,
      id,
      body.quantite,
      body.type,
      body.motif,
      req.user.id,
    );
  }
}
