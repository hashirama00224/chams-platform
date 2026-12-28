import { Module } from '@nestjs/common';
import { NotificationsService } from './notifications.service';
import { NotificationsController } from './notifications.controller';
import { AlertesCronService } from './alertes.cron';
import { PrismaService } from '../../prisma/prisma.service';

@Module({
  controllers: [NotificationsController],
  providers: [NotificationsService, AlertesCronService, PrismaService],
  exports: [NotificationsService],
})
export class NotificationsModule {}
