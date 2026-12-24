import { Controller, Get, Post, Patch, Param, Query, Body, UseGuards, Req } from '@nestjs/common';
import { NotificationsService } from './notifications.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { CreateNotificationDto } from './dto/notification.dto';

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

// Tous les rôles (personnel + client) peuvent consulter et marquer leurs notifications.
const ROLES_LECTURE = [...ROLES_STAFF, 'CLIENT'];

@Controller('notifications')
@UseGuards(JwtAuthGuard, RolesGuard)
export class NotificationsController {
  constructor(private service: NotificationsService) {}

  @Get()
  @Roles(...ROLES_LECTURE)
  async findAll(@Req() req: any, @Query('page') page?: string, @Query('limit') limit?: string) {
    const estClient = req.user.role === 'CLIENT';
    return this.service.findAll(
      req.user.tenantId,
      req.user.id,
      page ? parseInt(page, 10) : 1,
      limit ? parseInt(limit, 10) : 50,
      !estClient,
    );
  }

  @Get('non-lues')
  @Roles(...ROLES_LECTURE)
  async getNonLues(@Req() req: any) {
    const estClient = req.user.role === 'CLIENT';
    return {
      count: await this.service.getNonLues(req.user.tenantId, req.user.id, !estClient),
    };
  }

  @Post()
  @Roles('SUPER_ADMIN', 'ADMIN', 'DIRECTEUR', 'COMMERCIAL')
  async create(@Req() req: any, @Body() data: CreateNotificationDto) {
    return this.service.create(req.user.tenantId, data);
  }

  @Patch(':id/lue')
  @Roles(...ROLES_LECTURE)
  async marquerLue(@Req() req: any, @Param('id') id: string) {
    const estClient = req.user.role === 'CLIENT';
    return this.service.marquerLue(req.user.tenantId, id, req.user.id, !estClient);
  }

  @Post('generer')
  @Roles('SUPER_ADMIN', 'ADMIN', 'DIRECTEUR')
  async generer(@Req() req: any) {
    // Diffusion à toute l'entreprise (userId null) : visible par tout le personnel.
    return this.service.genererNotificationsAutomatiques(req.user.tenantId);
  }

  @Get('templates')
  @Roles('SUPER_ADMIN', 'ADMIN', 'DIRECTEUR', 'COMMERCIAL')
  async getTemplates() {
    return this.service.getTemplates();
  }
}
