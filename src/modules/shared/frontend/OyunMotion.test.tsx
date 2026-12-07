import { renderToStaticMarkup } from 'react-dom/server';
import { expect, test } from 'vitest';
import { OyunLoader, ConfirmationMark } from './OyunMotion';

test('loading communicates the pending action without the wordmark', () => {
  const html = renderToStaticMarkup(<OyunLoader compact label="Confirming booking…" />);
  expect(html).toContain('role="status"');
  expect(html).toContain('Confirming booking…');
  expect(html).not.toContain('data-oyun-wordmark');
});
test('the animated confirmation is decorative, leaving ticket status as the accessible label', () => {
  const html = renderToStaticMarkup(<ConfirmationMark />);
  expect(html).toContain('aria-hidden="true"');
  expect(html).toContain('<path');
  expect(html).not.toContain('role="alert"');
});
