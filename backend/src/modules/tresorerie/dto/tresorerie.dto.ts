import { Type } from 'class-transformer';
import { IsBoolean, IsNumber, IsOptional, IsString, MaxLength } from 'class-validator';

export class CreateCompteDto {
  @IsOptional() @IsString() @MaxLength(160) nom?: string;
  @IsOptional() @IsString() @MaxLength(40) type?: string;
  @IsOptional() @Type(() => Number) @IsNumber() solde?: number;
  @IsOptional() @IsString() @MaxLength(10) devise?: string;
  @IsOptional() @IsBoolean() actif?: boolean;
}

export class CreateMouvementDto {
  @IsOptional() @IsString() compteId?: string;
  @IsOptional() @IsString() @MaxLength(30) type?: string;
  @IsOptional() @Type(() => Number) @IsNumber() montant?: number;
  @IsOptional() @IsString() date?: string;
  @IsOptional() @IsString() @MaxLength(255) libelle?: string;
  @IsOptional() @IsString() @MaxLength(80) reference?: string;
}

export class TransfertDto {
  @IsOptional() @IsString() compteSourceId?: string;
  @IsOptional() @IsString() compteDestinationId?: string;
  @IsOptional() @IsString() @MaxLength(160) compteSourceNom?: string;
  @IsOptional() @IsString() @MaxLength(160) compteDestinationNom?: string;
  @IsOptional() @Type(() => Number) @IsNumber() montant?: number;
  @IsOptional() @IsString() date?: string;
  @IsOptional() @IsString() @MaxLength(80) reference?: string;
}
