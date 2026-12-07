import { Type } from 'class-transformer';
import { IsBoolean, IsInt, IsNumber, IsOptional, IsString, MaxLength } from 'class-validator';

export class CreateClientDto {
  @IsOptional() @IsString() @MaxLength(160) nom?: string;
  @IsOptional() @IsString() @MaxLength(60) type?: string;
  @IsOptional() @IsString() @MaxLength(120) quartier?: string;
  @IsOptional() @IsString() @MaxLength(120) commune?: string;
  @IsOptional() @IsString() @MaxLength(40) tel?: string;
  @IsOptional() @IsString() @MaxLength(160) responsable?: string;
  @IsOptional() @IsString() @MaxLength(255) adresse?: string;
  @IsOptional() @IsString() @MaxLength(1000) notes?: string;
  @IsOptional() @Type(() => Number) @IsNumber() remise?: number;
  @IsOptional() @Type(() => Number) @IsInt() delaiPaiement?: number;
  @IsOptional() @Type(() => Number) @IsNumber() plafondCredit?: number;
  @IsOptional() @Type(() => Number) @IsNumber() caTotal?: number;
  @IsOptional() @IsBoolean() actif?: boolean;
}

export class UpdateClientDto extends CreateClientDto {}
