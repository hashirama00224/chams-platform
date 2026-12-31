import { PrismaService } from '../../prisma/prisma.service';

export type ChampPrefixe = 'prefixeCommande' | 'prefixeProforma' | 'prefixeLivraison';

/**
 * Retourne le préfixe de numérotation configuré pour le tenant,
 * ou la valeur par défaut si les paramètres n'existent pas.
 */
export async function getPrefixe(
  prisma: PrismaService,
  tenantId: string,
  champ: ChampPrefixe,
  defaut: string,
): Promise<string> {
  const parametres = await prisma.parametresEntreprise.findUnique({
    where: { tenantId },
    select: { [champ]: true } as any,
  });

  const valeur = (parametres as any)?.[champ];
  const prefixe = String(valeur || defaut).trim().toUpperCase();
  return prefixe || defaut;
}

export type ModeleNumerote = 'commande' | 'livraison';

/**
 * Génère le prochain numéro séquentiel (PREFIXE-001, PREFIXE-002, …) pour un tenant.
 * - se base sur le plus grand suffixe existant (et non le nombre de lignes) afin de ne
 *   jamais réutiliser un numéro après suppression ;
 * - pose un verrou consultatif PostgreSQL par (tenant, modèle, préfixe) jusqu'à la fin de
 *   la transaction courante pour éviter deux numéros identiques en cas de créations simultanées.
 */
export async function prochainNumero(
  client: any,
  modele: ModeleNumerote,
  tenantId: string,
  prefixe: string,
): Promise<string> {
  const cle = `${tenantId}:${modele}:${prefixe}`;
  await client.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${cle}, 0::bigint))`;

  const lignes: Array<{ num: string }> = await client[modele].findMany({
    where: { tenantId, num: { startsWith: `${prefixe}-` } },
    select: { num: true },
  });

  let max = 0;
  for (const ligne of lignes) {
    const correspondance = /-(\d+)$/.exec(String(ligne.num || ''));
    if (correspondance) {
      const valeur = parseInt(correspondance[1], 10);
      if (Number.isFinite(valeur) && valeur > max) max = valeur;
    }
  }

  return `${prefixe}-${String(max + 1).padStart(3, '0')}`;
}
