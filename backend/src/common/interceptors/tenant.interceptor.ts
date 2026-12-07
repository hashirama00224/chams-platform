import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import { from, lastValueFrom, Observable } from 'rxjs';
import { PrismaService } from '../../prisma/prisma.service';

/**
 * Ouvre une transaction PostgreSQL par requête authentifiée et y applique
 * `SET LOCAL app.tenant_id`. Le contexte est porté par AsyncLocalStorage :
 * toutes les requêtes Prisma du handler utilisent la même transaction.
 *
 * Les routes publiques (login, register, refresh) n'ont pas d'utilisateur :
 * elles gèrent elles-mêmes leur transaction via `PrismaService.withTenant`.
 */
@Injectable()
export class TenantInterceptor implements NestInterceptor {
  constructor(private prisma: PrismaService) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const request = context.switchToHttp().getRequest();
    const tenantId = request.user?.tenantId;

    if (!tenantId) return next.handle();

    // La transaction doit englober toute l'exécution du handler pour que
    // SET LOCAL s'applique à chaque requête SQL de la requête HTTP.
    return from(
      this.prisma.withTenant(tenantId, () => lastValueFrom(next.handle())),
    );
  }
}
