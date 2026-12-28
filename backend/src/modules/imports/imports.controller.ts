import { Body, Controller, Post, Req, UseGuards } from '@nestjs/common';
import { ImportsService } from './imports.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { ImportCsvDto } from './dto/import.dto';

@Controller('imports')
@UseGuards(JwtAuthGuard, RolesGuard)
export class ImportsController {
  constructor(private service: ImportsService) {}

  @Post('csv')
  @Roles('SUPER_ADMIN', 'ADMIN', 'DIRECTEUR')
  importer(@Req() req: any, @Body() dto: ImportCsvDto) {
    return this.service.importerCsv(req.user.tenantId, dto, req.user.id);
  }
}
