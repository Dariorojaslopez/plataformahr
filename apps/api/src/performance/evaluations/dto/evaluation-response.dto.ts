import { IsNumber, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';
import { Transform, Type } from 'class-transformer';
import { EVALUATION_COMMENT_MAX_LENGTH } from '../../performance.constants';

export class UpsertEvaluationResponseDto {
  /** Snapshot PerformanceEvaluationScaleLevel id (not catalog). */
  @IsOptional()
  @IsUUID()
  scaleLevelId?: string;

  /** Cumplimiento cuando la escala no tiene niveles (porcentaje o rango). */
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  ratingValue?: number;

  @IsOptional()
  @IsString()
  @MaxLength(EVALUATION_COMMENT_MAX_LENGTH)
  @Transform(({ value }: { value: unknown }) => {
    if (value == null) return null;
    if (typeof value !== 'string') return value;
    const trimmed = value.trim();
    return trimmed.length === 0 ? null : trimmed;
  })
  comment?: string | null;
}

export class SaveCompetencyCommentDto {
  @IsOptional()
  @IsString()
  @MaxLength(EVALUATION_COMMENT_MAX_LENGTH)
  comment?: string | null;
}
