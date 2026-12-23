import { Injectable, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { Prisma, PrismaClient } from '@prisma/client';
import { AsyncLocalStorage } from 'async_hooks';

export interface TenantTransactionStore {
  tenantId: string;
  tx: Prisma.TransactionClient;
}

/**
 * Contexte de la transaction PostgreSQL de la requête courante.
 * Il porte `app.tenant_id` (SET LOCAL) et le client transactionnel utilisé
 * par tous les modèles Prisma pendant la requête (S0.6).
 */
export const tenantContext = new AsyncLocalStorage<TenantTransactionStore>();

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  constructor() {
    super();

    // Proxy : tant qu'une transaction de requête existe, toutes les opérations
    // Prisma sont routées vers cette transaction (donc vers la connexion où
    // `SET LOCAL app.tenant_id` a été appliqué). Hors requête authentifiée
    // (seed, migrations), on utilise le client racine.
    const cible = this;
    return new Proxy(this, {
      get(target, propriete, receiver) {
        // `withTenant` est toujours résolu sur le service (jamais sur le client
        // transactionnel) et reçoit le proxy comme `this` (voir la méthode).
        if (propriete === 'withTenant') {
          return PrismaService.prototype.withTenant.bind(receiver);
        }
        const tx = tenantContext.getStore()?.tx;
        if (tx) {
          if (propriete === '$transaction') {
            // Prisma interdit les transactions imbriquées interactives.
            // Dans une requête, on réutilise la transaction courante.
            return (arg: unknown, _options?: unknown) =>
              typeof arg === 'function'
                ? (arg as (client: Prisma.TransactionClient) => unknown)(tx)
                : Promise.all(arg as Promise<unknown>[]);
          }
          const valeur = (tx as unknown as Record<PropertyKey, unknown>)[propriete];
          if (valeur !== undefined) {
            return typeof valeur === 'function' ? valeur.bind(tx) : valeur;
          }
        }
        const valeur = Reflect.get(target, propriete, target);
        return typeof valeur === 'function' ? valeur.bind(target) : valeur;
      },
    });
  }

  async onModuleInit() {
    await this.$connect();
  }

  async onModuleDestroy() {
    await this.$disconnect();
  }

  /**
   * Exécute `fn` dans une transaction PostgreSQL avec `app.tenant_id` défini
   * via `SET LOCAL` (donc limité à la transaction, sans fuite via le pool).
   * Toutes les requêtes Prisma exécutées pendant `fn` passent par cette
   * transaction (voir le Proxy du constructeur).
   */
  async withTenant<T>(
    tenantId: string,
    fn: (tx: Prisma.TransactionClient) => Promise<T>,
    options: { timeout?: number; maxWait?: number } = {},
  ): Promise<T> {
    if (!tenantId) throw new Error('withTenant: tenantId requis');

    // Réentrance : le TenantInterceptor a déjà ouvert la transaction de la
    // requête et posé app.tenant_id. On réutilise alors cette transaction au
    // lieu d'en démarrer une nouvelle (Prisma interdit les transactions
    // imbriquées interactives).
    const existant = tenantContext.getStore();
    if (existant) {
      if (existant.tenantId !== tenantId) {
        throw new Error('withTenant: un contexte tenant différent est déjà actif');
      }
      return fn(existant.tx);
    }

    return this.$transaction(
      async (tx) => {
        await tx.$executeRawUnsafe(`SELECT set_config('app.tenant_id', $1, true)`, tenantId);
        return tenantContext.run({ tenantId, tx }, () => fn(tx));
      },
      { timeout: options.timeout ?? 30_000, maxWait: options.maxWait ?? 10_000 },
    );
  }
}
