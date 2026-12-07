import { Type } from 'class-transformer';
import { IsNumber, IsOptional, IsString, MaxLength } from 'class-validator';

export class CreateEcritureDto {
  @IsOptional() @IsString() date?: string;
  @IsOptional() @IsString() @MaxLength(20) journal?: string;
  @IsOptional() @IsString() @MaxLength(30) compte?: string;
  @IsOptional() @IsString() @MaxLength(255) libelle?: string;
  @IsOptional() @Type(() => Number) @IsNumber() debit?: number;
  @IsOptional() @Type(() => Number) @IsNumber() credit?: number;
  @IsOptional() @IsString() @MaxLength(80) reference?: string;
}
