import { sportFromSlug, sportSlug } from './sports';

export function bookingPassSport(bookedSport: string | undefined, venueSports: readonly string[] = []) {
  // The legacy booking flow reserves a pitch without picking a sport at multi-sport venues.
  const sport = bookedSport || (venueSports.length === 1 ? venueSports[0] : '');
  return sportFromSlug(sportSlug(sport))?.value;
}
