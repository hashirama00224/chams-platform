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
