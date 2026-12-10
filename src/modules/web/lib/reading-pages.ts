// Pages people read rather than move around the app from: no tab bar and no venue search on them.
const READING_PAGES = ['/landing', '/countdown', '/about', '/faq', '/privacy', '/terms', '/list-turf', '/blog', '/news', '/guides', '/login', '/signup'];

export const isReadingPage = (path: string) => READING_PAGES.some((p) => path === p || path.startsWith(`${p}/`));
