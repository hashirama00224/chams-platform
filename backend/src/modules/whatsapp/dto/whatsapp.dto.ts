import { Type } from 'class-transformer';
import { IsNotEmpty, IsNumber, IsObject, IsOptional, IsString, MaxLength } from 'class-validator';

export class ConstruireMessageDto {
  @IsString() @IsNotEmpty() clientId: string;
  @IsString() @IsNotEmpty() @MaxLength(60) modeleId: string;
  @IsOptional() @IsObject() variables?: Record<string, string>;
  @IsOptional() @Type(() => Number) @IsNumber() montant?: number;
}

export class JournalWhatsappDto {
  @IsOptional() @IsString() clientId?: string;
  @IsOptional() @IsString() @MaxLength(60) modeleId?: string;
  @IsOptional() @IsString() @MaxLength(40) telephone?: string;
  @IsOptional() @IsString() @MaxLength(4000) message?: string;
}
