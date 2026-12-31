import { Controller, Get, Post, Patch, Delete, Param, Query, Body, UseGuards, Req, ForbiddenException } from '@nestjs/common';
import { CommandesService } from './commandes.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { OwnershipGuard } from '../../common/guards/ownership.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import {
  CreateCommandeDto,
  UpdatePaiementCommandeDto,
  UpdateStatutCommandeDto,
} from './dto/create-commande.dto';

@Controller('commandes')
@UseGuards(JwtAuthGuard, RolesGuard, OwnershipGuard)
export class CommandesController {
  constructor(private commandesService: CommandesService) {}

  @Get()
  @Roles('SUPER_ADMIN', 'ADMIN', 'DIRECTEUR', 'COMMERCIAL', 'COMPTABLE', 'CAISSIER', 'PREPARATEUR', 'LIVREUR', 'CLIENT')
  async findAll(
    @Req() req: any,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('statut') statut?: string,
    @Query('clientId') clientId?: string,
    @Query('search') search?: string,
    @Query('sort') sort?: string,
    @Query('order') order?: string,
    @Query('paiementStatut') paiementStatut?: string,
  ) {
    // Un client ne peut lister que ses propres commandes, quel que soit le clientId demandé.
    const effectiveClientId = req.user.role === 'CLIENT' ? req.user.clientId : clientId;
    return this.commandesService.findAll(
      req.user.tenantId,
      page ? parseInt(page, 10) : 1,
      limit ? parseInt(limit, 10) : 50,
      statut,
      effectiveClientId,
      search,
      sort,
      order,
      paiementStatut,
    );
  }

  @Get(':id')
  @Roles('SUPER_ADMIN', 'ADMIN', 'DIRECTEUR', 'COMMERCIAL', 'COMPTABLE', 'CAISSIER', 'PREPARATEUR', 'LIVREUR', 'CLIENT')
  async findOne(@Req() req: any, @Param('id') id: string) {
    const commande = await this.commandesService.findOne(req.user.tenantId, id);
    // Vérification de propriété pour les clients
    if (req.user.role === 'CLIENT' && commande.clientId !== req.user.clientId) {
      throw new ForbiddenException('Accès refusé : cette commande ne vous appartient pas');
    }
    return commande;
  }

  @Post()
  @Roles('SUPER_ADMIN', 'ADMIN', 'COMMERCIAL', 'CLIENT')
  async create(@Req() req: any, @Body() dto: CreateCommandeDto) {
    // Le client provient exclusivement du JWT : tout clientId du corps est rejeté par le DTO.
    return this.commandesService.create(req.user.tenantId, dto, req.user.clientId, req.user.id);
  }

  @Patch(':id/annuler')
  @Roles('CLIENT')
  async annuler(@Req() req: any, @Param('id') id: string) {
    return this.commandesService.annulerParClient(
      req.user.tenantId,
      id,
      req.user.id,
      req.user.clientId,
    );
  }

  @Patch(':id/statut')
  @Roles('SUPER_ADMIN', 'ADMIN', 'COMMERCIAL', 'PREPARATEUR', 'LIVREUR')
  async updateStatut(@Req() req: any, @Param('id') id: string, @Body() body: UpdateStatutCommandeDto) {
    return this.commandesService.updateStatut(req.user.tenantId, id, body.statut, req.user.id);
  }

  @Patch(':id/paiement')
  @Roles('SUPER_ADMIN', 'ADMIN', 'COMPTABLE', 'CAISSIER')
  async updatePaiement(@Req() req: any, @Param('id') id: string, @Body() body: UpdatePaiementCommandeDto) {
    return this.commandesService.updatePaiement(
      req.user.tenantId,
      id,
      body.montantPaye,
      body.paiementStatut,
      req.user.id,
    );
  }

  @Delete(':id')
  @Roles('SUPER_ADMIN', 'ADMIN')
  async remove(@Req() req: any, @Param('id') id: string) {
    return this.commandesService.remove(req.user.tenantId, id, req.user.id);
  }
}
