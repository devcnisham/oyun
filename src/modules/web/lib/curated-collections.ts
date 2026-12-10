import type { PublicTurf } from '@/modules/shared/database/types';

export interface CuratedCollection {
  slug: string;
  title: string;
  metaTitle: string;
  metaDescription: string;
  lead: string;
  badge: string;
  icon: string;
  filter: (turf: PublicTurf) => boolean;
  editorialTips: { title: string; desc: string }[];
  faqs: { q: string; a: string }[];
}

export const CURATED_COLLECTIONS: CuratedCollection[] = [
  {
    slug: 'wooden-badminton-courts-mangalore',
    title: 'Top Wooden Badminton Courts in Mangalore',
    metaTitle: 'Best Wooden Badminton Courts in Mangalore | Teak Wood Flooring',
    metaDescription: 'Book premium wooden badminton courts in Mangalore. Experience Brazilian teak wood flooring, certified shock absorption, and instant hourly court booking.',
    lead: 'For dedicated shuttle enthusiasts, natural wood provides the gold standard in joint cushioning, predictable shuttle rebounds, and authentic playing rhythm. Compare Mangalore’s premier wooden court facilities.',
    badge: 'Pro Wooden Flooring',
    icon: '',
    filter: (t) => {
      return t.sports.some((s) => s.toLowerCase().includes('badminton'));
    },
    editorialTips: [
      {
        title: 'Non-Marking Footwear Mandatory',
        desc: 'Strictly use non-marking gum sole shoes. Black rubber or outdoor running shoes leave indelible scuffs and will be denied entry by court marshals.',
      },
      {
        title: 'Morning Flight Sessions',
        desc: 'Natural wood courts have optimal traction in the early morning between 6:00 AM and 9:00 AM before ambient coastal humidity rises.',
      },
      {
        title: 'Shuttlecock Durability',
        desc: 'High-ceiling wooden halls with good airflow extend feather shuttlecock life compared to cramped low-clearance spaces.',
      },
    ],
    faqs: [
      {
        q: 'Why choose wooden flooring over synthetic mats for badminton?',
        a: 'Teak wood sub-floors feature air-cushioned sleeper systems that absorb knee and lower back impact during heavy jump smashes, significantly reducing player fatigue.',
      },
      {
        q: 'Can I rent non-marking badminton shoes at the venue?',
        a: 'Yes, most wooden court venues in Mangalore offer sanitized non-marking shoes for rent at the reception for ₹30 to ₹50 per hour.',
      },
    ],
  },
];

export function getCuratedCollection(slug: string): CuratedCollection | null {
  return CURATED_COLLECTIONS.find((c) => c.slug === slug) ?? null;
}
