import { Controller, Get, Query, Req, UseGuards } from '@nestjs/common';
import { RechercheService } from './recherche.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';

const ROLES_STAFF = [
  'SUPER_ADMIN',
  'ADMIN',
  'DIRECTEUR',
  'COMMERCIAL',
  'COMPTABLE',
  'GESTIONNAIRE_STOCK',
  'CAISSIER',
  'PREPARATEUR',
  'LIVREUR',
];

@Controller('recherche')
@UseGuards(JwtAuthGuard, RolesGuard)
export class RechercheController {
  constructor(private service: RechercheService) {}

  @Get()
  @Roles(...ROLES_STAFF)
  rechercher(@Req() req: any, @Query('q') q?: string) {
    return this.service.rechercher(req.user.tenantId, req.user.role, q);
  }
}
