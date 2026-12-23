import { Injectable, Logger, NestMiddleware } from '@nestjs/common';
import { NextFunction, Request, Response } from 'express';

/**
 * Journal léger des requêtes HTTP : mutations et erreurs uniquement
 * (les lectures normales restent silencieuses pour ne pas noyer les logs).
 * Aucun corps ni jeton n'est journalisé.
 */
@Injectable()
export class RequestLoggerMiddleware implements NestMiddleware {
  private readonly logger = new Logger('HTTP');

  use(req: Request, res: Response, next: NextFunction) {
    const chemin = (req.originalUrl || req.url || '').split('?')[0];
    if (chemin.startsWith('/api/v1/health')) return next();

    const debut = Date.now();
    res.on('finish', () => {
      const duree = Date.now() - debut;
      if (req.method === 'GET' && res.statusCode < 400) return;
      const ligne = `${req.method} ${chemin} → ${res.statusCode} (${duree} ms)`;
      if (res.statusCode >= 500) this.logger.error(ligne);
      else if (res.statusCode >= 400) this.logger.warn(ligne);
      else this.logger.log(ligne);
    });
    next();
  }
}
