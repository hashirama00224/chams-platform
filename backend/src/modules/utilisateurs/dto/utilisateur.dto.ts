import { IsBoolean, IsEmail, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

export class CreateUtilisateurDto {
  @IsOptional() @IsEmail() email?: string;
  @IsOptional() @IsString() @MinLength(8) @MaxLength(128) password?: string;
  @IsOptional() @IsString() @MaxLength(120) nom?: string;
  @IsOptional() @IsString() @MaxLength(80) prenom?: string;
  @IsOptional() @IsString() @MaxLength(30) role?: string;
  @IsOptional() @IsString() clientId?: string;
  @IsOptional() @IsBoolean() actif?: boolean;
}

export class UpdateUtilisateurDto {
  @IsOptional() @IsEmail() email?: string;
  @IsOptional() @IsString() @MaxLength(120) nom?: string;
  @IsOptional() @IsString() @MaxLength(80) prenom?: string;
  @IsOptional() @IsString() @MaxLength(30) role?: string;
  @IsOptional() @IsString() clientId?: string;
  @IsOptional() @IsBoolean() actif?: boolean;
}

export class ReinitialiserMotDePasseDto {
  @IsOptional() @IsString() @MinLength(8) @MaxLength(128) password?: string;
}

export class ValiderClientDto {
  @IsOptional() @IsString() clientId?: string;
}
