import { IsString, IsNotEmpty, IsEmail, MinLength, MaxLength, IsOptional } from 'class-validator';

/**
 * DTO d'inscription strict (S0.1).
 * Champs autorisés uniquement : email, motDePasse, nom, tel, typeClient, adresse.
 */
export class RegisterDto {
  @IsEmail()
  @IsNotEmpty()
  email: string;

  @IsString()
  @MinLength(8)
  @IsNotEmpty()
  @MaxLength(128)
  motDePasse: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  nom: string;

  @IsString()
  @IsOptional()
  @MaxLength(30)
  tel?: string;

  @IsString()
  @IsOptional()
  @MaxLength(80)
  typeClient?: string;

  @IsString()
  @IsOptional()
  @MaxLength(255)
  adresse?: string;
}
