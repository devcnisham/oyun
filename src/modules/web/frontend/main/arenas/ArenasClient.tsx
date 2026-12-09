'use client';

import { useState, useMemo, useEffect, useCallback } from 'react';
import dynamic from 'next/dynamic';
import { useSearchParams } from 'next/navigation';
import Image from 'next/image';
import Link from 'next/link';
import FavouriteButton from '@/modules/web/frontend/FavouriteButton';
import { canOptimize } from '@/modules/shared/backend/images';
import { rupees } from '@/modules/shared/lib/format';
import PageSkeleton from '@/modules/shared/frontend/PageSkeleton';
import type { TurfSummary } from '@/modules/shared/database/types';
import styles from '@/app/(main)/arenas/page.module.css';
import { VENUE_SORT_OPTIONS as sortOptions } from '@/modules/web/lib/venue-search-options';
import { SPORTS, sportInfo } from '@/modules/web/lib/sports';
import { filtersToParams, matchesExtras, matchesQuery, parseMaxPrice } from '@/modules/web/backend/search';
import { getOpenHours } from '@/modules/web/backend/availability-actions';
import { hasOpenSlot, isTimeWindow, TIME_WINDOWS, type TimeWindow } from '@/modules/web/lib/availability';
import { addDays, BOOKING_DAYS, formatTime, istNow } from '@/modules/shared/lib/time';

// Load the map view only when requested.
const TurfMap = dynamic(() => import('@/modules/web/frontend/TurfMap'), { ssr: false, loading: () => <PageSkeleton variant="content" /> });



// External navigation replaces the list state. Edits from this page keep focus and location.
export default function ArenasClient(props: { turfs: TurfSummary[]; areaNames: string[] }) {
  const query = useSearchParams().toString();
  const [source, setSource] = useState({ query, revision: 0 });
  const onQueryChange = useCallback((next: string) => setSource(current => ({ ...current, query: next })), [setSource]);
  if (query !== source.query && query === new URLSearchParams(typeof window === 'undefined' ? query : window.location.search).toString()) {
    setSource({ query, revision: source.revision + 1 });
  }
  return <ArenasList key={source.revision} {...props} onQueryChange={onQueryChange} />;
}

function ArenasList({ turfs, areaNames, onQueryChange }: {
  turfs: TurfSummary[];
  areaNames: string[];
  onQueryChange: (query: string) => void;
}) {
  const searchParams = useSearchParams();
  const areas = ['All Areas', ...areaNames];

  const selectedCity = searchParams.get('city') || 'Mangalore';
  const urlArea = searchParams.get('area');
  const urlSort = searchParams.get('sort');
  const urlSport = searchParams.get('sport');
  // /turfs and /courts arrive here as ?type=turf and ?type=court
  const urlType = searchParams.get('type');
  const placeType = urlType === 'turf' || urlType === 'court' ? urlType : null;
  const urlDate = searchParams.get('date');
  const pickedDate = urlDate && /^\d{4}-\d{2}-\d{2}$/.test(urlDate) ? urlDate : undefined;
  const defaultArea = urlArea && areas.includes(urlArea) ? urlArea : 'All Areas';

  const [selectedArea, setSelectedArea] = useState(defaultArea);
  const [selectedSport, setSelectedSport] = useState(urlSport || 'All Sports');
  const [indoor, setIndoor] = useState(searchParams.get('indoor') === '1');
  const [position, setPosition] = useState<{ lat: number; lng: number } | null>(null);
  const [locationError, setLocationError] = useState('');
  const [sortBy, setSortBy] = useState(sortOptions.some((o) => o.value === urlSort) ? urlSort! : 'featured');
  const [maxPrice, setMaxPrice] = useState(() => parseMaxPrice(searchParams.get('maxPrice')));
  const amenityOptions = useMemo(() => [...new Set(turfs.flatMap((t) => t.amenities))].sort(), [turfs]);
  const [amenities, setAmenities] = useState<string[]>(() => searchParams.getAll('amenity').filter((a) => amenityOptions.includes(a)));
  const [searchQuery, setSearchQuery] = useState(searchParams.get('q') ?? '');
  const [date, setDate] = useState(pickedDate ?? '');
  const [time, setTime] = useState<TimeWindow | ''>(() => {
    const t = searchParams.get('time');
    return isTimeWindow(t) ? t : '';
  });
  const [viewMode, setViewMode] = useState<'grid' | 'map'>(searchParams.get('view') === 'map' ? 'map' : 'grid');

  // Keep the filters in the address bar so a refresh keeps them and the link can be shared
  useEffect(() => {
    const next = filtersToParams(new URLSearchParams(window.location.search), {
      q: searchQuery,
      area: selectedArea,
      sport: selectedSport,
      sort: sortBy,
      maxPrice,
      amenities,
      date,
      time,
      view: viewMode,
    });
    if (indoor) next.set('indoor', '1');
    else next.delete('indoor');
    const qs = next.toString();
    if (qs === new URLSearchParams(window.location.search).toString()) return;
    onQueryChange(qs);
    window.history.replaceState(null, '', qs ? `${window.location.pathname}?${qs}` : window.location.pathname);
  }, [searchQuery, selectedArea, selectedSport, sortBy, maxPrice, amenities, date, time, viewMode, indoor, onQueryChange]);

  // Show next slots for today by default without filtering venues until a day or time is selected.
  const today = useMemo(() => istNow().date, []);
  const queryDate = date || today;
  const [openSlots, setOpenSlots] = useState<{ date: string; hours: Awaited<ReturnType<typeof getOpenHours>> | null } | null>(null);
  useEffect(() => {
    let cancelled = false;
    getOpenHours(queryDate)
      .then((hours) => !cancelled && setOpenSlots({ date: queryDate, hours }))
      .catch(() => { if (!cancelled) setOpenSlots({ date: queryDate, hours: null }); });
    return () => {
      cancelled = true;
    };
  }, [queryDate]);
  const checking = Boolean(date || time) && openSlots?.date !== queryDate;
  const openHours = openSlots?.date === queryDate && openSlots.hours ? openSlots.hours : null;

  const filtered = useMemo(() => {
    let result = [...turfs];

    // Filter by city
    if (selectedCity && selectedCity.toLowerCase() !== 'all cities') {
      result = result.filter((t) => t.location.toLowerCase().includes(selectedCity.toLowerCase()));
    }

    // Filter by area
    if (selectedArea !== 'All Areas') {
      result = result.filter((t) => t.area === selectedArea);
    }

    // Filter by kind of venue (turf or court), from the address
    if (placeType) {
      result = result.filter((t) => t.sports.some((sp) => sportInfo(sp).place === placeType));
    }

    // Filter by sport
    if (selectedSport !== 'All Sports') {
      result = result.filter((t) => t.sports.includes(selectedSport));
    }

    if (indoor) result = result.filter((t) => [t.name, t.surface, t.description, ...t.amenities].some((value) => /\bindoor\b/i.test(value)));

    result = result.filter((t) => matchesExtras(t, { maxPrice, amenities }));

    // Filter by open slots on the chosen day and time of day
    if ((date || time) && openHours) result = result.filter((t) => !openHours[t.id] || hasOpenSlot(openHours[t.id].hours, time));

    // Filter by search
    if (searchQuery.trim()) {
      result = result.filter((t) => matchesQuery(`${t.name} ${t.location} ${t.area} ${t.sports.join(' ')}`, searchQuery));
    }

    // Sort
    switch (sortBy) {
      case 'nearest':
        if (position) { const distance = (t: TurfSummary) => typeof t.lat === 'number' && typeof t.lng === 'number' ? Math.hypot((t.lat-position.lat)*111, (t.lng-position.lng)*111*Math.cos(position.lat*Math.PI/180)) : Infinity; result.sort((a,b) => distance(a)-distance(b)); }
        break;
      case 'rating':
        result.sort((a, b) => b.rating - a.rating);
        break;
      case 'price-low':
        result.sort((a, b) => a.pricePerHour - b.pricePerHour);
        break;
      case 'price-high':
        result.sort((a, b) => b.pricePerHour - a.pricePerHour);
        break;
      case 'availability':
        result.sort((a, b) => (openHours?.[b.id]?.hours.filter(hour => hasOpenSlot([hour], time)).length ?? b.availableToday) - (openHours?.[a.id]?.hours.filter(hour => hasOpenSlot([hour], time)).length ?? a.availableToday));
        break;
      default:
        result.sort((a, b) => (b.isFeatured ? 1 : 0) - (a.isFeatured ? 1 : 0));
    }

    return result;
  }, [position, turfs, selectedCity, selectedArea, selectedSport, sortBy, searchQuery, maxPrice, amenities, openHours, date, time, placeType, indoor]);

  const hasFilters = selectedArea !== 'All Areas' || maxPrice > 0 || amenities.length > 0 || Boolean(date || time || indoor);
  const prices = [...new Set([500, 750, 1000, 1500, 2000, ...(maxPrice ? [maxPrice] : [])])].sort((a, b) => a - b);

  function clearPreferences() {
    setSelectedArea('All Areas');
    setMaxPrice(0);
    setAmenities([]);
    setDate('');
    setTime('');
    setIndoor(false);
  }

  function changeSort(value: string) {
    if (value !== 'nearest') {
      setSortBy(value);
      setLocationError('');
      return;
    }
    if (!navigator.geolocation || !turfs.some(t => typeof t.lat === 'number' && typeof t.lng === 'number')) {
      setLocationError('Venue distances are currently unavailable.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setPosition({ lat: coords.latitude, lng: coords.longitude });
        setSortBy('nearest');
        setLocationError('');
      },
      () => setLocationError('Allow location access to sort nearby venues.'),
      { timeout: 10000 },
    );
  }

  return (
    <div className={styles.page}>
      <header className={styles.banner}>
        <div className={`container ${styles.bannerInner}`}>
          <div className={styles.brand} aria-hidden="true">OYUN</div>
          <div className={styles.bannerTitle}>
            <h1>Find a venue</h1>
            <p><Icon name="pin" />{selectedCity}</p>
          </div>
          <button type="button" className={styles.mapButton} onClick={() => setViewMode(viewMode === 'grid' ? 'map' : 'grid')} aria-label={viewMode === 'grid' ? 'Show venue map' : 'Show venue cards'}>
            <Icon name={viewMode === 'grid' ? 'map' : 'list'} />
            {viewMode === 'grid' ? 'Map' : 'List'}
          </button>
        </div>
      </header>

      <div className={`container ${styles.body}`}>
        <form className={styles.search} role="search" aria-label="Search venues" onSubmit={(event) => event.preventDefault()}>
          <Icon name="search" />
          <input type="search" aria-label="Search venue, area or sport" placeholder="Search venue or area" value={searchQuery} onChange={event => setSearchQuery(event.target.value)} enterKeyHint="search" />
          {searchQuery && <button type="button" onClick={() => setSearchQuery('')} aria-label="Clear search">×</button>}
        </form>

        <div className={styles.sports} role="group" aria-label="Filter venues by sport">
          {['All Sports', ...SPORTS.map(sport => sport.value)].map(sport => (
            <button type="button" key={sport} className={styles.chip} aria-pressed={selectedSport === sport} onClick={() => setSelectedSport(sport)}>
              {sport === 'All Sports' ? 'All' : sport}
            </button>
          ))}
        </div>

        <div className={styles.filters}>
          <label className={styles.select}>
            <Icon name="calendar" />
            <select aria-label="Booking date" value={date} onChange={event => setDate(event.target.value)}>
              <option value="">Date</option>
              {Array.from({ length: BOOKING_DAYS }, (_, offset) => {
                const day = addDays(today, offset);
                return <option key={day} value={day}>{offset === 0 ? 'Today' : new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', timeZone: 'Asia/Kolkata' }).format(new Date(day))}</option>;
              })}
            </select>
          </label>
          <label className={styles.select}>
            <Icon name="clock" />
            <select aria-label="Time of day" value={time} onChange={event => setTime(isTimeWindow(event.target.value) ? event.target.value : '')}>
              <option value="">Time</option>
              {TIME_WINDOWS.map(window => <option key={window.value} value={window.value}>{window.label}</option>)}
            </select>
          </label>
          <label className={styles.select}>
            <span aria-hidden="true">₹</span>
            <select aria-label="Maximum hourly price" value={maxPrice} onChange={event => setMaxPrice(Number(event.target.value))}>
              <option value={0}>Price</option>
              {prices.map(price => <option key={price} value={price}>≤ {rupees(price)}</option>)}
            </select>
          </label>
          <button type="button" className={styles.chip} aria-pressed={indoor} onClick={() => setIndoor(!indoor)}><Icon name="indoor" />Indoor</button>
          <details className={styles.more}>
            <summary className={styles.chip} aria-label="More filters" title="More filters"><Icon name="filters" /></summary>
            <div className={styles.morePanel}>
              <label>Area<select value={selectedArea} onChange={event => setSelectedArea(event.target.value)}>{areas.map(area => <option key={area}>{area}</option>)}</select></label>
              {amenityOptions.length > 0 && <fieldset>
                <legend>Amenities</legend>
                {amenityOptions.map(amenity => <label key={amenity}><input type="checkbox" checked={amenities.includes(amenity)} onChange={event => setAmenities(event.target.checked ? [...amenities, amenity] : amenities.filter(value => value !== amenity))} />{amenity}</label>)}
              </fieldset>}
            </div>
          </details>
        </div>

        <div className={styles.results}>
          <h2 aria-live="polite">{filtered.length} {filtered.length === 1 ? 'venue' : 'venues'}</h2>
          <label className={styles.select}>
            <select aria-label="Sort venues" value={sortBy} onChange={event => changeSort(event.target.value)}>
              {sortOptions.map(option => <option key={option.value} value={option.value}>{option.value === 'featured' ? 'Recommended' : option.label}</option>)}
            </select>
          </label>
        </div>
        {(hasFilters || locationError) && <div className={styles.feedback}>
          {hasFilters && <button type="button" onClick={clearPreferences}>Clear filters</button>}
          {checking && <span role="status">Checking open slots…</span>}
          {(date || time) && !checking && !openHours && <span role="status">Slot availability is temporarily unavailable.</span>}
          {locationError && <span role="status">{locationError}</span>}
        </div>}
        {filtered.length === 0 ? (
          <div className={styles.emptyState}>
            <h2>No venues found</h2>
            <p>Try a different area, price, day or search term.</p>
            <button className="btn btn--secondary" onClick={() => { clearPreferences(); setSelectedSport('All Sports'); setSearchQuery(''); }}>Clear search and filters</button>
          </div>
        ) : viewMode === 'map' ? <TurfMap turfs={filtered} /> : (
          <div className={styles.grid}>
            {filtered.map((turf, index) => {
              const slots = openHours?.[turf.id]?.starts.filter(slot => hasOpenSlot([slot.hour], time));
              return <DirectoryCard key={turf.id} turf={turf} eager={index < 3} date={date} today={today} slots={slots} />;
            })}
          </div>
        )}
      </div>
    </div>
  );
}

function DirectoryCard({ turf, eager, date, today, slots }: {
  turf: TurfSummary;
  eager: boolean;
  date: string;
  today: string;
  slots?: { hour: number; minute: number }[];
}) {
  const photo = turf.images[0];
  const next = slots?.[0];
  const isToday = !date || date === today;
  const count = slots?.length;
  const location = [...new Set([turf.area, turf.city].filter(Boolean))].join(', ');
  return (
    <article className={styles.card}>
      <FavouriteButton turfId={turf.id} turfName={turf.name} className={styles.save} />
      <Link href={date ? `/arenas/${turf.id}?date=${encodeURIComponent(date)}` : `/arenas/${turf.id}`} aria-label={`Book ${turf.name}`} className={styles.cardLink}>
        <div className={styles.photo}>
          {photo ? <Image src={photo} alt="" fill sizes="(max-width: 699px) 100vw, (max-width: 1059px) 50vw, 380px" loading={eager ? 'eager' : 'lazy'} unoptimized={!canOptimize(photo)} /> : <span className={styles.photoFallback}>{turf.sports[0]}</span>}
          {turf.isFeatured && <span className={styles.featured}>★ Featured</span>}
          {count !== undefined && <div className={styles.slotOverlay}>
            <span><i data-open={count > 0} />{count === 0 ? `No slots${isToday ? ' today' : ''}` : `${count} ${count === 1 ? 'slot' : 'slots'}${isToday ? ' today' : ' available'}`}</span>
            {next && <span><Icon name="calendar" />Next: {formatTime(next.hour, next.minute)}</span>}
          </div>}
        </div>
        <div className={styles.cardBody}>
          <h3>{turf.name}</h3>
          {location && <p className={styles.location}><Icon name="pin" />{location}</p>}
          {!!turf.sports.length && <div className={styles.tags}>{turf.sports.map(sport => <span key={sport}>{sport}</span>)}</div>}
          {!!turf.amenities.length && <div className={`${styles.tags} ${styles.amenities}`}>{turf.amenities.slice(0, 3).map(amenity => <span key={amenity}>{amenity}</span>)}</div>}
          <div className={styles.cardFooter}>
            <div className={styles.price}><small>From</small><strong>{rupees(turf.pricePerHour)}</strong><span>/hr</span></div>
            <span className={styles.viewSlots}>View slots <Icon name="chevron" /></span>
          </div>
        </div>
      </Link>
    </article>
  );
}

const iconPaths = {
  pin: 'M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0ZM15 10a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z',
  map: 'm3 5 6-2 6 3 6-2v15l-6 2-6-3-6 2V5ZM9 3v15M15 6v15',
  list: 'M4 6h16M4 12h16M4 18h16',
  search: 'M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0Zm-2 6 5 5',
  calendar: 'M4 5h16v16H4zM8 3v4m8-4v4M4 10h16',
  clock: 'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0Zm-10-5v5l3 2',
  indoor: 'm3 10 9-7 9 7v11H3z',
  filters: 'M3 6h18M3 12h18M3 18h18M8 4v4m8 2v4m-6 2v4',
  chevron: 'm9 5 7 7-7 7',
};

function Icon({ name }: { name: keyof typeof iconPaths }) {
  return <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={iconPaths[name]} /></svg>;
}
