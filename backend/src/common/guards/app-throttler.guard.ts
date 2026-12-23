import { ExecutionContext, Injectable } from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';

/**
 * Limitation de débit globale (protection contre le brute-force et les rafales).
 * Désactivée uniquement en environnement de test ou via DISABLE_THROTTLE=true
 * pour ne pas fausser les suites automatisées.
 */
@Injectable()
export class AppThrottlerGuard extends ThrottlerGuard {
  protected async shouldSkip(context: ExecutionContext): Promise<boolean> {
    if (process.env.NODE_ENV === 'test' || process.env.DISABLE_THROTTLE === 'true') {
      return true;
    }
    return super.shouldSkip(context);
  }
}
