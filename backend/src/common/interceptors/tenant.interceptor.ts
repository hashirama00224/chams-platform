import { Injectable, NestInterceptor, ExecutionContext, CallHandler } from '@nestjs/common';
import { Observable } from 'rxjs';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class TenantInterceptor implements NestInterceptor {
  constructor(private prisma: PrismaService) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    const request = context.switchToHttp().getRequest();
    const user = request.user;

    if (user?.tenantId) {
      // Set tenant context for RLS (best effort, session-level)
      this.prisma.setTenantContext(user.tenantId).catch(() => {
        // Ignore errors (RLS context is defense-in-depth)
      });
    }

    return next.handle();
  }
}

