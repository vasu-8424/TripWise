'use client';

import { createAuthClient } from 'better-auth/react';

/**
 * Client-side Better Auth client for TripWise AI.
 * Routes auth requests through local Next.js /api/auth handler.
 */
export const authClient = createAuthClient();
