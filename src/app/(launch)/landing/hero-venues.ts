import styles from './venue-names.module.css';

// Short names for the name row only; venue pages keep the full name.
const label: Record<string, string> = {
  'Squad X Multi-sport Turf': 'Squad X',
  'Prime Sports Arena': 'Prime Arena',
  'Greens Field Sports Academy': 'Greens Field',
  'Global Sports Arena': 'Global Arena',
  'OneLve - Pickleball': 'OneLve',
  'Smash Court Badminton': 'Smash',
  'The Courtyard Pickleball': 'The Courtyard',
};

// Faces matched to each venue's signage.
const font: Record<string, string> = {
  'Perfect Pass': styles.fontPerfect,
  'Mangala Magnus': styles.fontMangala,
  'Squad X Multi-sport Turf': styles.fontSquad,
  'The Futsal Dugout': styles.fontFutsal,
};

export const heroVenues = (turfs: { id: string; name: string }[]) =>
  turfs.map(turf => ({ id: turf.id, label: label[turf.name] ?? turf.name, className: font[turf.name] }));
