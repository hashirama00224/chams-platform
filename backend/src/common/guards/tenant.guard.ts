import { Injectable, CanActivate, ExecutionContext, ForbiddenException } from '@nestjs/common';

@Injectable()
export class TenantGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest();
    const user = request.user;

    if (!user) return false;

    // Super admin peut accéder à tous les tenants
    if (user.role === 'SUPER_ADMIN') return true;

    // Vérifier que le tenantId dans la requête correspond à celui de l'utilisateur
    const tenantId = request.params?.tenantId || request.body?.tenantId || request.query?.tenantId;
    if (tenantId && tenantId !== user.tenantId) {
      throw new ForbiddenException('Accès refusé à ce tenant');
    }

    return true;
  }
}
