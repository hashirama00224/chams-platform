import { Injectable, NotFoundException, BadRequestException, ForbiddenException, Logger } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { convertDecimalToNumber, convertDecimalArray } from '../../common/utils/decimal.util';
import { getPrefixe, prochainNumero } from '../../common/utils/numerotation.util';
import { presenterProduit } from '../../common/utils/produit-image.util';
import {
  STATUTS_COMMANDE,
  estStatutCommandeValide,
  libelleStatutCommande,
  messageTransitionRefusee,
  transitionCommandeAutorisee,
  type StatutCommande,
} from '../../common/utils/statuts-commande.util';

/** Durée par défaut (heures) d'une réservation de stock avant annulation automatique. */
export function dureeReservationHeures(): number {
  const brut = Number(process.env.RESERVATION_HEURES);
  if (!Number.isFinite(brut) || brut <= 0) return 48;
  return Math.min(168, Math.max(1, Math.floor(brut)));
}

export interface OptionsTransitionCommande {
  /** Précise le libellé journalisé lors d'une livraison (ex. « Commande livrée (tournée LIV-004) »). */
  detailsLivraison?: string;
  /** Précise le libellé journalisé lors d'une mise en expédition (ex. tournée). */
  detailsExpedition?: string;
}

@Injectable()
export class CommandesService {
  private readonly logger = new Logger(CommandesService.name);

  constructor(private prisma: PrismaService) {}

  async findAll(
    tenantId: string,
    page = 1,
    limit = 50,
    statut?: string,
    clientId?: string,
    search?: string,
    sortBy?: string,
    sortDir?: string,
    paiementStatut?: string,
  ) {
    await this.expirerReservations(tenantId);
    const pageSure = Number.isFinite(page) && page > 0 ? Math.floor(page) : 1;
    const limiteSure = Number.isFinite(limit) && limit > 0 ? Math.floor(limit) : 50;
    const skip = (pageSure - 1) * limiteSure;
    const where: any = { tenantId };
    if (statut) where.statut = statut;
    if (clientId) where.clientId = clientId;
    if (paiementStatut) {
      if (!['NON_PAYE', 'PARTIELLEMENT_PAYE', 'PAYE_COMPTANT'].includes(paiementStatut)) {
        throw new BadRequestException('Statut de paiement invalide');
      }
      where.paiementStatut = paiementStatut;
    }
    const terme = String(search || '').trim();
    if (terme) {
      where.OR = [
        { num: { contains: terme, mode: 'insensitive' } },
        { clientNom: { contains: terme, mode: 'insensitive' } },
      ];
    }

    const tris: Record<string, string> = {
      num: 'num',
      date: 'date',
      clientNom: 'clientNom',
      total: 'total',
      paiementStatut: 'paiementStatut',
      statut: 'statut',
      createdAt: 'createdAt',
    };
    const champTri = tris[String(sortBy || '')];
    const direction = String(sortDir || '').toLowerCase() === 'desc' ? 'desc' : 'asc';
    const orderBy: any = champTri
      ? [{ [champTri]: direction }, { id: 'asc' }]
      : [{ createdAt: 'desc' }, { id: 'asc' }];

    const [data, total] = await Promise.all([
      this.prisma.commande.findMany({
        where,
        skip,
        take: limiteSure,
        orderBy,
        include: { lignes: true },
      }),
      this.prisma.commande.count({ where }),
    ]);

    return { data: convertDecimalArray(data), meta: { page: pageSure, limit: limiteSure, total } };
  }

  async findOne(tenantId: string, id: string) {
    await this.expirerReservations(tenantId);
    const commande = await this.prisma.commande.findFirst({
      where: { id, tenantId },
      include: { lignes: { include: { produit: true } }, paiements: true, historique: true },
    });
    if (!commande) throw new NotFoundException('Commande non trouvée');
    const lignes = commande.lignes.map((ligne) => ({
      ...ligne,
      produit: ligne.produit ? presenterProduit(ligne.produit) : ligne.produit,
    }));
    return convertDecimalToNumber({ ...commande, lignes });
  }

  /**
   * Annule automatiquement les commandes restées en attente de validation au-delà
   * de la durée de réservation, et libère le stock réservé correspondant.
   */
  async expirerReservations(tenantId: string): Promise<number> {
    const maintenant = new Date();
    const expirees = await this.prisma.commande.findMany({
      where: {
        tenantId,
        statut: 'EN_ATTENTE_VALIDATION',
        // Une commande déjà partiellement ou totalement payée n'expire jamais automatiquement :
        // seule une commande sans aucun encaissement peut être annulée par expiration.
        montantPaye: 0,
        reservationExpireAt: { lt: maintenant },
      },
      include: { lignes: true },
      take: 50,
    });
    let compteur = 0;
    for (const commande of expirees) {
      try {
        await this.prisma.$transaction(async (tx) => {
          // Réclamation atomique : une seule requête concurrente annule la commande.
          const reclamation = await tx.commande.updateMany({
            where: { id: commande.id, tenantId, statut: 'EN_ATTENTE_VALIDATION' },
            data: { statut: 'ANNULEE', reservationExpireAt: null, version: { increment: 1 } },
          });
          if (reclamation.count === 0) return;

          for (const ligne of commande.lignes) {
            const produit = await tx.produit.findUnique({ where: { id: ligne.produitId } });
            if (produit) {
              const liberation = Math.min(ligne.qte, Number(produit.stockReserve));
              if (liberation > 0) {
                await tx.produit.update({
                  where: { id: ligne.produitId },
                  data: { stockReserve: { decrement: liberation } },
                });
              }
            }
            await tx.mouvementStock.create({
              data: {
                tenantId,
                produitId: ligne.produitId,
                type: 'LIBERATION',
                quantite: ligne.qte,
                reference: commande.num,
                motif: 'Expiration de la réservation de stock',
              },
            });
          }

          if (Number(commande.total) > 0) {
            await tx.client.update({
              where: { id: commande.clientId },
              data: { caTotal: { decrement: commande.total } },
            });
          }

          await tx.historiqueCommande.create({
            data: {
              commandeId: commande.id,
              action: 'EXPIRATION',
              details: `Réservation expirée : commande annulée automatiquement après ${dureeReservationHeures()} h sans validation`,
            },
          });
        });
        compteur++;
      } catch (err) {
        this.logger.error(
          `Échec de l'expiration de la commande ${commande.num} : ${err instanceof Error ? err.message : err}`,
        );
      }
    }
    return compteur;
  }

  /**
   * Crée une commande client. Le client est déterminé par le JWT (jamais par le corps) ;
   * prix, remise, total et statut sont calculés côté serveur.
   */
  async create(
    tenantId: string,
    dto: {
      lignes: { produitId: string; qte: number }[];
      notes?: string;
      modeLivraison?: 'RETRAIT' | 'LIVRAISON';
      adresseLivraison?: string;
      telephoneLivraison?: string;
    },
    clientId: string,
    utilisateurId?: string,
  ) {
    if (!clientId) {
      throw new BadRequestException('Aucun client associé au compte');
    }

    const client = await this.prisma.client.findFirst({ where: { id: clientId, tenantId } });
    if (!client) throw new NotFoundException('Client non trouvé');

    const modeLivraison = dto.modeLivraison === 'LIVRAISON' ? 'LIVRAISON' : 'RETRAIT';
    const adresseLivraison = modeLivraison === 'LIVRAISON'
      ? String(dto.adresseLivraison || '').trim()
      : '';
    if (modeLivraison === 'LIVRAISON' && adresseLivraison.length < 5) {
      throw new BadRequestException(
        "Adresse de livraison requise pour une livraison à domicile (ex. quartier, rue, point de repère).",
      );
    }
    const telephoneLivraison = String(dto.telephoneLivraison || '').trim() || null;
    const reservationExpireAt = new Date(Date.now() + dureeReservationHeures() * 60 * 60 * 1000);

    const estGrossiste = client.type === 'GROSSISTE';
    const lignesCalculees: {
      produitId: string;
      produitNom: string;
      qte: number;
      prixUnit: number;
      prixAchat: number;
      typePrix: string;
    }[] = [];

    // Vérifier le stock et calculer les prix côté serveur
    for (const ligne of dto.lignes) {
      const produit = await this.prisma.produit.findFirst({
        where: { id: ligne.produitId, tenantId },
      });
      if (!produit) throw new NotFoundException(`Produit ${ligne.produitId} non trouvé`);

      const stockDispo = produit.stock - produit.stockReserve;
      if (stockDispo < ligne.qte) {
        throw new BadRequestException(
          `Stock insuffisant pour ${produit.nom} (disponible: ${stockDispo}, demandé: ${ligne.qte})`,
        );
      }

      const prixUnit = estGrossiste && produit.prixGros ? Number(produit.prixGros) : Number(produit.prixVente);
      lignesCalculees.push({
        produitId: produit.id,
        produitNom: produit.nom,
        qte: ligne.qte,
        prixUnit,
        prixAchat: Number(produit.prixAchat),
        typePrix: estGrossiste && produit.prixGros ? 'GROS' : 'DETAIL',
      });
    }

    const subtotal = lignesCalculees.reduce((s, l) => s + l.qte * l.prixUnit, 0);
    const remise = Math.min(Number(client.remise || 0), subtotal);
    const total = Math.max(0, subtotal - remise);

    // Créer la commande et réserver le stock dans une transaction
    const prefixe = await getPrefixe(this.prisma, tenantId, 'prefixeCommande', 'CMD');

    return this.prisma.$transaction(async (tx) => {
      const num = await prochainNumero(tx, 'commande', tenantId, prefixe);
      const commande = await tx.commande.create({
        data: {
          tenantId,
          num,
          clientId: client.id,
          clientNom: client.nom,
          date: new Date(),
          subtotal,
          remise,
          total,
          statut: 'EN_ATTENTE_VALIDATION',
          paiementStatut: total > 0 ? 'NON_PAYE' : 'PAYE_COMPTANT',
          montantPaye: 0,
          notes: dto.notes,
          modeLivraison,
          adresseLivraison: modeLivraison === 'LIVRAISON' ? adresseLivraison : null,
          telephoneLivraison: modeLivraison === 'LIVRAISON' ? telephoneLivraison : null,
          reservationExpireAt,
          lignes: { create: lignesCalculees },
        },
        include: { lignes: true },
      });

      // Réserver le stock
      for (const ligne of lignesCalculees) {
        await tx.produit.update({
          where: { id: ligne.produitId },
          data: { stockReserve: { increment: ligne.qte } },
        });

        await tx.mouvementStock.create({
          data: {
            tenantId,
            produitId: ligne.produitId,
            type: 'RESERVATION',
            quantite: ligne.qte,
            reference: commande.num,
            utilisateurId,
          },
        });
      }

      // Mettre à jour le client
      await tx.client.update({
        where: { id: client.id },
        data: {
          lastPurchase: new Date(),
          caTotal: { increment: total },
        },
      });

      // Historique
      await tx.historiqueCommande.create({
        data: {
          commandeId: commande.id,
          action: 'CREATION',
          details: `Commande créée avec ${lignesCalculees.length} produit(s)`,
          utilisateurId,
        },
      });

      return convertDecimalToNumber(commande);
    });
  }

  /**
   * Change le statut d'une commande en respectant le cycle de vie (statuts-commande.util.ts).
   * La ligne commande est verrouillée (SELECT … FOR UPDATE) pendant toute la transition :
   * deux requêtes concurrentes (double livraison, livraison + annulation) sont sérialisées et
   * les mouvements de stock ne peuvent jamais être appliqués deux fois.
   */
  async updateStatut(
    tenantId: string,
    id: string,
    statut: string,
    utilisateurId?: string,
    options: OptionsTransitionCommande = {},
  ) {
    await this.expirerReservations(tenantId);

    const cible = String(statut || '').trim().toUpperCase();
    if (!estStatutCommandeValide(cible)) {
      throw new BadRequestException(
        `Statut de commande invalide (valeurs acceptées : ${STATUTS_COMMANDE.join(', ')})`,
      );
    }

    await this.prisma.$transaction(async (tx) => {
      const verrou = await tx.$queryRaw<Array<{ id: string }>>`
        SELECT id FROM commandes WHERE id::text = ${id} AND "tenantId"::text = ${tenantId} FOR UPDATE
      `;
      if (verrou.length === 0) throw new NotFoundException('Commande non trouvée');

      const commande = await tx.commande.findFirst({
        where: { id, tenantId },
        include: { lignes: true },
      });
      if (!commande) throw new NotFoundException('Commande non trouvée');

      const ancienStatut = commande.statut as StatutCommande;
      // Même statut : opération idempotente, ni mouvement de stock ni écriture.
      if (ancienStatut === cible) return;

      if (!transitionCommandeAutorisee(ancienStatut, cible)) {
        throw new BadRequestException(messageTransitionRefusee(ancienStatut, cible));
      }

      const expiration =
        cible === 'EN_ATTENTE_VALIDATION'
          ? new Date(Date.now() + dureeReservationHeures() * 60 * 60 * 1000)
          : null;
      const libelleTransition = `Statut changé de ${libelleStatutCommande(ancienStatut)} à ${libelleStatutCommande(cible)}`;

      const changerStatut = () =>
        tx.commande.update({
          where: { id },
          data: { statut: cible as any, reservationExpireAt: expiration, version: { increment: 1 } },
        });
      const journaliser = (action: string, details: string) =>
        tx.historiqueCommande.create({
          data: { commandeId: id, action, details, utilisateurId },
        });

      if (cible === 'ANNULEE') {
        // Annulation : libérer la réservation de stock (jamais une commande livrée : transition refusée)
        // et retirer le montant du cumul d'achats du client.
        for (const ligne of commande.lignes) {
          const produit = await tx.produit.findUnique({ where: { id: ligne.produitId } });
          if (produit) {
            const liberation = Math.min(ligne.qte, Math.max(0, Number(produit.stockReserve || 0)));
            if (liberation > 0) {
              await tx.produit.update({
                where: { id: ligne.produitId },
                data: { stockReserve: { decrement: liberation } },
              });
            }
          }
          await tx.mouvementStock.create({
            data: {
              tenantId,
              produitId: ligne.produitId,
              type: 'LIBERATION',
              quantite: ligne.qte,
              reference: commande.num,
              utilisateurId,
            },
          });
        }

        await changerStatut();

        if (Number(commande.total) > 0) {
          await tx.client.update({
            where: { id: commande.clientId },
            data: { caTotal: { decrement: commande.total } },
          });
        }

        await journaliser('ANNULATION', libelleTransition);
      } else if (cible === 'LIVREE') {
        // Livraison : décrémenter le stock physique et libérer la réserve (une seule fois).
        for (const ligne of commande.lignes) {
          await tx.produit.update({
            where: { id: ligne.produitId },
            data: {
              stock: { decrement: ligne.qte },
              stockReserve: { decrement: ligne.qte },
            },
          });
          await tx.mouvementStock.create({
            data: {
              tenantId,
              produitId: ligne.produitId,
              type: 'SORTIE',
              quantite: ligne.qte,
              reference: commande.num,
              utilisateurId,
            },
          });
        }

        await changerStatut();
        await journaliser('LIVRAISON', options.detailsLivraison || 'Commande livrée');
      } else if (ancienStatut === 'ANNULEE') {
        // Réactivation d'une commande annulée : re-réserver le stock et réintégrer le montant au cumul client.
        for (const ligne of commande.lignes) {
          const produit = await tx.produit.findUnique({ where: { id: ligne.produitId } });
          if (!produit) throw new NotFoundException('Produit introuvable');
          const disponible = Number(produit.stock) - Number(produit.stockReserve);
          if (disponible < ligne.qte) {
            throw new BadRequestException(
              `Stock insuffisant pour ${produit.nom} (disponible : ${disponible}, demandé : ${ligne.qte})`,
            );
          }
          await tx.produit.update({
            where: { id: ligne.produitId },
            data: { stockReserve: { increment: ligne.qte } },
          });
          await tx.mouvementStock.create({
            data: {
              tenantId,
              produitId: ligne.produitId,
              type: 'RESERVATION',
              quantite: ligne.qte,
              reference: commande.num,
              utilisateurId,
            },
          });
        }

        await changerStatut();

        if (Number(commande.total) > 0) {
          await tx.client.update({
            where: { id: commande.clientId },
            data: { caTotal: { increment: commande.total } },
          });
        }

        await journaliser('CHANGEMENT_STATUT', libelleTransition);
      } else {
        await changerStatut();
        const details =
          cible === 'EXPEDIEE' && options.detailsExpedition
            ? options.detailsExpedition
            : libelleTransition;
        await journaliser('CHANGEMENT_STATUT', details);
      }
    });

    return this.findOne(tenantId, id);
  }

  /**
   * Annulation par le client de sa propre commande, uniquement tant qu'elle est
   * en attente de validation. Libère la réservation de stock et le cumul d'achats.
   */
  async annulerParClient(tenantId: string, id: string, utilisateurId?: string, clientId?: string) {
    if (!clientId) {
      throw new ForbiddenException('Aucun client associé à ce compte');
    }
    await this.expirerReservations(tenantId);

    const commande = await this.prisma.commande.findFirst({
      where: { id, tenantId },
      include: { lignes: true },
    });
    if (!commande) throw new NotFoundException('Commande non trouvée');
    if (commande.clientId !== clientId) {
      throw new ForbiddenException('Accès refusé : cette commande ne vous appartient pas');
    }
    if (commande.statut !== 'EN_ATTENTE_VALIDATION') {
      throw new BadRequestException(
        'Cette commande ne peut plus être annulée : elle est déjà en cours de traitement. Contactez votre distributeur.',
      );
    }

    await this.prisma.$transaction(async (tx) => {
      const reclamation = await tx.commande.updateMany({
        where: { id, tenantId, statut: 'EN_ATTENTE_VALIDATION' },
        data: { statut: 'ANNULEE', reservationExpireAt: null, version: { increment: 1 } },
      });
      if (reclamation.count === 0) {
        throw new BadRequestException(
          'Cette commande ne peut plus être annulée : elle est déjà en cours de traitement.',
        );
      }

      for (const ligne of commande.lignes) {
        const produit = await tx.produit.findUnique({ where: { id: ligne.produitId } });
        if (produit) {
          const liberation = Math.min(ligne.qte, Number(produit.stockReserve));
          if (liberation > 0) {
            await tx.produit.update({
              where: { id: ligne.produitId },
              data: { stockReserve: { decrement: liberation } },
            });
          }
        }
        await tx.mouvementStock.create({
          data: {
            tenantId,
            produitId: ligne.produitId,
            type: 'LIBERATION',
            quantite: ligne.qte,
            reference: commande.num,
            motif: 'Annulation par le client',
            utilisateurId,
          },
        });
      }

      if (Number(commande.total) > 0) {
        await tx.client.update({
          where: { id: commande.clientId },
          data: { caTotal: { decrement: commande.total } },
        });
      }

      await tx.historiqueCommande.create({
        data: {
          commandeId: id,
          action: 'ANNULATION_CLIENT',
          details: 'Commande annulée par le client',
          utilisateurId,
        },
      });
    });

    return this.findOne(tenantId, id);
  }

  async updatePaiement(
    tenantId: string,
    id: string,
    montantPaye: number,
    paiementStatut?: string,
    utilisateurId?: string,
  ) {
    const commande = await this.prisma.commande.findFirst({ where: { id, tenantId } });
    if (!commande) throw new NotFoundException('Commande non trouvée');
    if (commande.statut === 'ANNULEE') {
      throw new BadRequestException('Impossible de modifier le paiement d’une commande annulée');
    }

    const total = Number(commande.total);
    const montant = Number(montantPaye);
    if (!Number.isInteger(montant) || montant < 0) {
      throw new BadRequestException('Le montant payé doit être un entier positif ou nul');
    }
    if (montant > total) {
      throw new BadRequestException(`Le montant payé dépasse le total de la commande (${total} FCFA)`);
    }

    // Le statut de paiement est toujours dérivé du montant payé pour rester cohérent.
    const statutAttendu =
      montant >= total ? 'PAYE_COMPTANT' : montant <= 0 ? 'NON_PAYE' : 'PARTIELLEMENT_PAYE';
    if (paiementStatut && paiementStatut !== statutAttendu) {
      throw new BadRequestException(
        `Statut de paiement incohérent avec le montant payé (attendu : ${statutAttendu})`,
      );
    }

    const ancienMontant = Number(commande.montantPaye || 0);
    const montantChange = montant !== ancienMontant;

    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.commande.update({
        where: { id },
        data: {
          montantPaye: montant,
          paiementStatut: statutAttendu as any,
          version: { increment: 1 },
        },
      });
      if (montantChange) {
        await tx.historiqueCommande.create({
          data: {
            commandeId: id,
            action: 'PAIEMENT',
            details: `Montant payé ajusté : ${ancienMontant} FCFA → ${montant} FCFA (${statutAttendu})`,
            utilisateurId,
          },
        });
      }
      return convertDecimalToNumber(updated);
    });
  }

  async remove(tenantId: string, id: string, utilisateurId?: string) {
    const commande = await this.prisma.commande.findFirst({
      where: { id, tenantId },
      include: { lignes: true },
    });
    if (!commande) throw new NotFoundException('Commande non trouvée');

    // Intégrité du journal des encaissements : une commande avec des paiements ne se supprime pas.
    // Il faut d'abord annuler ses paiements (DELETE /paiements/:id), ce qui recalcule son solde.
    const nbPaiements = await this.prisma.paiement.count({ where: { commandeId: id, tenantId } });
    if (nbPaiements > 0) {
      throw new BadRequestException(
        'Impossible de supprimer une commande qui possède des paiements. Annulez d’abord ses paiements.',
      );
    }

    return this.prisma.$transaction(async (tx) => {
      // Libérer le stock réservé si la commande n'est ni annulée ni livrée
      if (commande.statut !== 'ANNULEE' && commande.statut !== 'LIVREE') {
        for (const ligne of commande.lignes) {
          await tx.produit.update({
            where: { id: ligne.produitId },
            data: { stockReserve: { decrement: ligne.qte } },
          });
          await tx.mouvementStock.create({
            data: {
              tenantId,
              produitId: ligne.produitId,
              type: 'LIBERATION',
              quantite: ligne.qte,
              reference: commande.num,
              utilisateurId,
            },
          });
        }
      }
      // Un bon d'achat déjà annulé a déjà été décompté du cumul client
      if (commande.statut !== 'ANNULEE' && Number(commande.total) > 0) {
        await tx.client.update({
          where: { id: commande.clientId },
          data: { caTotal: { decrement: commande.total } },
        });
      }
      return tx.commande.delete({ where: { id } });
    });
  }
}
