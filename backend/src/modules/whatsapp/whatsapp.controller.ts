import { Controller, Get, Post, Body, Query, UseGuards, Req } from '@nestjs/common';
import { WhatsappService } from './whatsapp.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { ConstruireMessageDto, JournalWhatsappDto } from './dto/whatsapp.dto';

const ROLES_COMMERCIAL = [
  'SUPER_ADMIN',
  'ADMIN',
  'DIRECTEUR',
  'COMMERCIAL',
  'COMPTABLE',
];

@Controller('whatsapp')
@UseGuards(JwtAuthGuard, RolesGuard)
export class WhatsappController {
  constructor(private service: WhatsappService) {}

  @Get('modeles')
  @Roles(...ROLES_COMMERCIAL)
  getModeles() {
    return this.service.getModeles();
  }

  @Get('clients')
  @Roles(...ROLES_COMMERCIAL)
  getClients(@Req() req: any) {
    return this.service.getClients(req.user.tenantId);
  }

  @Post('message')
  @Roles(...ROLES_COMMERCIAL)
  construireMessage(@Req() req: any, @Body() dto: ConstruireMessageDto) {
    return this.service.construireMessage(req.user.tenantId, dto);
  }

  @Post('journal')
  @Roles(...ROLES_COMMERCIAL)
  journaliser(@Req() req: any, @Body() dto: JournalWhatsappDto) {
    return this.service.journaliser(req.user.tenantId, req.user.id, dto);
  }

  @Get('historique')
  @Roles(...ROLES_COMMERCIAL)
  getHistorique(@Req() req: any, @Query('limit') limit?: string) {
    return this.service.getHistorique(req.user.tenantId, limit ? parseInt(limit) : 30);
  }
}
