import { SPORTS } from './sports';

type Sport = typeof SPORTS[number]['value'];

const courtFormats = ['Singles', 'Doubles', 'Singles and doubles'];

const venueOptions: Record<Sport, { formats: string[]; surfaces: string[] }> = {
  Football: {
    formats: ['3-a-side', '5-a-side', '6-a-side', '7-a-side', '11-a-side'],
    surfaces: ['Artificial Grass', 'FIFA Certified Grass', 'FIFA Pro Artificial Grass', 'Synthetic Turf', 'Natural Grass'],
  },
  'Box Cricket': {
    formats: ['Indoor box', 'Outdoor box'],
    surfaces: ['Synthetic Turf', 'Artificial Grass', 'Concrete', 'Synthetic Mat'],
  },
  Badminton: {
    formats: courtFormats,
    surfaces: ['Wood', 'Synthetic Mat', 'PU', 'Concrete'],
  },
  Pickleball: {
    formats: courtFormats,
    surfaces: ['Acrylic', 'Concrete', 'Asphalt', 'Modular Tiles', 'Wood'],
  },
  Padel: {
    formats: ['Singles', 'Doubles'],
    surfaces: ['Artificial Grass', 'Synthetic Turf'],
  },
};

export function venueOptionsFor(sport: string) {
  const entry = SPORTS.find((item) => item.value === sport);
  return entry ? venueOptions[entry.value] : undefined;
}
