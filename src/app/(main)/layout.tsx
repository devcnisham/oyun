import PublicSearchProvider from '@/modules/web/frontend/PublicSearchProvider';
import { getSearchIndex } from '@/modules/web/backend/search-actions';
import Navbar from "@/modules/web/frontend/Navbar";
import AppBar from "@/modules/web/frontend/AppBar";
import Footer from "@/modules/web/frontend/Footer";
import { getSettings, getSiteContent } from "@/modules/web/database/queries";

export default async function MainLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const [site, settings, searchEntries] = await Promise.all([getSiteContent(), getSettings(), getSearchIndex()]);
  return (
    <PublicSearchProvider entries={searchEntries}><div className="playerRoot">
      {site.announcementActive && site.announcement && (
        <div
          role="status"
          className="noPrint"
          style={{ background: "var(--bg-inverse)", color: "#fff", textAlign: "center", fontSize: 14, fontWeight: 600, padding: "10px 16px" }}
        >
          {site.announcement}
        </div>
      )}
      <a href="#main" className="skipLink">Skip to main content</a>
      <Navbar />
      <AppBar />
      <main id="main" tabIndex={-1} className="appMain">{children}</main>
      <Footer supportEmail={settings.supportEmail} />
    </div></PublicSearchProvider>
  );
}
