import { Type } from 'class-transformer';
import {
  IsArray,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Min,
  ValidateNested,
} from 'class-validator';

export class LigneApproDto {
  @IsString() @IsNotEmpty() produitId: string;
  @Type(() => Number) @IsInt() @Min(1) qte: number;
  @Type(() => Number) @IsNumber() @Min(0) prixUnit: number;
}

export class CommandeApproDto {
  @IsOptional() @IsString() fournisseurId?: string;
  @IsOptional() @IsString() notes?: string;
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => LigneApproDto)
  lignes: LigneApproDto[];
}

export class GenererApproDto {
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CommandeApproDto)
  commandes?: CommandeApproDto[];

  // Forme mono-commande acceptée par le service
  @IsOptional() @IsString() fournisseurId?: string;
  @IsOptional() @IsString() notes?: string;
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => LigneApproDto)
  lignes?: LigneApproDto[];
}
