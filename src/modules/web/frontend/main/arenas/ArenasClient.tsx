'use client';

import { useState, useMemo, useEffect } from 'react';
import dynamic from 'next/dynamic';
import { useSearchParams } from 'next/navigation';
import TurfCard from '@/modules/web/frontend/TurfCard';
import BookingSearch from '@/modules/web/frontend/main/_booking/BookingSearch';
import PageSkeleton from '@/modules/shared/frontend/PageSkeleton';
import type { TurfSummary } from '@/modules/shared/database/types';
import styles from '@/app/(main)/arenas/page.module.css';
import { VENUE_SORT_OPTIONS as sortOptions } from '@/modules/web/lib/venue-search-options';
import { SPORTS, sportInfo } from '@/modules/web/lib/sports';
import { filtersToParams, matchesExtras, matchesQuery, venueText, venueCount, parseMaxPrice } from '@/modules/web/backend/search';
import { getOpenHours } from '@/modules/web/backend/availability-actions';
import { hasOpenSlot, isTimeWindow, type TimeWindow } from '@/modules/web/lib/availability';
import { istNow } from '@/modules/shared/lib/time';

// Load the map view only when requested.
const TurfMap = dynamic(() => import('@/modules/web/frontend/TurfMap'), { ssr: false, loading: () => <PageSkeleton variant="content" /> });



// The list reads its filters from the address bar in the browser, so the page itself can be prebuilt and cached.
// Re-keying on the filters that come from other pages (home search, top bar) restarts the list state when they change.
export default function ArenasClient(props: { turfs: TurfSummary[]; areaNames: string[] }) {
  const sp = useSearchParams();
  const key = ['q', 'area', 'sport', 'date', 'type', 'sort', 'view'].map((k) => sp.get(k) ?? '').join('|');
  return <ArenasList key={key} {...props} />;
}

function ArenasList({ turfs, areaNames }: { turfs: TurfSummary[]; areaNames: string[] }) {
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
    const qs = next.toString();
    window.history.replaceState(null, '', qs ? `${window.location.pathname}?${qs}` : window.location.pathname);
  }, [searchQuery, selectedArea, selectedSport, sortBy, maxPrice, amenities, date, time, viewMode]);

  // Open slots for the chosen day (today when only a time of day is chosen), fetched when the choice changes
  const today = useMemo(() => istNow().date, []);
  const queryDate = date || (time ? today : '');
  const [openSlots, setOpenSlots] = useState<{ date: string; hours: Awaited<ReturnType<typeof getOpenHours>> } | null>(null);
  useEffect(() => {
    if (!queryDate) return;
    let cancelled = false;
    getOpenHours(queryDate)
      .then((hours) => !cancelled && setOpenSlots({ date: queryDate, hours }))
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [queryDate]);
  const checking = queryDate !== '' && openSlots?.date !== queryDate;
  // An empty answer means the day is outside the booking window: show everything rather than nothing
  const openHours = !checking && openSlots && Object.keys(openSlots.hours).length > 0 ? openSlots.hours : null;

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

    result = result.filter((t) => matchesExtras(t, { maxPrice, amenities }));

    // Filter by open slots on the chosen day and time of day
    if (openHours) result = result.filter((t) => hasOpenSlot(openHours[t.id]?.hours ?? [], time));

    // Filter by search
    if (searchQuery.trim()) {
      result = result.filter((t) => matchesQuery(venueText(t), searchQuery));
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
        result.sort((a, b) => b.availableToday - a.availableToday);
        break;
      default:
        result.sort((a, b) => (b.isFeatured ? 1 : 0) - (a.isFeatured ? 1 : 0));
    }

    return result;
  }, [position, turfs, selectedCity, selectedArea, selectedSport, sortBy, searchQuery, maxPrice, amenities, openHours, time, placeType]);

  const hasSearchPreferences = selectedArea !== 'All Areas' || maxPrice > 0 || amenities.length > 0 || Boolean(date || time);


  return (
    <div className={`${styles.page} ${viewMode === 'map' ? styles.mapView : ''}`}>
      {/* Header */}
      <div className={styles.header}>
        <div className="container">
          <div className={styles.headerInner}>
            <div>

              <h1 className="sr-only">{selectedSport === 'All Sports' ? 'Sports Arenas' : selectedSport + ' Arenas'}</h1>
              {(checking || hasSearchPreferences) && <div className={styles.pageDesc}>
                {checking && <span role="status">Checking open slots…</span>}
                {hasSearchPreferences && <button type="button" className={styles.clearFilters} onClick={() => { setSelectedArea('All Areas'); setMaxPrice(0); setAmenities([]); setDate(''); setTime(''); }}>Clear search preferences</button>}
              </div>}
            </div>
          </div>

          {/* Row 1: search, sort, grid/map */}
          <div className={styles.filterBar}>
            <BookingSearch className={`${styles.ctrlBtn} ${styles.popupSearch}`} />
            <div className={styles.searchInputWrap}>
              <svg className={styles.searchIcon} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="18" height="18" aria-hidden>
                <circle cx="11" cy="11" r="8" /><path d="m21 21-4.35-4.35" strokeLinecap="round" />
              </svg>
              <input
                id="arena-search"
                type="search"
                placeholder="Search venues or sports"
                aria-label="Search venues or sports"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className={styles.searchInput}
                enterKeyHint="search"
              />
              {searchQuery && (
                <button className={styles.searchClear} onClick={() => setSearchQuery('')} aria-label="Clear search">✕</button>
              )}
            </div>

            <button type="button" className={`${styles.ctrlBtn} ${selectedSport !== 'All Sports' ? styles.ctrlActive : ''}`} popoverTarget="sport-menu" aria-label="Filter by sport" title="Sport">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                <path d="M3 5h18l-7 8v6l-4-2v-4L3 5Z" />
              </svg>
              <span className={styles.ctrlLabel}>{selectedSport === 'All Sports' ? 'Sport' : selectedSport}</span>
            </button>
            <div id="sport-menu" popover="auto" className={styles.sortMenu} role="group" aria-label="Sport">
              <p>Sport</p>
              {['All Sports', ...SPORTS.map((s) => s.value)].map((sport) => (
                <button key={sport} type="button" aria-pressed={selectedSport === sport} onClick={(e) => { setSelectedSport(sport); e.currentTarget.parentElement?.hidePopover(); }}>
                  {sport === 'All Sports' ? 'All sports' : sport}
                </button>
              ))}
            </div>

            <button type="button" className={styles.ctrlBtn} popoverTarget="sort-menu" aria-label="Sort venues" title="Sort">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                <path d="M7 4v16M3 8l4-4 4 4M17 20V4M13 16l4 4 4-4" />
              </svg>
              <span className={styles.ctrlLabel}>{sortOptions.find((o) => o.value === sortBy)?.label}</span>
            </button>
            <div id="sort-menu" popover="auto" className={styles.sortMenu} role="group" aria-label="Sort by">
              <p>Sort by</p>
              {sortOptions.map((opt) => (
                <button key={opt.value} type="button" aria-pressed={sortBy === opt.value} onClick={(e) => { setSortBy(opt.value); e.currentTarget.parentElement?.hidePopover(); }}>
                  {opt.label}
                </button>
              ))}
            </div>

            <button
              className={styles.ctrlBtn}
              onClick={() => setViewMode(viewMode === 'grid' ? 'map' : 'grid')}
              aria-label={viewMode === 'grid' ? 'Show map' : 'Show list'}
              title={viewMode === 'grid' ? 'Map' : 'List'}
            >
              {viewMode === 'grid' ? (
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden><polygon points="3 6 9 3 15 6 21 3 21 18 15 21 9 18 3 21" /><line x1="9" y1="3" x2="9" y2="18" /><line x1="15" y1="6" x2="15" y2="21" /></svg>
              ) : (
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden><rect x="3" y="3" width="7" height="7" /><rect x="14" y="3" width="7" height="7" /><rect x="14" y="14" width="7" height="7" /><rect x="3" y="14" width="7" height="7" /></svg>
              )}
              <span className={styles.ctrlLabel}>{viewMode === 'grid' ? 'Map' : 'List'}</span>
            </button>
          </div>

        </div>
      </div>

      {viewMode === 'grid' && <div className={`container ${styles.mobileFilters}`}>
        <div className={styles.sportRail} role="group" aria-label="Filter venues by sport">{['All Sports', ...SPORTS.map(s => s.value)].map(s => <button type="button" key={s} aria-pressed={selectedSport === s} onClick={() => setSelectedSport(s)}>{s === 'All Sports' ? 'All' : s}</button>)}</div>
        <div className={styles.mobileSort}><strong>{venueCount(filtered.length)}</strong><div>
          <button type="button" aria-pressed={sortBy === 'nearest'} onClick={() => { if (!navigator.geolocation) { setLocationError('Location is unavailable in this browser.'); return; } navigator.geolocation.getCurrentPosition(p => { if (!turfs.some(t => typeof t.lat === 'number' && typeof t.lng === 'number')) { setLocationError('Venue coordinates are not available yet.'); return; } setPosition({lat:p.coords.latitude,lng:p.coords.longitude}); setSortBy('nearest'); setLocationError(''); }, () => setLocationError('Allow location access to sort nearby venues.'), { timeout: 10000 }); }}>Nearest</button>
          <button type="button" aria-pressed={sortBy === 'rating'} onClick={() => setSortBy('rating')}>Top rated</button>
          <button type="button" aria-pressed={sortBy === 'price-low'} onClick={() => setSortBy('price-low')}>Price</button>
        </div></div>{locationError && <p role="status" className={styles.locationError}>{locationError}</p>}
      </div>}

      <div className={`container ${styles.body}`}>
        {viewMode === 'grid' && <h2 className={styles.countTitle}>{venueCount(filtered.length)}{selectedSport !== 'All Sports' && ` for ${selectedSport.toLowerCase()}`} in {selectedCity}</h2>}
        {/* Grid */}
        <div className={styles.main}>
          {filtered.length === 0 ? (
            <div className={styles.emptyState}>
              <div className={styles.emptyIcon}></div>
              <h2 className={styles.emptyTitle}>No venues found</h2>
              <p className={styles.emptyDesc}>Try a different area, price, day or search term.</p>
              <button className="btn btn--secondary" onClick={() => { setSelectedArea('All Areas'); setSelectedSport('All Sports'); setMaxPrice(0); setAmenities([]); setDate(''); setTime(''); setSearchQuery(''); }}>
                Clear Filters
              </button>
            </div>
          ) : viewMode === 'map' ? (
            <div className={styles.mapContainer}>
              <TurfMap turfs={filtered} />
            </div>
          ) : (
            <>
            <h2 className="sr-only">{venueCount(filtered.length)} found</h2>
            <div className={styles.grid}>
              {filtered.map((turf, i) => (
                // Above-the-fold cards paint at once: a fade-in starts at opacity 0 and would hold back the LCP image
                <div key={turf.id}>
                  <TurfCard turf={turf} eager={i < 4} date={date || undefined} />
                </div>
              ))}
            </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
