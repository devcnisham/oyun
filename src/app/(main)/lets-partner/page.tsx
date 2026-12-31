'use client';

import { useRef, useState } from 'react';
import { OyunLoader } from '@/modules/shared/frontend/OyunMotion';
import Link from 'next/link';
import { submitApplication } from '@/modules/web/backend/booking-actions';
import { STEP_FIELDS, validateApplication, weekendEveningRate, type FieldErrors } from '@/modules/web/lib/validation/application';
import PartnerBenefits from '@/modules/web/frontend/main/list-turf/PartnerBenefits';
import ListingSubmitted from '@/modules/web/frontend/main/list-turf/ListingSubmitted';
import { amenitiesOptions, EMPTY_FORM, mangaloreAreas, type ListingForm } from '@/modules/web/frontend/main/list-turf/listing-options';
import { SPORTS } from '@/modules/web/lib/sports';
import { venueOptionsFor } from '@/modules/web/lib/venue-application-options';
import styles from './page.module.css';

export default function ListTurfPage() {
  const popup = useRef<HTMLDialogElement>(null);
  const [step, setStep] = useState(1);
  const [submitted, setSubmitted] = useState(false);
  const [refId, setRefId] = useState('');
  const [submitError, setSubmitError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [selectedAmenities, setSelectedAmenities] = useState<string[]>([]);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [startedAt] = useState(() => Date.now());
  const [website, setWebsite] = useState('');
  const [otherWhatsapp, setOtherWhatsapp] = useState(false);
  const [formData, setFormData] = useState<ListingForm>(EMPTY_FORM);
  const [otherArea, setOtherArea] = useState('');
  const heading = useRef<HTMLHeadingElement>(null);

  const venueOptions = venueOptionsFor(formData.sport);

  const handleSportChange = (event: React.ChangeEvent<HTMLSelectElement>) => {
    setFormData({ ...formData, sport: event.target.value, size: '', surface: '' });
    setErrors({ ...errors, sport: undefined, size: undefined, surface: undefined });
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
    if (errors[e.target.name as keyof FieldErrors]) setErrors({ ...errors, [e.target.name]: undefined });
  };

  // What is checked and sent: an area typed under "Other" replaces the word "Other"
  const answers = { ...formData, area: formData.area === 'Other' ? otherArea.trim() : formData.area };

  // Each message sits under its field; the first field with a problem gets the focus
  const showErrors = (found: FieldErrors) => {
    setErrors(found);
    const first = Object.keys(found)[0];
    requestAnimationFrame(() => document.querySelector<HTMLElement>(`#list-form [data-field="${first}"]`)?.focus());
  };
  const field = (name: keyof FieldErrors) => ({ 'data-field': name, 'aria-invalid': errors[name] ? true : undefined, 'aria-describedby': errors[name] ? `${name}-error` : undefined });
  const problem = (name: keyof FieldErrors) => errors[name] && <p id={`${name}-error`} className={styles.fieldError}>{errors[name]}</p>;

  // A new step starts at its top, and its heading is read out
  const goTo = (next: number) => {
    setErrors({});
    setSubmitError('');
    setStep(next);
    requestAnimationFrame(() => {
      popup.current?.scrollTo({ top: 0 });
      heading.current?.focus({ preventScroll: true });
    });
  };

  const nextStep = () => {
    const found = validateApplication(answers, [step]);
    if (Object.keys(found).length) return showErrors(found);
    goTo(step + 1);
  };

  const toggleAmenity = (a: string) => {
    setSelectedAmenities((prev) =>
      prev.includes(a) ? prev.filter((x) => x !== a) : [...prev, a]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    // Return on the keyboard moves on; only the last step sends the application
    if (step < 4) return nextStep();
    if (submitting) return;
    setSubmitError('');
    const found = validateApplication(answers);
    if (Object.keys(found).length) {
      const firstStep = [1, 2, 3, 4].find((n) => STEP_FIELDS[n].some((f) => found[f])) ?? step;
      goTo(firstStep);
      requestAnimationFrame(() => showErrors(found));
      return;
    }
    setSubmitting(true);
    try {
      const res = await submitApplication({ ...answers, amenities: selectedAmenities, website, elapsedMs: Date.now() - startedAt });
      if (res.fieldErrors) showErrors(res.fieldErrors);
      if (res.id) {
        setRefId(res.id);
        setSubmitted(true);
      } else {
        setSubmitError(res.error ?? 'Could not submit your listing. Please try again.');
      }
    } catch {
      setSubmitError('Could not submit your listing. Check your connection and try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const steps = ['Your details', 'Your venue', 'Your rates', 'Finish'];
  const saturdayNight = weekendEveningRate(formData);

  if (submitted) {
    return (
      <ListingSubmitted
        form={formData}
        refId={refId}
        onAnother={() => {
          setSubmitted(false);
          setStep(1);
          setFormData(EMPTY_FORM);
          setSelectedAmenities([]);
          setOtherWhatsapp(false);
          setOtherArea('');
        }}
      />
    );
  }

  return (
    <div className={styles.page} data-partner-page>
      <div id="list-form" style={{ scrollMarginTop: '80px' }}>
        {/* Sits in the top bar, over the header */}
        <p className={styles.signIn}><span>Already a partner? </span><Link href="/partner/login">Log in</Link></p>
        <header className={styles.intro}>
          <h1>Partner</h1>
          <p className={styles.lead}>Put your venue on <span>OYUN.</span></p>
          <button type="button" className={styles.openForm} onClick={() => popup.current?.showModal()} aria-haspopup="dialog">Become a partner</button>
          <a className={styles.more} href="#benefits">See what you get ↓</a>
        </header>

      <dialog ref={popup} className={styles.popup} aria-label="Partner application">
      <div className={styles.body}>
        <div className={styles.formWrap}>
          {/* Stays in reach while the longer steps scroll */}
          <div className={styles.popupHead}>
            <h2 ref={heading} tabIndex={-1}><span className={styles.spoken}>Step {step} of 4: </span>{steps[step - 1]}</h2>
            <button type="button" className={styles.close} onClick={() => popup.current?.close()} aria-label="Close form">✕</button>
          </div>
          {/* Step indicator */}
          <div className={styles.stepper} aria-hidden="true">
            {steps.map((s, i) => (
              <div key={s} className={`${styles.stepItem} ${i + 1 === step ? styles.stepActive : ''} ${i + 1 < step ? styles.stepDone : ''}`}>
                <div className={styles.stepDot}>
                  {i + 1 < step ? '✓' : i + 1}
                </div>
                <div className={styles.stepLabel}>{s}</div>
                {i < steps.length - 1 && <div className={`${styles.stepLine} ${i + 1 < step ? styles.stepLineDone : ''}`} />}
              </div>
            ))}
          </div>

          <form onSubmit={handleSubmit} className={styles.form} noValidate>
            {/* Step 1: Owner Info */}
            {step === 1 && (
              <div className={`${styles.stepContent} animate-fadeInUp`}>
                <div className={styles.fieldGroup}>
                  <div className={styles.field}>
                    <label className={styles.label} htmlFor="ownerName">Full Name *</label>
                    <input {...field('ownerName')}
                      id="ownerName"
                      name="ownerName"
                      type="text"
                      required
                      placeholder="e.g. Rohan Shetty"
                      className={styles.input}
                      value={formData.ownerName}
                      onChange={handleChange}
                    />
                  {problem('ownerName')}
                  </div>
                  <div className={styles.field}>
                    <label className={styles.label} htmlFor="ownerPhone">Mobile Number *</label>
                    <input {...field('ownerPhone')}
                      id="ownerPhone"
                      name="ownerPhone"
                      type="tel"
                      required
                      inputMode="numeric"
                      autoComplete="tel"
                      placeholder="+91 98765 43210"
                      className={styles.input}
                      value={formData.ownerPhone}
                      onChange={handleChange}
                    />
                  {problem('ownerPhone')}
                  </div>
                </div>

                <div className={styles.field}>
                  <label className={styles.label} htmlFor="ownerEmail">Email Address * <span className={styles.hint}>(your partner login)</span></label>
                  <input {...field('ownerEmail')}
                    id="ownerEmail"
                    name="ownerEmail"
                    type="email"
                    required
                    autoComplete="email"
                    placeholder="you@example.com"
                    className={styles.input}
                    value={formData.ownerEmail}
                    onChange={handleChange}
                  />
                  {problem('ownerEmail')}
                </div>

                <label className={styles.check}>
                  <input
                    type="checkbox"
                    checked={otherWhatsapp}
                    onChange={(e) => {
                      setOtherWhatsapp(e.target.checked);
                      if (!e.target.checked) setFormData({ ...formData, whatsapp: '' });
                    }}
                  />
                  My WhatsApp number is different
                </label>

                {otherWhatsapp && (
                  <div className={styles.field}>
                    <label className={styles.label} htmlFor="whatsapp">WhatsApp Number</label>
                    <input {...field('whatsapp')}
                      id="whatsapp"
                      name="whatsapp"
                      type="tel"
                      inputMode="numeric"
                      autoComplete="tel"
                      placeholder="+91 98765 43210"
                      className={styles.input}
                      value={formData.whatsapp}
                      onChange={handleChange}
                    />
                  {problem('whatsapp')}
                  </div>
                )}
              </div>
            )}

            {/* Step 2: Turf Details */}
            {step === 2 && (
              <div className={`${styles.stepContent} animate-fadeInUp`}>
                <div className={styles.field}>
                  <label className={styles.label} htmlFor="turfName">Venue Name *</label>
                  <input {...field('turfName')} id="turfName" name="turfName" type="text" required placeholder="e.g. Arena Central" className={styles.input} value={formData.turfName} onChange={handleChange} />
                  {problem('turfName')}
                </div>

                <div className={styles.field}>
                  <label className={styles.label} htmlFor="sport">Sport *</label>
                  <select {...field('sport')} id="sport" name="sport" required className={styles.select} value={formData.sport} onChange={handleSportChange}>
                    {SPORTS.map((sport) => <option key={sport.value} value={sport.value}>{sport.label}</option>)}
                  </select>
                  <p className={styles.fieldHint}>More than one court or sport? Tell us on the last step.</p>
                  {problem('sport')}
                </div>

                <div className={styles.fieldGroup}>
                  <div className={styles.field}>
                    <label className={styles.label} htmlFor="area">Area / Locality *</label>
                    <select {...(formData.area === 'Other' ? {} : field('area'))} id="area" name="area" required className={styles.select} value={formData.area} onChange={handleChange}>
                      <option value="">Select area</option>
                      {mangaloreAreas.map((a) => <option key={a} value={a}>{a}</option>)}
                    </select>
                    {formData.area === 'Other' && (
                      <input {...field('area')} type="text" required maxLength={60} aria-label="Which area?" placeholder="Which area?" className={`${styles.input} ${styles.otherArea}`} value={otherArea} onChange={(e) => { setOtherArea(e.target.value); setErrors({ ...errors, area: undefined }); }} />
                    )}
                  {problem('area')}
                  </div>
                  <div className={styles.field}>
                    <label className={styles.label} htmlFor="size">Venue Format *</label>
                    <select {...field('size')} id="size" name="size" required className={styles.select} value={formData.size} onChange={handleChange}>
                      <option value="">Select format</option>
                      {venueOptions?.formats.map((s) => <option key={s} value={s}>{s}</option>)}
                    </select>
                  {problem('size')}
                  </div>
                </div>

                <div className={styles.field}>
                  <label className={styles.label} htmlFor="address">Full Address *</label>
                  <input {...field('address')} id="address" name="address" type="text" required placeholder="Street, landmark, area, city" className={styles.input} value={formData.address} onChange={handleChange} />
                  {problem('address')}
                </div>

                <div className={styles.field}>
                  <label className={styles.label} htmlFor="surface">Surface Type *</label>
                  <select {...field('surface')} id="surface" name="surface" required className={styles.select} value={formData.surface} onChange={handleChange}>
                    <option value="">Select surface</option>
                    {venueOptions?.surfaces.map((s) => <option key={s} value={s}>{s}</option>)}
                  </select>
                  {problem('surface')}
                </div>

                <div className={styles.fieldGroup}>
                  <div className={styles.field}>
                    <label className={styles.label} htmlFor="openTime">Opening Time *</label>
                    <input {...field('openTime')} id="openTime" name="openTime" type="time" required className={styles.input} value={formData.openTime} onChange={handleChange} />
                  {problem('openTime')}
                  </div>
                  <div className={styles.field}>
                    <label className={styles.label} htmlFor="closeTime">Closing Time *</label>
                    <input {...field('closeTime')} id="closeTime" name="closeTime" type="time" required className={styles.input} value={formData.closeTime} onChange={handleChange} />
                  {problem('closeTime')}
                  </div>
                <p className={`${styles.fieldHint} ${styles.hoursHint}`}>Whole hours only. If you close after midnight, choose 12:00 AM for now.</p>
                </div>

                <div className={styles.field} role="group" aria-labelledby="amenities-label">
                  <p id="amenities-label" className={styles.label}>Amenities <span className={styles.hint}>(tap all you have)</span></p>
                  <div className={styles.amenitiesGrid}>
                    {amenitiesOptions.map((a) => (
                      <button
                        key={a}
                        type="button"
                        id={`amenity-${a.replace(/\s/g,'-').toLowerCase()}`}
                        className={`${styles.amenityToggle} ${selectedAmenities.includes(a) ? styles.amenityToggleActive : ''}`}
                        aria-pressed={selectedAmenities.includes(a)}
                        onClick={() => toggleAmenity(a)}
                      >
                        {selectedAmenities.includes(a) && <span aria-hidden="true">✓ </span>}{a}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* Step 3: Pricing */}
            {step === 3 && (
              <div className={`${styles.stepContent} animate-fadeInUp`}>
                <div className={styles.pricingCards}>
                  <div className={styles.pricingCard}>
                    <div className={styles.pricingCardIcon}></div>
                    <div className={styles.field}>
                      <label className={styles.label} htmlFor="weekdayPrice">Weekday Rate (₹/hr) *</label>
                      <div className={styles.priceInputWrap}>
                        <span className={styles.pricePrefix}>₹</span>
                        <input {...field('weekdayPrice')} id="weekdayPrice" name="weekdayPrice" type="number" inputMode="numeric" required min="100" placeholder="700" className={`${styles.input} ${styles.priceInput}`} value={formData.weekdayPrice} onChange={handleChange} />
                      </div>
                  {problem('weekdayPrice')}
                      <p className={styles.fieldHint}>Monday to Friday, before 5 PM. From ₹100 to ₹20,000.</p>
                    </div>
                  </div>
                  <div className={styles.pricingCard}>
                    <div className={styles.pricingCardIcon}></div>
                    <div className={styles.field}>
                      <label className={styles.label} htmlFor="eveningPrice">Evening Rate (₹/hr) *</label>
                      <div className={styles.priceInputWrap}>
                        <span className={styles.pricePrefix}>₹</span>
                        <input {...field('eveningPrice')} id="eveningPrice" name="eveningPrice" type="number" inputMode="numeric" required min="100" placeholder="1000" className={`${styles.input} ${styles.priceInput}`} value={formData.eveningPrice} onChange={handleChange} />
                      </div>
                  {problem('eveningPrice')}
                      <p className={styles.fieldHint}>5 PM until you close</p>
                    </div>
                  </div>
                  <div className={styles.pricingCard}>
                    <div className={styles.pricingCardIcon}></div>
                    <div className={styles.field}>
                      <label className={styles.label} htmlFor="weekendPrice">Weekend Rate (₹/hr) *</label>
                      <div className={styles.priceInputWrap}>
                        <span className={styles.pricePrefix}>₹</span>
                        <input {...field('weekendPrice')} id="weekendPrice" name="weekendPrice" type="number" inputMode="numeric" required min="100" placeholder="1200" className={`${styles.input} ${styles.priceInput}`} value={formData.weekendPrice} onChange={handleChange} />
                      </div>
                  {problem('weekendPrice')}
                      <p className={styles.fieldHint}>Saturday and Sunday, before 5 PM</p>
                    </div>
                  </div>
                </div>

                <div className={styles.pricingNote}>
                  {saturdayNight ? <>On Saturday and Sunday evenings both increases apply, so players see <strong>₹{saturdayNight.toLocaleString('en-IN')}</strong>. </> : null}
                  You can change every rate later in your dashboard.
                </div>
              </div>
            )}

            {/* Step 4: Description */}
            {step === 4 && (
              <div className={`${styles.stepContent} animate-fadeInUp`}>
                <div className={styles.field}>
                  <label className={styles.label} htmlFor="description">Venue Description *</label>
                  <textarea {...field('description')}
                    id="description"
                    name="description"
                    required
                    rows={5}
                    maxLength={1000}
                    placeholder="What should players know? Lights, parking, how many courts, how to find the gate."
                    className={styles.textarea}
                    value={formData.description}
                    onChange={handleChange}
                  />
                  {problem('description')}
                  <p className={styles.fieldHint}>{formData.description.trim().length < 20 ? 'At least 20 characters. One or two sentences is enough.' : `${formData.description.length} of 1,000 characters`}</p>
                </div>

                {/* Review summary */}
                <div className={styles.reviewCard}>
                  <h3 className={styles.reviewTitle}>Check your listing</h3>
                  <div className={styles.reviewGrid}>
                    <div className={styles.reviewItem}><span className={styles.reviewLabel}>Name</span><span className={styles.reviewValue}>{formData.turfName || '—'}</span></div>
                    <div className={styles.reviewItem}><span className={styles.reviewLabel}>Area</span><span className={styles.reviewValue}>{answers.area || '—'}</span></div>
                    <div className={styles.reviewItem}><span className={styles.reviewLabel}>Sport</span><span className={styles.reviewValue}>{formData.sport}</span></div>
                    <div className={styles.reviewItem}><span className={styles.reviewLabel}>Format</span><span className={styles.reviewValue}>{formData.size || '—'}</span></div>
                    <div className={styles.reviewItem}><span className={styles.reviewLabel}>Surface</span><span className={styles.reviewValue}>{formData.surface || '—'}</span></div>
                    <div className={styles.reviewItem}><span className={styles.reviewLabel}>Weekday</span><span className={styles.reviewValue}>{formData.weekdayPrice ? `₹${formData.weekdayPrice}/hr` : '—'}</span></div>
                    <div className={styles.reviewItem}><span className={styles.reviewLabel}>Evening</span><span className={styles.reviewValue}>{formData.eveningPrice ? `₹${formData.eveningPrice}/hr` : '—'}</span></div>
                    <div className={styles.reviewItem}><span className={styles.reviewLabel}>Weekend</span><span className={styles.reviewValue}>{formData.weekendPrice ? `₹${formData.weekendPrice}/hr` : '—'}</span></div>
                    <div className={styles.reviewItem}><span className={styles.reviewLabel}>Hours</span><span className={styles.reviewValue}>{formData.openTime} – {formData.closeTime}</span></div>
                    <div className={styles.reviewItem}><span className={styles.reviewLabel}>Amenities</span><span className={styles.reviewValue}>{selectedAmenities.length > 0 ? selectedAmenities.slice(0,3).join(', ') + (selectedAmenities.length > 3 ? ` +${selectedAmenities.length - 3}` : '') : '—'}</span></div>
                  </div>
                </div>
              </div>
            )}

            {submitError && (
              <p role="alert" className={styles.errorSummary}>{submitError}</p>
            )}

            {Object.values(errors).some(Boolean) && (
              <div className={styles.errorSummary} role="alert">
                <strong>Please check these fields:</strong> {Object.values(errors).filter(Boolean).join('. ')}.
              </div>
            )}

            {/* Spam trap: hidden from people and screen readers */}
            <div className={styles.trap} aria-hidden="true">
              <label htmlFor="website">Website</label>
              <input id="website" name="website" tabIndex={-1} autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} />
            </div>

            {step === 4 && (
              <p className={styles.privacy}>We use these details to review your listing and contact you. See our <Link href="/privacy" target="_blank">privacy policy</Link> and <Link href="/terms" target="_blank">terms</Link>.</p>
            )}

            {/* Navigation */}
            <div className={styles.stepNav}>
              {step > 1 && (
                <button type="button" className="btn btn--ghost" onClick={() => goTo(step - 1)} id="form-prev">
                  Previous
                </button>
              )}
              {step < 4 ? (
                // Keys keep these two buttons apart: as one element, a click on Continue also pressed Submit
                <button key="next" type="submit" className={`btn btn--primary ${styles.nextBtn}`} id="form-next">
                  Continue
                </button>
              ) : (
                <button key="submit" type="submit" className={`btn btn--primary ${styles.nextBtn}`} id="form-submit" disabled={submitting}>
                  {submitting ? <OyunLoader compact label="Submitting…" /> : 'Submit listing'}
                </button>
              )}
            </div>
          </form>
          </div>
        </div>
      </dialog>

      <PartnerBenefits onApply={() => popup.current?.showModal()} />
      </div>
    </div>
  );
}
