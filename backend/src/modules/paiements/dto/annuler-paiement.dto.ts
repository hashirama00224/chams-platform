import { IsOptional, IsString, MaxLength } from 'class-validator';

export class AnnulerPaiementDto {
  @IsOptional()
  @IsString()
  @MaxLength(200)
  motif?: string;
}
