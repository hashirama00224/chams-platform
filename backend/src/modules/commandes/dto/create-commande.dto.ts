import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';

export class LigneCommandeDto {
  @IsString()
  @IsNotEmpty()
  produitId: string;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  qte: number;
}

export class CreateCommandeDto {
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => LigneCommandeDto)
  lignes: LigneCommandeDto[];

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  notes?: string;

  /** Mode de réception : retrait en boutique (défaut) ou livraison à domicile. */
  @IsOptional()
  @IsIn(['RETRAIT', 'LIVRAISON'], { message: 'Mode de livraison invalide' })
  modeLivraison?: 'RETRAIT' | 'LIVRAISON';

  @IsOptional()
  @IsString()
  @MaxLength(255)
  adresseLivraison?: string;

  @IsOptional()
  @IsString()
  @MaxLength(30)
  telephoneLivraison?: string;
}

export class UpdateStatutCommandeDto {
  @IsString()
  @IsNotEmpty()
  @IsIn(
    [
      'BROUILLON',
      'EN_ATTENTE_VALIDATION',
      'VALIDEE',
      'EN_PREPARATION',
      'PARTIELLEMENT_DISPONIBLE',
      'PRETE',
      'EXPEDIEE',
      'LIVREE',
      'ANNULEE',
    ],
    {
      message:
        'Statut de commande invalide (valeurs acceptées : BROUILLON, EN_ATTENTE_VALIDATION, VALIDEE, EN_PREPARATION, PARTIELLEMENT_DISPONIBLE, PRETE, EXPEDIEE, LIVREE, ANNULEE)',
    },
  )
  statut: string;
}

export class UpdatePaiementCommandeDto {
  @Type(() => Number) @IsInt() @Min(0) montantPaye: number;

  @IsOptional()
  @IsIn(['PAYE_COMPTANT', 'NON_PAYE', 'PARTIELLEMENT_PAYE'], {
    message: 'Statut de paiement invalide (PAYE_COMPTANT, NON_PAYE ou PARTIELLEMENT_PAYE)',
  })
  paiementStatut?: 'PAYE_COMPTANT' | 'NON_PAYE' | 'PARTIELLEMENT_PAYE';
}
