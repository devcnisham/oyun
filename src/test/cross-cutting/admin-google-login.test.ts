import { beforeEach, describe, expect, it, vi } from 'vitest';
import { GET } from '@/app/api/admin/sso/route';

const { auth, currentUser, createSession } = vi.hoisted(() => ({
  auth: vi.fn(),
  currentUser: vi.fn(),
  createSession: vi.fn(),
}));
vi.mock('@clerk/nextjs/server', () => ({ auth, currentUser }));
vi.mock('@/modules/shared/backend/session', () => ({ createSession }));
vi.mock('@/modules/shared/lib/clerk', () => ({ clerkEnabled: true }));

const email = 'devc.nisham@gmail.com';
const request = new Request('https://admin.oyun.co.in/api/admin/sso');
const user = {
  primaryEmailAddressId: 'email',
  emailAddresses: [{ id: 'email', emailAddress: email, verification: { status: 'verified' } }],
  externalAccounts: [{ provider: 'google', emailAddress: email, verification: { status: 'verified' } }],
};

describe('admin Google sign-in', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    auth.mockResolvedValue({ userId: 'user', sessionStatus: 'active' });
    currentUser.mockResolvedValue(user);
  });

  it('starts an admin session for the authorized verified Google account', async () => {
    const response = await GET(request);
    expect(response.headers.get('location')).toBe('https://admin.oyun.co.in/admin');
    expect(createSession).toHaveBeenCalledExactlyOnceWith('admin', 'admin');
  });

  it.each([
    { ...user, externalAccounts: [] },
    { ...user, externalAccounts: [{ ...user.externalAccounts[0], provider: 'apple' }] },
    { ...user, externalAccounts: [{ ...user.externalAccounts[0], emailAddress: 'other@gmail.com' }] },
    { ...user, emailAddresses: [{ ...user.emailAddresses[0], verification: { status: 'unverified' } }] },
  ])('denies mismatched or unverified identity %#', async identity => {
    currentUser.mockResolvedValue(identity);
    expect((await GET(request)).headers.get('location')).toContain('/admin/login?google=denied');
    expect(createSession).not.toHaveBeenCalled();
  });

  it.each([{ userId: null }, { userId: 'user', sessionStatus: 'pending' }, {
    userId: 'user', sessionStatus: 'active', actor: { sub: 'actor' },
  }])('denies inactive or impersonated sessions %#', async session => {
    auth.mockResolvedValue(session);
    await GET(request);
    expect(currentUser).not.toHaveBeenCalled();
    expect(createSession).not.toHaveBeenCalled();
  });
});
