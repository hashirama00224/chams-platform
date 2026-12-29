import { Transform } from 'class-transformer';
import {
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  ValidateIf,
} from 'class-validator';

export class CreateInventaireDto {
  @IsOptional()
  @IsString()
  @MaxLength(120)
  libelle?: string;

  /** Catégorie à inventorier ; absente ou vide = tous les produits actifs. */
  @IsOptional()
  @IsString()
  @MaxLength(80)
  categorie?: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  notes?: string;
}

export class UpdateInventaireDto {
  @IsOptional()
  @IsString()
  @MaxLength(120)
  libelle?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  notes?: string | null;
}

export class CompterLigneDto {
  /**
   * Quantité physique comptée. `null` (ou chaîne vide) efface la saisie :
   * la ligne redevient « non comptée » et ne sera pas ajustée à la validation.
   */
  @Transform(({ value }) => {
    if (value === null || value === '') return null;
    if (value === undefined) return undefined;
    return Number(value);
  })
  @ValidateIf((_objet, valeur) => valeur !== null)
  @IsInt({ message: 'La quantité comptée doit être un entier' })
  @Min(0, { message: 'La quantité comptée ne peut pas être négative' })
  @Max(1_000_000, { message: 'La quantité comptée est trop grande' })
  stockCompte!: number | null;
}
