import { Injectable } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(private prisma: PrismaService) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: process.env.JWT_SECRET!,
    });
  }

  async validate(payload: { sub: string; email: string; role: string; tenantId: string }) {
    if (!payload?.tenantId) return null;

    // `users` est protégée par RLS : on ouvre la transaction tenant avant
    // de charger l'utilisateur (S0.6).
    return this.prisma.withTenant(payload.tenantId, async () => {
      const user = await this.prisma.user.findUnique({
        where: { id: payload.sub },
      });

      if (!user || !user.actif || user.tenantId !== payload.tenantId) {
        return null;
      }

      return {
        id: user.id,
        email: user.email,
        role: user.role,
        tenantId: user.tenantId,
        clientId: user.clientId,
      };
    });
  }
}
