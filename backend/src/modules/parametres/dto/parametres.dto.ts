import { Type } from 'class-transformer';
import { IsNumber, IsOptional, IsString, MaxLength } from 'class-validator';

export class UpdateParametresDto {
  @IsOptional() @IsString() @MaxLength(160) nomEntreprise?: string;
  @IsOptional() @IsString() @MaxLength(200) slogan?: string;
  @IsOptional() @IsString() @MaxLength(255) adresse?: string;
  @IsOptional() @IsString() @MaxLength(40) telephone?: string;
  @IsOptional() @IsString() @MaxLength(160) email?: string;
  @IsOptional() @IsString() @MaxLength(200) siteWeb?: string;
  @IsOptional() @IsString() @MaxLength(80) rccm?: string;
  @IsOptional() @IsString() @MaxLength(80) compteContribuable?: string;
  @IsOptional() @IsString() @MaxLength(10) devise?: string;
  @IsOptional() @Type(() => Number) @IsNumber() tvaTaux?: number;
  @IsOptional() @IsString() @MaxLength(500) logoUrl?: string;
  @IsOptional() @IsString() @MaxLength(2000) conditionsPaiement?: string;
  @IsOptional() @IsString() @MaxLength(2000) mentionsLegales?: string;
  @IsOptional() @Type(() => Number) @IsNumber() delaiPaiementDefaut?: number;
  @IsOptional() @Type(() => Number) @IsNumber() plafondCreditDefaut?: number;
  @IsOptional() @IsString() @MaxLength(20) prefixeCommande?: string;
  @IsOptional() @IsString() @MaxLength(20) prefixeProforma?: string;
  @IsOptional() @IsString() @MaxLength(20) prefixeLivraison?: string;
}
