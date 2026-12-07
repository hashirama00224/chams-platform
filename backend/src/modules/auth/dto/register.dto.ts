import { IsString, IsNotEmpty, IsEmail, MinLength, MaxLength, IsOptional } from 'class-validator';

export class RegisterDto {
  @IsEmail()
  @IsNotEmpty()
  email: string;

  @IsString()
  @MinLength(8)
  @IsNotEmpty()
  @MaxLength(128)
  password: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  nom: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(80)
  prenom: string;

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
