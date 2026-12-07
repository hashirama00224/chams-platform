import { Type } from 'class-transformer';
import { IsBoolean, IsInt, IsNumber, IsOptional, IsString, MaxLength } from 'class-validator';

export class CreateFournisseurDto {
  @IsOptional() @IsString() @MaxLength(160) nom?: string;
  @IsOptional() @IsString() @MaxLength(160) contact?: string;
  @IsOptional() @IsString() @MaxLength(40) tel?: string;
  @IsOptional() @IsString() @MaxLength(160) email?: string;
  @IsOptional() @IsString() @MaxLength(255) adresse?: string;
  @IsOptional() @IsString() @MaxLength(160) conditionsPaiement?: string;
  @IsOptional() @Type(() => Number) @IsInt() delaiLivraison?: number;
  @IsOptional() @Type(() => Number) @IsNumber() evaluation?: number;
  @IsOptional() @IsBoolean() actif?: boolean;
}

export class UpdateFournisseurDto extends CreateFournisseurDto {}
