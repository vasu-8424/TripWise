import { createNeonAuth } from '@neondatabase/auth/next/server';

/**
 * Server-side Neon Auth instance for TripWise AI.
 * Provides handler(), middleware(), and server methods (getSession, etc.)
 */
export const auth = createNeonAuth({
  baseUrl:
    process.env.NEON_AUTH_BASE_URL ||
    'https://ep-dawn-sea-b30uf8db.neonauth.c-4.ap-southeast-1.aws.neon.tech/neondb/auth',
  cookies: {
    secret:
      process.env.NEON_AUTH_COOKIE_SECRET ||
      'jfTzdvkTX/M7M5SbuNm4r+BKdF0iwSaoMYq47a/ML1s=',
    sessionDataTtl: 300,
  },
});
