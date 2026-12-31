// Static choices and starting values for the turf listing form.

export const amenitiesOptions = [
  // 'Indoor / covered' also decides whether rain days apply (see isOutdoorTurf)
  'Indoor / covered', 'Changing Rooms', 'Parking', 'Floodlights', 'Drinking Water',
  'Restrooms', 'Café', 'AC Lobby', 'First Aid', 'WiFi',
];
export const mangaloreAreas = [
  'Attavar', 'Balmatta', 'Bejai', 'Bikarnakatte', 'Bunder', 'Deralakatte', 'Derebail', 'Falnir', 'Hampankatta', 'Jeppu', 'Kadri', 'Kankanady', 'Kavoor', 'Kodialbail',
  'Kottara', 'Kulshekar', 'Lalbagh', 'Mangaladevi', 'Padil', 'Panambur', 'Pumpwell', 'Surathkal', 'Thokkottu', 'Ullal', 'Urwa', 'Yeyyadi', 'Other',
];

export const EMPTY_FORM = {
  // Step 1 - Owner
  ownerName: '',
  ownerPhone: '',
  ownerEmail: '',
  // Step 2 - Turf
  turfName: '',
  area: '',
  address: '',
  sport: 'Football',
  size: '',
  surface: '',
  openTime: '06:00',
  closeTime: '22:00',
  // Step 3 - Pricing
  weekdayPrice: '',
  weekendPrice: '',
  eveningPrice: '',
  // Step 4 - Extra
  description: '',
  whatsapp: '',
};

export type ListingForm = typeof EMPTY_FORM;
