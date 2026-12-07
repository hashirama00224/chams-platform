import { IsOptional, IsString, MaxLength } from 'class-validator';

export class CreateNotificationDto {
  @IsOptional() @IsString() userId?: string;
  @IsOptional() @IsString() @MaxLength(60) type?: string;
  @IsOptional() @IsString() @MaxLength(160) titre?: string;
  @IsOptional() @IsString() @MaxLength(2000) message?: string;
  @IsOptional() @IsString() @MaxLength(30) canal?: string;
}
