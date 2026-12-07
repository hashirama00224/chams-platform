import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  ValidateNested,
} from 'class-validator';

export class LigneProformaDto {
  @IsString() @IsNotEmpty() produitId: string;
  @IsOptional() @IsString() produitNom?: string;
  @Type(() => Number) @IsInt() qte: number;
  @Type(() => Number) @IsNumber() prixUnit: number;
  @IsOptional() @IsString() typePrix?: string;
}

export class CreateProformaDto {
  @IsOptional() @IsString() clientId?: string;
  @IsOptional() @IsString() ref?: string;
  @IsOptional() @IsString() date?: string;
  @IsOptional() @Type(() => Number) @IsInt() validite?: number;
  @IsOptional() @Type(() => Number) @IsNumber() remise?: number;
  @IsOptional() @IsString() notes?: string;
  @IsOptional() @IsString() statut?: string;
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => LigneProformaDto)
  lignes: LigneProformaDto[];
}

export class UpdateProformaDto {
  @IsOptional() @IsString() clientId?: string;
  @IsOptional() @IsString() date?: string;
  @IsOptional() @Type(() => Number) @IsInt() validite?: number;
  @IsOptional() @Type(() => Number) @IsNumber() remise?: number;
  @IsOptional() @IsString() notes?: string;
  @IsOptional() @IsString() statut?: string;
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => LigneProformaDto)
  lignes?: LigneProformaDto[];
}

export class StatutProformaDto {
  @IsOptional() @IsString() statut?: string;
}
