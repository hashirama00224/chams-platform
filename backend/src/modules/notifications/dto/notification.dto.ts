import { IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';

export class CreateNotificationDto {
  @IsOptional() @IsString() userId?: string;
  @IsString() @IsNotEmpty() @MaxLength(60) type: string;
  @IsString() @IsNotEmpty() @MaxLength(160) titre: string;
  @IsString() @IsNotEmpty() @MaxLength(2000) message: string;
  @IsOptional() @IsString() @MaxLength(30) canal?: string;
}
