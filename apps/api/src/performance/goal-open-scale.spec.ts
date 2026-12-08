import { BadRequestException } from '@nestjs/common';
import { ratingForOpenScale } from './goal-open-scale';

describe('ratingForOpenScale', () => {
  it('accepts a percentage inside the scale and rounds it', () => {
    expect(ratingForOpenScale({ ratingValue: 95.4, min: 0, max: 100 })).toBe(
      95,
    );
  });

  it('rejects a value outside the scale', () => {
    expect(() =>
      ratingForOpenScale({ ratingValue: 140, min: 0, max: 120 }),
    ).toThrow(BadRequestException);
  });

  it('rejects an empty fulfillment', () => {
    expect(() =>
      ratingForOpenScale({ ratingValue: null, min: 0, max: 100 }),
    ).toThrow(BadRequestException);
  });
});
