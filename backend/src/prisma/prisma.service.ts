import { Injectable, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import { AsyncLocalStorage } from 'async_hooks';

// AsyncLocalStorage pour le contexte tenant (RLS)
export const tenantContext = new AsyncLocalStorage<string>();

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  async onModuleInit() {
    await this.$connect();
  }

  async onModuleDestroy() {
    await this.$disconnect();
  }

  // Méthode pour définir le contexte tenant (utilisée par les guards/interceptors)
  async setTenantContext(tenantId: string) {
    await this.$executeRawUnsafe(`SET app.tenant_id = '${tenantId}'`);
  }
}
