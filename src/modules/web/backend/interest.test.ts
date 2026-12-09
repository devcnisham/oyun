import { beforeEach, describe, expect, test } from 'vitest';
import { joinInterestList } from '@/modules/web/backend/interest';
import { getDb, mutate } from '@/modules/shared/database/store';

describe('launch interest list', () => {
  beforeEach(async () => {
    await mutate((db) => {
      db.interestSignups = [];
    });
  });

  test('saves a mobile number as ten digits', async () => {
    const res = await joinInterestList('+91 98765 43210');
    expect(res.ok).toBe(true);
    const list = (await getDb()).interestSignups!;
    expect(list).toHaveLength(1);
    expect(list[0]).toMatchObject({ kind: 'phone', contact: '9876543210', source: 'landing' });
    expect(list[0].id).toMatch(/^int_/);
  });

  test('saves an email in lower case', async () => {
    const res = await joinInterestList('  Player@Example.COM ');
    expect(res.ok).toBe(true);
    expect((await getDb()).interestSignups![0]).toMatchObject({ kind: 'email', contact: 'player@example.com' });
  });

  test('rejects text that is neither a mobile number nor an email', async () => {
    for (const bad of ['', '   ', 'hello', '12345', 'a@b', 'x'.repeat(300) + '@example.com']) {
      const res = await joinInterestList(bad);
      expect(res.ok, bad).toBe(false);
      expect(res.error).toBeTruthy();
    }
    expect((await getDb()).interestSignups).toHaveLength(0);
  });

  test('a repeat signup is accepted but stored once', async () => {
    await joinInterestList('9876543210');
    const again = await joinInterestList('98765 43210');
    expect(again.ok).toBe(true);
    expect((await getDb()).interestSignups).toHaveLength(1);
  });
});
