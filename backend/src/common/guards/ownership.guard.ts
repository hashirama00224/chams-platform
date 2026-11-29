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

    // Super admin et admin peuvent tout voir
    if (['SUPER_ADMIN', 'ADMIN', 'DIRECTEUR'].includes(user.role)) {
      return true;
    }

    // Pour les clients, vérifier qu'ils accèdent à leurs propres données
    if (user.role === 'CLIENT') {
      const clientId = request.params?.id || request.params?.clientId;
      if (clientId && user.clientId !== clientId) {
        throw new ForbiddenException('Accès refusé : vous ne pouvez accéder qu\'à vos propres données');
      }
    }

    return true;
  }
}
