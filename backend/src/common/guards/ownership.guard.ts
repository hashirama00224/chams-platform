import { Injectable, CanActivate, ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class OwnershipGuard implements CanActivate {
  constructor(
    private reflector: Reflector,
    private prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const user = request.user;

    if (!user) return false;

    // Super admin, admin et directeur peuvent tout voir
    if (['SUPER_ADMIN', 'ADMIN', 'DIRECTEUR'].includes(user.role)) {
      return true;
    }

    // Pour les clients : un paramètre `clientId` explicite ne peut viser qu'eux-mêmes.
    // Les routes portant un `:id` de ressource (commande, etc.) vérifient la
    // propriété dans leur contrôleur/service, car cet identifiant n'est pas un clientId.
    if (user.role === 'CLIENT') {
      const clientId = request.params?.clientId;
      if (clientId && user.clientId !== clientId) {
        throw new ForbiddenException("Accès refusé : vous ne pouvez accéder qu'à vos propres données");
      }
    }

    return true;
  }
}
