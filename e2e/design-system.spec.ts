import { expect, test } from '@playwright/test';
import { asPlayer, TURF, holdFirstSlot, confirmBooking } from './helpers';

test.beforeEach(async ({ page }) => {
  await asPlayer(page);
  await page.emulateMedia({ reducedMotion: 'reduce' });
});

test('desktop navigation is fixed flush to the viewport with no redundant search', async ({ page, isMobile }) => {
  test.skip(isMobile, 'desktop navigation');
  for (const path of ['/booking', '/arenas']) {
    await page.goto(path);
    const nav = page.getByRole('navigation', { name: 'Main navigation' });
    await expect(nav).toBeVisible();
    await expect(nav.getByRole('search')).toHaveCount(0);
    await expect(nav.getByRole('link', { name: /^Bookings/ })).toHaveCount(0);
    await expect(nav.getByRole('button', { name: 'Open menu' })).toBeVisible();
    await expect(nav.getByRole('link', { name: 'Partner', exact: true })).toHaveCount(0);
    await expect(nav.getByRole('link', { name: 'Offers', exact: true })).toHaveCount(0);
    await page.evaluate(() => window.scrollTo(0, 600));
    const box = await nav.boundingBox();
    expect(box?.x).toBe(0);
    expect(box?.y).toBe(0);
    expect(Math.round(box!.width)).toBe(page.viewportSize()!.width);
    expect(await nav.evaluate(el => getComputedStyle(el).position)).toBe('fixed');
  }
});

test('venue cards align their actions while keeping names close to the city', async ({ page, isMobile }) => {
  test.skip(isMobile, 'desktop context covers the full sizing matrix');
  for (const width of [320, 390, 820, 1024, 1440]) {
    await page.setViewportSize({ width, height: 1000 });
    await page.goto('/arenas');
    await page.locator('article h3').first().waitFor();
    const cards = await page.locator('article').filter({ has: page.getByRole('link', { name: /^Book / }) }).evaluateAll(els => els.map(el => {
      const title = el.querySelector('h3')!;
      const city = title.nextElementSibling!;
      const link = el.querySelector('a')!;
      const action = [...link.querySelectorAll('span')].find(span => span.textContent?.startsWith('Book now'))!;
      const rect = el.getBoundingClientRect();
      return { top: Math.round(rect.top), bottom: rect.bottom, cityGap: city.getBoundingClientRect().top - title.getBoundingClientRect().bottom, city: city.textContent, actionBottom: action.getBoundingClientRect().bottom, actionHeight: action.getBoundingClientRect().height };
    }));
    expect(cards.length).toBeGreaterThan(1);
    for (const card of cards) {
      expect(card.city).toBeTruthy(); // the venue's area, or its city
      expect(card.cityGap).toBeLessThanOrEqual(8);
      expect(card.actionHeight).toBeGreaterThanOrEqual(44);
      for (const peer of cards.filter(other => other.top === card.top)) {
        expect(Math.abs(card.actionBottom - peer.actionBottom)).toBeLessThan(2);
        expect(Math.abs(card.bottom - peer.bottom)).toBeLessThan(2);
      }
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  }
});

test('venue results keep only sport categories and can clear incoming search preferences', async ({ page, isMobile }) => {
  await page.goto('/arenas?area=Kodialbail');
  // Phones show a row of sports; wide screens keep them behind a filter button in the top bar
  await expect(page.getByRole('button', { name: isMobile ? 'All' : 'Filter by sport', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Morning', exact: true })).toHaveCount(0);
  await expect(page.getByLabel('Maximum price per hour')).toHaveCount(0);
  await page.getByRole('button', { name: 'Clear search preferences' }).click();
  await expect(page).not.toHaveURL(/[?&]area=/);
});

test('desktop footer keeps Support beside the other groups and shows the dimmed wordmark', async ({ page, isMobile }) => {
  test.skip(isMobile, 'desktop footer columns');
  await page.setViewportSize({ width: 1440, height: 1100 });
  await page.goto('/booking');
  const footer = page.locator('footer');
  await footer.scrollIntoViewIfNeeded();
  await expect.poll(async () => footer.evaluate(el => { const titles = [...el.querySelectorAll('p')]; const top = (label: string) => titles.find(p => p.textContent === label)!.getBoundingClientRect().top; return Math.abs(top('Book') - top('Support')); })).toBeLessThan(2);
  // The wordmark is drawn as one layer per letter so they can rise one at a time
  await expect(footer.locator('div[aria-hidden="true"] svg').filter({ hasText: 'OYUN' })).toBeVisible();
});

test('redesigned page groups render with no viewport overflow', async ({ page, isMobile }) => {
  test.setTimeout(180_000);
  const paths = ['/blog', '/news', '/sports', '/offers', '/events', '/guides', '/help', '/profile', '/settings', '/saved', '/bookings', '/lets-partner', '/about', '/login', `/arenas/${TURF}`, '/partner', '/partner/bookings', '/partner/pricing', '/partner/slots', '/partner/calendar', '/admin', '/admin/turfs', '/admin/users', '/admin/settings'];
  for (const path of paths) {
    const response = await page.goto(path);
    expect(response?.status(), path).toBe(200);
    await expect(page.getByRole('heading', { level: 1 }).first(), path).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), path).toBe(true);
    if (['/partner', '/admin', `/arenas/${TURF}`].includes(path)) {
      await page.screenshot({ path: test.info().outputPath(`oyun-all-pages-${path.replaceAll('/', '-').replace(/^-/, '')}-${isMobile ? 'mobile' : 'desktop'}.png`), fullPage: true });
    }
  }
});


test('home category selection filters featured venues without navigating away', async ({ page }) => {
  await page.goto('/booking');
  const category = page.getByRole('button', { name: 'Badminton', exact: true });
  await category.click();
  await expect(category).toHaveAttribute('aria-pressed', 'true');
  const featured = page.getByRole('region', { name: 'Featured', exact: true });
  await expect(featured.getByRole('link', { name: 'Book Smash Court Badminton' })).toBeVisible();
  await expect(featured.getByRole('link', { name: 'Book Perfect Pass' })).toHaveCount(0);
  await expect(featured.getByRole('link', { name: 'See all venues' })).toHaveAttribute('href', '/arenas?sport=Badminton');
  expect(new URL(page.url()).pathname).toBe('/booking');
  await category.click();
  await expect(category).toHaveAttribute('aria-pressed', 'false');
  await expect(page.getByRole('region', { name: 'Featured', exact: true }).getByRole('link', { name: 'Book Perfect Pass' })).toBeVisible();
});

test('side menu opens, traps focus and closes with Escape', async ({ page, isMobile }) => {
  // A page that keeps both the header menu and the phone tab bar
  await page.goto('/events');
  const nav = page.getByRole('navigation', { name: 'Main navigation' });
  await expect(nav.getByRole('link', { name: /^Bookings/ })).toHaveCount(0);
  const trigger = nav.getByRole('button', { name: 'Open menu' });
  await trigger.click();
  const drawer = page.getByRole('dialog', { name: /^Hey/ });
  await expect(drawer).toBeVisible();
  await expect(drawer.getByRole('link', { name: 'Your bookings', exact: false })).toBeVisible();
  await expect(drawer.getByRole('link', { name: 'Blog', exact: true })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(drawer).toHaveCount(0);
  await expect(trigger).toBeFocused();
  if (isMobile) {
    await expect(nav.getByRole('link', { name: 'Blog', exact: true })).not.toBeVisible();
    const bottom = page.getByRole('navigation', { name: 'Main', exact: true });
    const rect = await bottom.boundingBox();
    const viewport = page.viewportSize()!;
    expect(rect?.x).toBe(0);
    expect(Math.round(rect!.width)).toBe(viewport.width);
    expect(Math.round(rect!.y + rect!.height)).toBe(viewport.height);
  }
});

test('home shows a real live-slot total without duplicate venue cards', async ({ page }) => {
  await page.goto('/booking');
  const live = page.getByRole('region', { name: 'Live slot availability', exact: true });
  await expect(live.getByText(/\d+ open slots/)).toBeVisible({ timeout: 30_000 });
  await expect(live.locator('article')).toHaveCount(0);
  await expect(live.getByText('TODAY ON OYUN')).toBeVisible();
  await page.getByRole('button', { name: 'Badminton', exact: true }).click();
  await expect(live.getByText(/\d+ open slots/)).toBeVisible({ timeout: 30_000 });
});

test('Google map selects venues and the mobile search bar toggles it', async ({ page, isMobile }) => {
  await page.goto('/arenas?view=map');
  const map = page.getByRole('region', { name: 'Venues on map' });
  await expect(map.locator('iframe')).toHaveAttribute('src', /^https:\/\/www\.google\.com\/maps\/embed/);
  await map.getByRole('button', { name: 'Show Mangala Magnus on Google Maps' }).click();
  await expect(map.locator('iframe')).toHaveAttribute('title', 'Google Maps: Mangala Magnus');
  if (isMobile) { await page.getByRole('searchbox', { name: 'Search venue, area or sport' }).fill('Perfect Pass'); await page.getByRole('searchbox', { name: 'Search venue, area or sport' }).press('Enter'); }
  else await page.goto('/arenas?view=map&q=Perfect%20Pass'); // wide screens search through a popup
  await expect(map.getByRole('button', { name: /Show .* on Google Maps/ })).toHaveCount(1);
  if (isMobile) {
    const nav = page.getByRole('navigation', { name: 'Main', exact: true });
    await expect(nav).toHaveCount(0);
    const search = page.getByRole('search', { name: 'Search venues', exact: true });
    await search.getByRole('button', { name: 'Show venue cards', exact: true }).click();
    await expect(page).not.toHaveURL(/view=map/);
    await expect(nav.getByRole('link')).toHaveCount(4);
    await expect(nav.getByRole('link', { name: 'Map', exact: true })).toHaveCount(0);
    await expect(nav.getByRole('link', { name: 'Venues', exact: true })).toHaveAttribute('aria-current', 'page');
    await expect(search.getByRole('button', { name: 'Show venue map', exact: true })).toHaveCSS('color', 'rgb(29, 29, 31)');
    await expect(page).toHaveURL(/q=Perfect(?:%20|\+)Pass/);
    await search.getByRole('button', { name: 'Show venue map', exact: true }).click();
    await expect(page).toHaveURL(/view=map/);
    await expect(nav).toHaveCount(0);
  }
});

test('home keeps live slots above one compact sport row', async ({ page }) => {
  await page.goto('/booking');
  const live = page.getByRole('region', { name: 'Live slot availability' });
  const categories = page.getByRole('group', { name: 'Filter venues by sport' });
  await expect(categories.getByRole('button')).toHaveCount(4);
  expect(await live.evaluate((el) => Boolean(el.compareDocumentPosition(document.querySelector('[aria-label="Filter venues by sport"]')!) & Node.DOCUMENT_POSITION_FOLLOWING))).toBe(true);
  await expect(page.getByRole('link', { name: 'More sports', exact: true })).toHaveCount(0);
});

test('mobile daytime deals stay in a swipeable single row', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'mobile swipe layout');
  await page.goto('/booking');
  const section = page.getByRole('region', { name: 'Morning and afternoon deals' });
  const cards = section.locator('article');
  await expect(cards).toHaveCount(3);
  const boxes = await cards.evaluateAll(els => els.map(el => { const r=el.getBoundingClientRect(); return {top:r.top,left:r.left}; }));
  expect(boxes.length).toBeGreaterThan(1);
  expect(Math.abs(boxes[0].top-boxes[1].top)).toBeLessThan(2);
  expect(boxes[1].left).toBeGreaterThan(boxes[0].left);
  expect(await cards.first().evaluate(el => el.parentElement!.scrollWidth > el.parentElement!.clientWidth)).toBe(true);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test('mobile carousel dots sit inside each banner without extra controls', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'mobile banner controls');
  await page.goto('/booking');
  for (const label of ['Featured venues', 'Daytime deals']) {
    const carousel = page.locator(`[aria-roledescription="carousel"][aria-label="${label}"]`);
    const dot = carousel.getByRole('button', { name: `Show ${label.toLowerCase()} card 2` });
    await dot.scrollIntoViewIfNeeded();
    await dot.click();
    await expect(dot).toHaveAttribute('aria-current', 'true');
    const inside = await dot.evaluate(el => { const box=el.getBoundingClientRect(); const parent=el.closest('[aria-roledescription="carousel"]')!.getBoundingClientRect(); return box.top>=parent.top && box.bottom<=parent.bottom; });
    expect(inside).toBe(true);
    await expect(carousel.getByRole('button', { name: /Pause|Resume|Previous|Next/i })).toHaveCount(0);
  }
  const ad = page.getByRole('complementary', { name: 'OYUN advertisement' }).first();
  await ad.getByRole('button', { name: 'Show advertisement 2' }).click();
  await expect(ad.getByRole('button', { name: 'Show advertisement 2' })).toHaveAttribute('aria-current', 'true');
  await expect(ad.getByRole('button', { name: /Pause|Resume|Previous|Next/i })).toHaveCount(0);
});

test('desktop ad cards flank an aligned live-slot and category column', async ({ page, isMobile }) => {
  await page.goto('/booking');
  const left=page.locator('[data-ad-placement="home-desktop-left"]');
  const right=page.locator('[data-ad-placement="home-desktop-right"]');
  if(isMobile) { await expect(left).toBeHidden(); await expect(right).toBeHidden(); return; }
  await page.setViewportSize({width:1440,height:1000});
  await expect(left).toBeVisible(); await expect(right).toBeVisible();
  const aligned = await page.getByRole('region',{name:'Live slot availability'}).evaluate(el=>{const b=el.getBoundingClientRect();const c=document.querySelector('[aria-label="Filter venues by sport"]')!.getBoundingClientRect();return Math.abs(b.left-c.left)<2 && Math.abs(b.right-c.right)<2;});
  expect(aligned).toBe(true);
});

test('mobile featured banners auto-advance without arrow or playback buttons', async ({ page, isMobile }) => {
  test.skip(!isMobile,'mobile auto slide');
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/booking');
  const carousel=page.locator('[aria-roledescription="carousel"][aria-label="Featured venues"]');
  await page.bringToFront();
  await carousel.scrollIntoViewIfNeeded();
  await expect(carousel).toBeInViewport({ratio:0.8});
  await expect(carousel.getByRole('button',{name:'Show featured venues card 1'})).toHaveAttribute('aria-current','true');
  await expect(carousel.getByRole('button',{name:'Show featured venues card 2'})).toHaveAttribute('aria-current','true',{timeout:12000});
});

test('next game stays inside the live banner and moves only by manual swipe', async ({ page }) => {
  expect(await holdFirstSlot(page, 1)).toBe(true);
  await confirmBooking(page);
  await page.goto('/booking');
  const banner=page.getByRole('region',{name:'Live slot availability'});
  const next=banner.getByRole('link',{name:/Next game/});
  await expect(next).toBeVisible();
  const rail=banner.locator('[aria-label="Open slots and your next game"]');
  await rail.focus();await rail.press('ArrowRight');
  await expect(next).toBeInViewport({ratio:0.8});
  const before=await rail.evaluate(el=>el.scrollLeft);
  await page.clock.install();await page.clock.fastForward(10000);
  expect(await rail.evaluate(el=>el.scrollLeft)).toBe(before);
});

test('venue save share and map actions form one group outside the photo', async ({ page }) => {
  await page.goto(`/arenas/${TURF}`);
  const actions=page.getByRole('group',{name:'Venue actions'});
  const save=actions.getByRole('button',{name:'Save Perfect Pass',exact:true});
  await expect(save).toBeVisible();
  await expect(actions.getByRole('button',{name:'Share',exact:true})).toBeVisible();
  await expect(actions.getByRole('link',{name:'View on map'})).toBeVisible();
  await expect(page.getByText('OYUN venue',{exact:true})).toHaveCount(0);
  await expect(page.getByRole('img',{name:'Perfect Pass photo 1'}).locator('..').getByRole('button',{name:/Save|Share|Back/})).toHaveCount(0);
  await save.click();await expect(actions.getByRole('button',{name:'Remove Perfect Pass from saved venues'})).toHaveAttribute('aria-pressed','true');
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});
