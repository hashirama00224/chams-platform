/**
 * En-têtes de sécurité HTTP (S0.10).
 * CSP stricte : aucun script inline/externe n'est autorisé, seul 'self'.
 */
export function securityHeaders() {
  return require('helmet')({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'"],
        styleSrc: ["'self'", "'unsafe-inline'"],
        imgSrc: ["'self'", 'data:', 'blob:'],
        fontSrc: ["'self'", 'data:'],
        connectSrc: ["'self'"],
        objectSrc: ["'none'"],
        frameAncestors: ["'self'"],
        baseUri: ["'self'"],
        formAction: ["'self'"],
      },
    },
    referrerPolicy: { policy: 'no-referrer' },
    crossOriginEmbedderPolicy: false,
    // Les photos produits publiques sont chargées en <img> par la boutique
    // (autre origine : frontend Railway ou localhost:5173).
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  });
}
