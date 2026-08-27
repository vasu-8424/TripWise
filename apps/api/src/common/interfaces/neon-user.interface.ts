/**
 * Neon Auth JWT claims shape.
 * Populated from the Bearer token verified by NeonAuthGuard.
 *
 * The `id` field maps to the JWT `sub` claim (Neon Auth user subject).
 * All fields other than `id` may be absent if the user hasn't completed
 * profile setup — treat them as optional.
 */
export interface NeonUser {
  /** Neon Auth user ID — the JWT `sub` claim. Matches `users.id` in the DB. */
  id: string;
  email: string;
  name?: string;
  avatarUrl?: string;
}

/**
 * Augment Express Request so TypeScript knows about req.user and req.userQuery.
 * Placed here so both the guard and the interceptor share the same type.
 */
export interface AuthenticatedRequest extends Request {
  user: NeonUser;
  // userQuery is attached by UserScopeInterceptor — typed in user-scoped-query.ts
  // to avoid a circular import we leave it as unknown here
  userQuery?: unknown;
}
