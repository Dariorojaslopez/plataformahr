import { BadRequestException } from '@nestjs/common';

export function ratingForOpenScale(input: {
  ratingValue: number | null | undefined;
  min: number | null;
  max: number | null;
}): number {
  if (input.ratingValue == null || !Number.isFinite(input.ratingValue)) {
    throw new BadRequestException(
      'Escribe el valor de cumplimiento según la escala del objetivo',
    );
  }
  if (input.min != null && input.ratingValue < input.min) {
    throw new BadRequestException(
      `El cumplimiento no puede ser menor que ${input.min}`,
    );
  }
  if (input.max != null && input.ratingValue > input.max) {
    throw new BadRequestException(
      `El cumplimiento no puede ser mayor que ${input.max}`,
    );
  }
  return Math.round(input.ratingValue);
}
