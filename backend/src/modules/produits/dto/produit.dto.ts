import { Type } from 'class-transformer';
import { IsBoolean, IsInt, IsNumber, IsOptional, IsString, MaxLength } from 'class-validator';

export class CreateProduitDto {
  @IsOptional() @IsString() @MaxLength(160) nom?: string;
  @IsOptional() @IsString() @MaxLength(80) categorie?: string;
  @IsOptional() @IsString() @MaxLength(80) ref?: string;
  @IsOptional() @IsString() @MaxLength(80) codeBarres?: string;
  @IsOptional() @Type(() => Number) @IsNumber() prixAchatHT?: number;
  @IsOptional() @IsBoolean() tvaAchat?: boolean;
  @IsOptional() @IsBoolean() airsi?: boolean;
  @IsOptional() @Type(() => Number) @IsNumber() prixAchat?: number;
  @IsOptional() @Type(() => Number) @IsNumber() prixAchatFacture?: number;
  @IsOptional() @Type(() => Number) @IsNumber() prixVenteHT?: number;
  @IsOptional() @IsBoolean() tvaVente?: boolean;
  @IsOptional() @Type(() => Number) @IsNumber() prixVente?: number;
  @IsOptional() @Type(() => Number) @IsNumber() prixGros?: number;
  @IsOptional() @Type(() => Number) @IsNumber() marge?: number;
  @IsOptional() @Type(() => Number) @IsInt() stock?: number;
  @IsOptional() @Type(() => Number) @IsInt() stockReserve?: number;
  @IsOptional() @Type(() => Number) @IsInt() seuilAlerte?: number;
  @IsOptional() @Type(() => Number) @IsInt() stockMin?: number;
  @IsOptional() @Type(() => Number) @IsInt() stockMax?: number;
  @IsOptional() @IsString() @MaxLength(160) fournisseur?: string;
  @IsOptional() @IsString() @MaxLength(40) unite?: string;
  @IsOptional() @IsString() datePeremption?: string;
  @IsOptional() @IsString() @MaxLength(80) numeroLot?: string;
  /** Photo : data URL (JPEG/PNG/WebP compressée) ou URL https ; null pour retirer. */
  @IsOptional() @IsString() @MaxLength(900000) imageUrl?: string | null;
  @IsOptional() @IsBoolean() actif?: boolean;
}

export class UpdateProduitDto extends CreateProduitDto {}

export class UpdateStockDto {
  @Type(() => Number) @IsInt() quantite: number;
  @IsString() type: string;
  @IsOptional() @IsString() @MaxLength(255) motif?: string;
}
