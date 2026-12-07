import { Controller, Get, Post, Patch, Param, Query, Body, UseGuards, Req } from '@nestjs/common';
import { NotificationsService } from './notifications.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { CreateNotificationDto } from './dto/notification.dto';

@Controller('notifications')
@UseGuards(JwtAuthGuard, RolesGuard)
export class NotificationsController {
  constructor(private service: NotificationsService) {}

  @Get()
  @Roles('SUPER_ADMIN', 'ADMIN', 'DIRECTEUR', 'COMMERCIAL')
  async findAll(@Req() req: any, @Query('page') page?: string, @Query('limit') limit?: string) {
    return this.service.findAll(req.user.tenantId, req.user.id, page ? parseInt(page) : 1, limit ? parseInt(limit) : 50);
  }

  @Get('non-lues')
  @Roles('SUPER_ADMIN', 'ADMIN', 'DIRECTEUR', 'COMMERCIAL', 'CLIENT')
  async getNonLues(@Req() req: any) {
    return { count: await this.service.getNonLues(req.user.tenantId, req.user.id) };
  }

  @Post()
  @Roles('SUPER_ADMIN', 'ADMIN', 'DIRECTEUR', 'COMMERCIAL')
  async create(@Req() req: any, @Body() data: CreateNotificationDto) {
    return this.service.create(req.user.tenantId, data);
  }

  @Patch(':id/lue')
  @Roles('SUPER_ADMIN', 'ADMIN', 'DIRECTEUR', 'COMMERCIAL', 'CLIENT')
  async marquerLue(@Req() req: any, @Param('id') id: string) {
    return this.service.marquerLue(req.user.tenantId, id);
  }

  @Post('generer')
  @Roles('SUPER_ADMIN', 'ADMIN', 'DIRECTEUR')
  async generer(@Req() req: any) {
    return this.service.genererNotificationsAutomatiques(req.user.tenantId);
  }

  @Get('templates')
  @Roles('SUPER_ADMIN', 'ADMIN', 'DIRECTEUR', 'COMMERCIAL')
  async getTemplates() {
    return this.service.getTemplates();
  }
}
