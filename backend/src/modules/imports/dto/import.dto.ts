import { IsBoolean, IsIn, IsNotEmpty, IsOptional, IsString } from 'class-validator';

export class ImportCsvDto {
  @IsIn(['produits', 'fournisseurs'])
  type: 'produits' | 'fournisseurs';

  @IsString()
  @IsNotEmpty()
  csvData: string;

  // Aperçu sans écriture en base quand dryRun = true.
  @IsOptional()
  @IsBoolean()
  dryRun?: boolean;
}
