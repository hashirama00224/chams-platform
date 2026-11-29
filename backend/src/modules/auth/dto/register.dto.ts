import { IsString, IsNotEmpty, IsEmail, MinLength } from 'class-validator';

export class RegisterDto {
  @IsEmail()
  @IsNotEmpty()
  email: string;

  @IsString()
  @MinLength(8)
  @IsNotEmpty()
  password: string;

  @IsString()
  @IsNotEmpty()
  nom: string;

  @IsString()
  @IsNotEmpty()
  prenom: string;

  @IsString()
  @IsNotEmpty()
  tenantId: string;

  // Le rôle n'est PAS accepté lors de l'inscription publique.
  // Seuls les administrateurs peuvent créer des comptes avec des rôles élevés
  // via l'endpoint POST /users (protégé par RBAC).
}
