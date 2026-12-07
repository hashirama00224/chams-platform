import { Type } from 'class-transformer';
import { IsIn, IsInt, IsNotEmpty, IsOptional, IsString, MaxLength, Min } from 'class-validator';

export const MODES_PAIEMENT = [
  'ESPECES',
  'ORANGE_MONEY',
  'WAVE',
  'MTN_MONEY',
  'VIREMENT',
  'CREDIT',
  'CHEQUE',
] as const;

export class CreatePaiementDto {
  @IsString()
  @IsNotEmpty()
  commandeId: string;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  montant: number;

  @IsIn(MODES_PAIEMENT as unknown as string[])
  mode: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  reference?: string;
}
