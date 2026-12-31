// Names of the two halves of a split pitch as players see them, e.g. { A: '5-a-side (Right)', B: '5-a-side (Left)' }
export interface HalfNames {
  A: string;
  B: string;
}

export type TurfStatus = 'active' | 'pending' | 'maintenance' | 'suspended';

export interface Turf {
  id: string;
  name: string;
  location: string;
  area: string;
  city: string;
  rating: number;
  reviewCount: number;
  pricePerHour: number;
  sports: string[];
  amenities: string[];
  size: string;
  formats: string[];
  surface: string;
  openTime: string; // "HH:MM"
  closeTime: string; // "HH:MM"
  images: string[];
  // Map position, looked up from the address the first time the map is opened
  lat?: number;
  lng?: number;
  isVerified: boolean;
  isFeatured: boolean;
  description: string;
  ownerName: string;
  phone: string;
  status: TurfStatus;
  partnerId: string | null;
  commissionPercent: number | null; // null = platform default
  // Pitch can be split down the middle into two halves (A and B) that are booked separately
  halfPitch?: boolean;
  halfNames?: HalfNames; // missing means "Half pitch (A)" and "Half pitch (B)"
  halfPricePercent?: number; // price of one half as a % of the full pitch; default 50
  // Relational multi-court and bookables mapping (Database v2)
  resources?: VenueResource[];
  bookables?: Bookable[];
  rainOutDates?: string[]; // YYYY-MM-DD dates the owner marked as rained out (outdoor turfs only); missing means none
  createdAt: string;
}

// Physical unit that can only be used by one booking at a time: "Pitch half A", "Court 1", etc.
export interface VenueResource {
  id: string;
  venueId: string;
  name: string;
  sort: number;
  active: boolean; // false once removed; kept so old bookings can still name it
  sport?: string;
  pricePerHour?: number; // missing means the venue's base price
}

// What a player picks: "7-a-side Full Pitch", "Badminton Court 2", etc.
export interface Bookable {
  id: string;
  venueId: string;
  sport: string; // 'football', 'box_cricket', 'badminton', 'pickleball'
  name: string;
  slotMinutes: number; // 15, 30, 45, 60, 90, 120
  maxSlots: number;
  basePrice: number; // in rupees
  active: boolean;
  sort: number;
  resourceIds: string[]; // which physical resources this bookable occupies
}

// A turf as the public site and its client components may see it: no owner account link, no commission
export type PublicTurf = Omit<Turf, 'partnerId' | 'commissionPercent'>;

// Public turf plus today's availability, for listing pages
export interface TurfSummary extends PublicTurf {
  availableToday: number;
}

export type SlotUnavailableReason = 'booked' | 'blocked' | 'past' | 'held';

// What a player books: the whole pitch or one half of it
export type PitchSize = 'full' | 'half';
// What a booking or hold occupies: the whole pitch, or half A or half B
export type PitchPart = 'full' | 'A' | 'B';
/** The half a player asks for on a split pitch; none means the first free half */
export type PitchSide = 'A' | 'B';

export interface Slot {
  date: string; // YYYY-MM-DD (IST)
  hour: number; // 0-23, start hour
  minute?: number; // 0, 15, 30, 45
  durationMinutes?: number; // 15, 30, 45, 60, 90, 120 (defaults to 60)
  label: string; // "06:00 PM – 07:00 PM"
  basePrice: number;
  price: number;
  tags: string[];
  available: boolean;
  reason: SlotUnavailableReason | null;
  heldByYou?: boolean; // held for this device's checkout
}

export interface PricingRules {
  peakEnabled: boolean;
  peakStartHour: number;
  peakEndHour: number;
  peakPercent: number;
  weekendEnabled: boolean;
  weekendPercent: number;
  lastMinuteEnabled: boolean;
  lastMinuteHours: number;
  lastMinutePercent: number;
}

// 'regular' and 'student' are the platform-wide offers an admin switches on in Settings; turf owners create the other two
export type OfferType = 'happy_hour' | 'first_time' | 'regular' | 'student';

export interface Offer {
  id: string;
  turfId: string;
  type: OfferType;
  title: string;
  percentOff: number;
  startHour: number; // happy hour only
  endHour: number; // happy hour only, exclusive
  active: boolean;
  createdAt: string;
}

export interface AddOn {
  id: string;
  turfId: string;
  name: string;
  price: number;
  active: boolean;
}

// Temporary lock on a slot while a player checks out (like a cinema seat)
export interface SlotHold {
  id: string;
  turfId: string;
  date: string;
  hour: number;
  holder: string; // sha256 of the device cookie
  pitch?: PitchPart; // missing means the whole pitch
  expiresAt: string; // ISO
}

export interface SlotBlock {
  id: string;
  turfId: string;
  date: string;
  hour: number;
  courtId?: string; // one court of a multi-court venue; missing means the whole venue
  reason: string;
  createdBy: string;
  createdAt: string;
}

export interface BusinessInfo {
  legalName: string;
  gstin: string;
  address: string;
  bankAccountNumber?: string;
  bankIfsc?: string;
  bankBeneficiaryName?: string;
}

export interface Partner {
  mustChangePassword?: boolean; // signed in with a temporary password that someone else has seen
  id: string;
  name: string;
  email: string;
  phone: string;
  passwordHash: string;
  status: 'active' | 'suspended';
  business: BusinessInfo;
  createdAt: string;
}

export type StaffRole = 'manager' | 'front_desk';

export interface StaffMember {
  mustChangePassword?: boolean; // signed in with a temporary password that someone else has seen
  id: string;
  partnerId: string;
  name: string;
  email: string;
  phone: string;
  role: StaffRole;
  passwordHash: string;
  createdAt: string;
}

export interface Player {
  id: string;
  name: string;
  phone: string; // 10 digits
  walletBalance: number;
  status: 'active' | 'banned';
  referralCode: string;
  referredBy: string | null; // player id of whoever referred them
  referralRewarded: boolean; // referral credit paid out after their first game
  createdAt: string;
  accountId?: string | null; // Clerk user id (P9-03)
  student?: StudentVerification; // set once the player has sent a student ID
}

// Where a player's student ID check stands. The photo is kept only while the check is pending.
export type StudentStatus = 'pending' | 'approved' | 'rejected';

export interface StudentVerification {
  status: StudentStatus;
  submittedAt: string;
  reviewedAt?: string;
  note?: string; // why it was rejected, shown to the player
  idPath?: string; // private storage path of the photo; removed as soon as the admin decides
}

export type WalletTxnType = 'cashback' | 'referral' | 'referral_bonus' | 'refund' | 'booking_payment' | 'admin_adjust';

export interface WalletTxn {
  id: string;
  playerId: string;
  amount: number; // positive = credit, negative = debit
  type: WalletTxnType;
  note: string;
  bookingId: string | null;
  createdAt: string;
}

export type BookingStatus = 'confirmed' | 'checked_in' | 'no_show' | 'cancelled' | 'refunded';

export interface BookingAddOn {
  id: string;
  name: string;
  price: number;
  qty: number;
}

export interface PriceLine {
  label: string;
  amount: number; // negative = discount
}

export interface PriceBreakdown {
  basePrice: number;
  adjustments: PriceLine[]; // dynamic pricing
  slotPrice: number;
  offer: PriceLine | null;
  promo: PriceLine | null;
  addOnTotal: number;
  subtotal: number;
  walletDeduction: number;
  total: number;
  advance: number;
}

// venue: reserved online, paid at the turf; full/advance: paid online (when a payment gateway is connected)
export type PaymentMode = 'venue' | 'full' | 'advance' | 'cash' | 'upi';

export interface BookingItem {
  id: string;
  hour: number;
  timeLabel: string;
  durationMinutes?: number;
  startMinute?: number;
  pitch?: PitchPart;
  price: number;
}

export interface Booking {
  id: string;
  code: string; // check-in code shown as QR
  turfId: string;
  sport?: string; // sport of the reserved bookable when known
  date: string;
  hour: number;
  hours?: number[]; // all slot hours in this unified order (R010)
  items?: BookingItem[]; // individual slot items belonging to this order (R010)
  timeLabel: string;
  durationMinutes?: number;
  startMinute?: number;
  pitch?: PitchPart; // missing means the whole pitch
  courtId?: string; // one court of a multi-court venue; missing means the whole venue
  customerName: string;
  customerPhone: string;
  playerId: string | null;
  source: 'online' | 'walk_in';
  createdBy: string | null; // partner/staff name for walk-ins
  addOns: BookingAddOn[];
  pricing: PriceBreakdown;
  paymentMode: PaymentMode;
  amountPaid: number;
  status: BookingStatus;
  checkedInAt: string | null;
  cashback?: number; // wallet credit given when the player checked in
  cashCollected?: { amount: number; at: string; by: string }; // balance the desk confirmed taking at check-in
  accountId?: string | null; // signed-in player account (Clerk user id) that made the booking
  acquisition?: { source: string; medium: string; campaign?: string; landing: string } | null; // first visit: where the player came from
  review?: BookingReview | null; // the player's rating after playing
  cancelledAt?: string | null;
  cancelReason?: string | null; // 'rain' when cancelled under the rain policy
  rescheduledAt?: string | null;
  originalSlot?: { date: string; hour: number } | null;
  recurringGroupId?: string | null;
  recurringWeek?: number | null;
  createdAt: string;
}

export interface BookingReview {
  rating: number; // 1-5
  comment: string;
  name: string; // shown publicly, e.g. "Rahul S."
  createdAt: string;
  hidden: boolean; // hidden by OYUN moderation
}

export interface PromoCode {
  code: string;
  kind: 'percent' | 'flat';
  value: number;
  maxDiscount: number | null;
  weekendOnly: boolean;
  active: boolean;
  uses: number; // checkouts that used the code (one per checkout, however many hours it covered)
  // Optional limits; a missing value means no limit
  expiresOn?: string | null; // last day the code can be used, YYYY-MM-DD in India time
  maxUses?: number | null; // checkouts across all players
  perPlayerLimit?: number | null; // checkouts per player, counted by phone number
  redeemedBy?: Record<string, number>; // phone -> checkouts; not given back on cancel, so cancel and rebook cannot reuse a code
}

// One of the two platform-wide offers: it applies to every turf while it is switched on
export interface PlatformOffer {
  active: boolean;
  title: string;
  percentOff: number;
}

export interface PlatformSettings {
  platformOffers?: { regular: PlatformOffer; student: PlatformOffer }; // missing means both off
  rainDays?: string[]; // city-wide rain days declared by the admin, YYYY-MM-DD; missing means none
  commissionPercent: number;
  advancePercent: number;
  // The advance for each hour booked stays between these rupee amounts (and never above that hour's price)
  minAdvance: number;
  maxAdvance: number;
  gstPercent: number;
  supportEmail: string;
  supportPhone: string;
  cashbackEnabled: boolean;
  cashbackPercent: number;
  cashbackMax: number;
  referralEnabled: boolean;
  referrerReward: number; // to the existing player who shared the code
  refereeReward: number; // to the new player who used it
}

export interface PromoCard {
  id: string;
  title: string;
  subtitle: string;
  image: string;
}

// A paid sponsor in the home page ad strip. Empty by default: only real sponsors go here.
export interface SponsorAd {
  id: string;
  brand: string;
  title: string;
  subtitle: string;
  image: string;
  link: string; // optional: '' when the card is not clickable
}

export interface SiteContent {
  heroTitle: string;
  announcement: string;
  announcementActive: boolean;
  promos: PromoCard[];
  ads: SponsorAd[];
}

export interface Application {
  id: string;
  ownerName: string;
  ownerPhone: string;
  ownerEmail: string;
  turfName: string;
  area: string;
  address: string;
  sport: string;
  size: string;
  surface: string;
  openTime: string;
  closeTime: string;
  weekdayPrice: number;
  eveningPrice?: number; // what the owner quoted for evenings and weekends; becomes the peak and weekend markups on approval
  weekendPrice?: number;
  description: string;
  whatsapp: string;
  amenities: string[];
  status: 'pending' | 'approved' | 'rejected';
  note: string;
  turfId: string | null;
  createdAt: string;
  reviewedAt: string | null;
}

export interface Database {
  version: number;
  turfs: Turf[];
  partners: Partner[];
  staff: StaffMember[];
  players: Player[];
  bookings: Booking[];
  blocks: SlotBlock[];
  offers: Offer[];
  addOns: AddOn[];
  pricing: Record<string, PricingRules>;
  promoCodes: PromoCode[];
  settings: PlatformSettings;
  site: SiteContent;
  applications: Application[];
  walletTxns: WalletTxn[];
  holds: SlotHold[];
  waitlist?: WaitlistEntry[];
  payouts?: PayoutRecord[];
  openMatches?: OpenMatch[];
  tournaments?: Tournament[];
  activity?: ActivityEntry[];
  interestSignups?: InterestSignup[];
}

// Someone who asked to hear when booking opens, by mobile number or email
export interface InterestSignup {
  id: string;
  kind: 'phone' | 'email';
  contact: string;
  source: string;
  createdAt: string;
}

// One line of the partner activity log: who did what, for which turf
export interface ActivityEntry {
  id: string;
  partnerId: string;
  turfId: string;
  at: string; // ISO time
  by: string; // person's name
  action: string;
  detail: string;
}

export type PayoutStatus = 'pending' | 'processing' | 'paid' | 'failed' | 'on_hold';

export interface PayoutRecord {
  id: string; // po_...
  partnerId: string;
  turfId: string;
  periodStart: string; // YYYY-MM-DD
  periodEnd: string; // YYYY-MM-DD
  payoutDate: string; // YYYY-MM-DD
  bookingIds: string[];
  bookingsCount: number;
  gross: number;
  onlineCollected: number;
  commission: number;
  commissionGst: number;
  net: number;
  status: PayoutStatus;
  utr: string | null;
  failureReason: string | null;
  idempotencyKey: string;
  createdAt: string;
  paidAt: string | null;
}

export interface WaitlistEntry {
  id: string;
  turfId: string;
  date: string;
  hour: number;
  customerName: string;
  customerPhone: string;
  status: 'waiting' | 'notified' | 'claimed' | 'cancelled';
  createdAt: string;
  notifiedAt?: string | null;
}

export interface OpenMatchPlayer {
  name: string;
  phone: string;
  joinedAt: string;
}

export interface OpenMatch {
  id: string; // match_...
  turfId: string;
  turfName: string;
  sport: string;
  date: string;
  hour: number;
  timeLabel: string;
  format: string; // e.g. "5-a-side"
  hostName: string;
  hostPhone: string;
  playersNeeded: number;
  playersJoined: OpenMatchPlayer[];
  status: 'open' | 'full' | 'completed' | 'cancelled';
  createdAt: string;
}

export interface TournamentTeam {
  teamName: string;
  captainName: string;
  captainPhone: string;
  registeredAt: string;
}

export interface Tournament {
  id: string; // tour_...
  title: string;
  sport: string;
  turfId: string;
  turfName: string;
  startDate: string;
  endDate: string;
  registrationDeadline: string;
  format: string;
  entryFee: number;
  prizePool: string;
  maxTeams: number;
  registeredTeams: TournamentTeam[];
  status: 'upcoming' | 'ongoing' | 'completed';
  createdAt: string;
}

export type ActionResult = { ok?: string; error?: string; data?: Record<string, string> } | null;
