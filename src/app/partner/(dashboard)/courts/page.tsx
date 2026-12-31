import Link from 'next/link';
import ActionForm from '@/modules/shared/frontend/dash/ActionForm';
import { Badge, PageHeader, dash, inr } from '@/modules/shared/frontend/dash/ui';
import { addCourtResource, deleteCourtResource, updateCourtResource } from '@/modules/partner/backend/partner-actions';
import { todaysBookings } from '@/modules/partner/database/day-plan';
import { requirePartner } from '@/modules/shared/backend/partner-auth';
import { courtsOf, hoursOf, sameCourt, spacesOf, type Court } from '@/modules/shared/lib/courts';
import { turfHours } from '@/modules/shared/lib/pricing';
import { getDb } from '@/modules/shared/database/store';
import { istNow } from '@/modules/shared/lib/time';
import styles from './courts.module.css';

const COMMON_SPORTS = ['Football', 'Box Cricket', 'Badminton', 'Pickleball', 'Cricket Nets', 'Basketball', 'Tennis', 'Table Tennis'];

function CourtFields({ court, sports, price }: { court?: Court; sports: string[]; price: number }) {
  return (
    <div className={dash.formGrid}>
      <label className={dash.field}>
        <span className={dash.label}>Court name</span>
        <input name="name" required maxLength={60} defaultValue={court?.name} placeholder="e.g. Badminton court 1" className={dash.input} />
      </label>
      <label className={dash.field}>
        <span className={dash.label}>Sport</span>
        <select name="sport" defaultValue={court?.sport ?? sports[0]} className={dash.select}>
          {sports.map((s) => <option key={s}>{s}</option>)}
        </select>
      </label>
      <label className={dash.field}>
        <span className={dash.label}>Price an hour (₹)</span>
        <input name="pricePerHour" type="number" min={50} max={20000} required defaultValue={court?.pricePerHour ?? price} className={dash.input} />
      </label>
    </div>
  );
}

export default async function PartnerCourtsPage() {
  const ctx = await requirePartner('turf');
  const { turf } = ctx;
  const db = await getDb();
  const today = todaysBookings(db, turf, istNow());
  const openHours = turfHours(turf).length;
  const sports = [...new Set([...turf.sports, ...COMMON_SPORTS])];

  if (turf.halfPitch) {
    return (
      <div className={dash.page}>
        <PageHeader title="Courts" desc="Your pitch splits into two halves. Each half can be booked on its own." />
        <div className={styles.courts}>
          {spacesOf(turf).map((s) => (
            <section key={s.value} className={styles.court}>
              <h2>{s.label}</h2>
              <p>{inr(s.pricePerHour)} an hour</p>
            </section>
          ))}
        </div>
        <p className={dash.muted}>Names and prices of the halves are set by OYUN. <Link href="/partner/profile">Contact support</Link> to change them.</p>
      </div>
    );
  }

  // One court is the whole venue, so it has no separate entry until a second one is added
  const stored = turf.resources?.find((r) => r.active);
  const courts = courtsOf(turf);
  const only: Court = { id: stored?.id ?? '', name: stored?.name ?? turf.name, sport: stored?.sport ?? turf.sports[0], pricePerHour: stored?.pricePerHour ?? turf.pricePerHour };
  const list = courts.length > 0 ? courts : [only];

  return (
    <div className={dash.page}>
      <PageHeader title="Courts" desc="Every place to play at your venue. Each court has its own bookings, blocks and price." />

      <div className={styles.courts}>
        {list.map((court) => {
          const booked = new Set(today.filter((b) => sameCourt(b.courtId, court.id)).flatMap(hoursOf)).size;
          return (
            <section key={court.id || 'only'} className={styles.court} aria-label={court.name}>
              <div className={styles.head}>
                <h2>{court.name}</h2>
                {court.sport && <Badge status="confirmed" label={court.sport} />}
              </div>
              <p><strong>{inr(court.pricePerHour)}</strong> an hour</p>
              <div className={styles.load}>
                <div><i style={{ width: `${openHours ? Math.min(100, (booked / openHours) * 100) : 0}%` }} /></div>
                <span>{booked} of {openHours} hours booked today</span>
              </div>
              {courts.length > 0 && (
                <>
                  <div className={dash.inline}>
                    <Link href={`/partner/slots?court=${encodeURIComponent(court.id)}`} className={`${dash.btn} ${dash.btnSecondary} ${dash.btnSm}`}>See slots</Link>
                    <ActionForm action={deleteCourtResource} inline confirm={`Remove ${court.name}? Its past bookings are kept.`}>
                      <input type="hidden" name="resourceId" value={court.id} />
                      <button className={`${dash.btn} ${dash.btnDanger} ${dash.btnSm}`}>Remove</button>
                    </ActionForm>
                  </div>
                  <details className={styles.edit}>
                    <summary>Edit</summary>
                    {/* A new key after saving, so the fields show what was saved */}
                    <ActionForm key={`${court.name}-${court.sport}-${court.pricePerHour}`} action={updateCourtResource}>
                      <input type="hidden" name="resourceId" value={court.id} />
                      <CourtFields court={court} sports={sports} price={turf.pricePerHour} />
                      <button className={`${dash.btn} ${dash.btnSm}`}>Save court</button>
                    </ActionForm>
                  </details>
                </>
              )}
            </section>
          );
        })}
      </div>

      <div className={dash.card}>
        <div className={dash.cardHeader}>
          <div>
            <h2 className={dash.cardTitle}>Add a court</h2>
            <p className={dash.cardDesc}>The desk can book it straight away. Players online still book the whole venue for an hour, so a court is never sold twice.</p>
          </div>
        </div>
        <ActionForm action={addCourtResource} resetOnSuccess>
          <CourtFields sports={sports} price={turf.pricePerHour} />
          <div className={dash.actions}><button className={dash.btn}>Add court</button></div>
        </ActionForm>
      </div>
    </div>
  );
}
