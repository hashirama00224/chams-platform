import { Type } from 'class-transformer';
import { IsInt, IsOptional, Min } from 'class-validator';

/**
 * Seuls les objectifs sont modifiables. Le réalisé est toujours calculé par le serveur
 * et ne peut donc pas être fourni dans le corps (rejeté par le ValidationPipe global).
 */
export class UpdateObjectifDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  ca?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  cmds?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  clients?: number;
}
