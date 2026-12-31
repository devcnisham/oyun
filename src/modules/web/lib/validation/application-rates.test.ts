import { describe, expect, test } from 'vitest';
import { validateApplication, weekendEveningRate, type ApplicationFields } from '@/modules/web/lib/validation/application';

const rates = (weekdayPrice: string, eveningPrice: string, weekendPrice: string) => ({ weekdayPrice, eveningPrice, weekendPrice });
const errors = (f: Partial<ApplicationFields>, step: number) => validateApplication(f as ApplicationFields, [step]);

describe('venue application', () => {
  test('tells the owner what a weekend evening will cost', () => {
    expect(weekendEveningRate(rates('700', '1000', '1200'))).toBe(700 + 301 + 497);
    expect(weekendEveningRate(rates('700', '700', '700'))).toBe(700);
    expect(weekendEveningRate(rates('700', '', '900'))).toBeNull();
  });

  test('refuses rates the pricing rules could not keep', () => {
    expect(errors(rates('800', '600', '900'), 3).eveningPrice).toContain('cannot be lower');
    expect(errors(rates('500', '900', '1600'), 3).weekendPrice).toContain('three times');
    expect(errors(rates('800', '1000', '1100'), 3)).toEqual({});
  });

  test('"Other" is not an area', () => {
    const venue = { turfName: 'Test Arena', address: 'Main Road, near the temple', size: 'x', surface: 'y', openTime: '06:00', closeTime: '23:00' };
    expect(errors({ ...venue, area: 'Other' }, 2).area).toBe('Tell us the area');
    expect(errors({ ...venue, area: 'Kulai' }, 2).area).toBeUndefined();
  });
});
