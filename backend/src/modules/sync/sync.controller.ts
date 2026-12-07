import { Controller, Get, Post, Query, Body, UseGuards, Req } from '@nestjs/common';
import { SyncService } from './sync.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { PushSyncDto } from './dto/sync.dto';

@Controller('sync')
@UseGuards(JwtAuthGuard, RolesGuard)
export class SyncController {
  constructor(private service: SyncService) {}

  @Get('pull')
  async pull(@Req() req: any, @Query('since') since?: string) {
    return this.service.pull(req.user.tenantId, since);
  }

  @Post('push')
  async push(@Req() req: any, @Body() body: PushSyncDto) {
    return this.service.push(req.user.tenantId, body.operations, req.user.id);
  }
}
