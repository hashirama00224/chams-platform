import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Min,
  ValidateNested,
} from 'class-validator';

export class LigneAchatDto {
  @IsString() @IsNotEmpty() produitId: string;
  @IsOptional() @IsString() produitNom?: string;
  @Type(() => Number) @IsInt() @Min(1) qte: number;
  @Type(() => Number) @Min(0) prixUnit: number;
}

export class CreateAchatDto {
  @IsOptional() @IsString() fournisseurId?: string;
  @IsOptional() @IsString() date?: string;
  @IsOptional() @Type(() => Number) total?: number;
  @IsOptional() @IsString() modePaiement?: string;
  @IsOptional() @IsString() notes?: string;
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => LigneAchatDto)
  lignes: LigneAchatDto[];
}
