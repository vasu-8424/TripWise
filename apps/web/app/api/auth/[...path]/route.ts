import { auth } from '@/lib/auth/server';

/**
 * Next.js API route handler for Neon Auth.
 * Note: Directory name MUST be [...path] so params.path is available to the handler.
 */
export const { GET, POST } = auth.handler();
