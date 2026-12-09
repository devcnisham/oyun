'use client';

import { useId, useState, type FormEvent } from 'react';
import { joinInterestList } from '@/modules/web/backend/interest';

// "Tell me when booking opens": one box for a mobile number or an email
export default function InterestForm({ className, inputClassName, buttonClassName, noteClassName }: { className?: string; inputClassName?: string; buttonClassName?: string; noteClassName?: string }) {
  const id = useId();
  const [value, setValue] = useState('');
  const [state, setState] = useState<{ kind: 'idle' | 'busy' | 'done' | 'error'; message?: string }>({ kind: 'idle' });

  async function submit(event: FormEvent) {
    event.preventDefault();
    setState({ kind: 'busy' });
    try {
      const res = await joinInterestList(value);
      if (res.ok) {
        setValue('');
        setState({ kind: 'done', message: "You're on the list. We'll message you when booking opens." });
      } else setState({ kind: 'error', message: res.error });
    } catch {
      setState({ kind: 'error', message: 'Something went wrong. Try again in a moment.' });
    }
  }

  return (
    <form className={className} onSubmit={submit} noValidate>
      <label htmlFor={id} className="sr-only">Mobile number or email</label>
      <input id={id} className={inputClassName} value={value} onChange={(e) => { setValue(e.target.value); if (state.kind !== 'busy') setState({ kind: 'idle' }); }} placeholder="Mobile number or email" autoComplete="email" inputMode="email" maxLength={120} aria-describedby={`${id}-note`} />
      <button type="submit" className={buttonClassName} disabled={state.kind === 'busy'}>{state.kind === 'busy' ? 'Saving…' : 'Notify me'}</button>
      <p id={`${id}-note`} className={noteClassName} role="status" aria-live="polite">{state.message ?? 'We only use this to tell you about the launch.'}</p>
    </form>
  );
}
