import { IsArray, IsObject, IsOptional, IsString, ValidateNested } from 'class-validator';
import { Type } from 'class-transformer';

export class SyncOperationDto {
  @IsString() operationId: string;
  @IsOptional() @IsString() deviceId?: string;
  @IsString() type: string;
  @IsString() entite: string;
  @IsOptional() @IsObject() payload?: Record<string, any>;
}

export class PushSyncDto {
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => SyncOperationDto)
  operations: SyncOperationDto[];
}
