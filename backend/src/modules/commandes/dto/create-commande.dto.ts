import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';

export class LigneCommandeDto {
  @IsString()
  @IsNotEmpty()
  produitId: string;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  qte: number;
}

export class CreateCommandeDto {
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => LigneCommandeDto)
  lignes: LigneCommandeDto[];

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  notes?: string;
}
