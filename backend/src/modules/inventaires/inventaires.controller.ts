import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { InventairesService } from './inventaires.service';
import {
  CompterLigneDto,
  CreateInventaireDto,
  UpdateInventaireDto,
} from './dto/inventaire.dto';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';

const LECTURE = ['SUPER_ADMIN', 'ADMIN', 'DIRECTEUR', 'COMPTABLE', 'GESTIONNAIRE_STOCK'];
const GESTION = ['SUPER_ADMIN', 'ADMIN', 'DIRECTEUR', 'GESTIONNAIRE_STOCK'];

@Controller('inventaires')
@UseGuards(JwtAuthGuard, RolesGuard)
export class InventairesController {
  constructor(private inventairesService: InventairesService) {}

  @Get()
  @Roles(...LECTURE)
  async findAll(
    @Req() req: any,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('statut') statut?: string,
    @Query('search') search?: string,
  ) {
    return this.inventairesService.findAll(req.user.tenantId, { page, limit, statut, search });
  }

  @Post()
  @Roles(...GESTION)
  async create(@Req() req: any, @Body() dto: CreateInventaireDto) {
    return this.inventairesService.create(req.user.tenantId, dto, req.user.id);
  }

  @Get(':id')
  @Roles(...LECTURE)
  async findOne(@Req() req: any, @Param('id') id: string) {
    return this.inventairesService.findOne(req.user.tenantId, id);
  }

  @Patch(':id')
  @Roles(...GESTION)
  async update(@Req() req: any, @Param('id') id: string, @Body() dto: UpdateInventaireDto) {
    return this.inventairesService.update(req.user.tenantId, id, dto);
  }

  @Patch(':id/lignes/:ligneId')
  @Roles(...GESTION)
  async compterLigne(
    @Req() req: any,
    @Param('id') id: string,
    @Param('ligneId') ligneId: string,
    @Body() dto: CompterLigneDto,
  ) {
    return this.inventairesService.compterLigne(
      req.user.tenantId,
      id,
      ligneId,
      dto.stockCompte,
    );
  }

  @Post(':id/valider')
  @Roles(...GESTION)
  async valider(@Req() req: any, @Param('id') id: string) {
    return this.inventairesService.valider(req.user.tenantId, id, req.user.id);
  }

  @Post(':id/annuler')
  @Roles(...GESTION)
  async annuler(@Req() req: any, @Param('id') id: string) {
    return this.inventairesService.annuler(req.user.tenantId, id);
  }

  @Delete(':id')
  @Roles(...GESTION)
  async remove(@Req() req: any, @Param('id') id: string) {
    return this.inventairesService.remove(req.user.tenantId, id);
  }
}
