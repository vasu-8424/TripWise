import type { NextRequest } from 'next/server';
import { NextResponse } from 'next/server';
import { auth } from '@/lib/auth/server';

/**
 * Route protection middleware using Neon Auth.
 * In development, allows guest preview if allow_guest cookie is set or bypass header.
 */
const neonAuthMiddleware = auth.middleware({
  loginUrl: '/login',
});

export default function middleware(req: NextRequest) {
  if (
    process.env.NODE_ENV !== 'production' &&
    (req.cookies.get('allow_guest')?.value === 'true' || req.nextUrl.searchParams.get('guest') === 'true')
  ) {
    const res = NextResponse.next();
    res.cookies.set('allow_guest', 'true', { path: '/' });
    return res;
  }
  return neonAuthMiddleware(req);
}

export const config = {
  matcher: ['/dashboard/:path*'],
};

