import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsIn,
  IsNumber,
  IsOptional,
  IsString,
  Min,
} from 'class-validator';

export class CreateLivraisonDto {
  @IsOptional() @IsString() date?: string;
  @IsOptional() @IsString() livreurId?: string | null;
  @IsOptional() @IsArray() @ArrayMaxSize(100) @IsString({ each: true }) cmdIds?: string[];
  /** Conservé pour compatibilité : le total est toujours recalculé côté serveur à partir des commandes. */
  @IsOptional() @Type(() => Number) @IsNumber() total?: number;
  @IsOptional() @Type(() => Number) @IsNumber() @Min(0) commission?: number;
  @IsOptional() @Type(() => Number) @IsNumber() @Min(0) carburant?: number;
  @IsOptional()
  @IsString()
  @IsIn(['PLANIFIEE', 'EN_COURS'], {
    message: 'Statut de tournée invalide (PLANIFIEE ou EN_COURS attendu à la création)',
  })
  statut?: string;
}
