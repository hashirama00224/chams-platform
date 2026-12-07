import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';

/**
 * Guard global exécuté après JwtAuthGuard (S0.6).
 *
 * Le tenant est porté exclusivement par le JWT. Toute tentative de fournir un
 * autre tenantId dans l'URL, la query ou le corps est refusée : le serveur ne
 * fait jamais confiance à un tenant fourni par le client.
 */
@Injectable()
export class TenantGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest();
    const user = request.user;

    // Routes publiques (login, register, refresh) : pas encore de JWT.
    if (!user) return true;

    if (!user.tenantId) {
      throw new ForbiddenException('JWT sans tenant');
    }

    const tenantDemande =
      request.params?.tenantId ?? request.body?.tenantId ?? request.query?.tenantId;

    if (tenantDemande && tenantDemande !== user.tenantId) {
      throw new ForbiddenException('Accès refusé à ce tenant');
    }

    return true;
  }
}
