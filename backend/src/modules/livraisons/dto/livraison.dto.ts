import { Type } from 'class-transformer';
import { IsArray, IsNumber, IsOptional, IsString } from 'class-validator';

export class CreateLivraisonDto {
  @IsOptional() @IsString() date?: string;
  @IsOptional() @IsString() livreurId?: string | null;
  @IsOptional() @IsArray() @IsString({ each: true }) cmdIds?: string[];
  @IsOptional() @Type(() => Number) @IsNumber() total?: number;
  @IsOptional() @Type(() => Number) @IsNumber() commission?: number;
  @IsOptional() @Type(() => Number) @IsNumber() carburant?: number;
  @IsOptional() @IsString() statut?: string;
}
