/**
 * @tripwise/api — common barrel export
 *
 * Import everything from here in feature modules:
 *   import { NeonAuthGuard, UserScopeInterceptor, UserQuery, UserScopedQuery } from '../common';
 */

// Decorators
export { CurrentUser } from './decorators/current-user.decorator';
export { UserQuery } from './decorators/user-query.decorator';

// Guards
export { NeonAuthGuard } from './guards/neon-auth.guard';

// Helpers
export { UserScopedQuery } from './helpers/user-scoped-query';
export type {
  TripRow,
  BudgetAllocationRow,
  HotelRow,
  ItineraryDayRow,
  ItineraryItemRow,
  ChatMessageRow,
  CreateTripInput,
  UpsertBudgetAllocationInput,
  UpsertHotelInput,
  CreateChatMessageInput,
} from './helpers/user-scoped-query';

// Interceptors
export { UserScopeInterceptor } from './interceptors/user-scope.interceptor';

// Interfaces
export type { NeonUser, AuthenticatedRequest } from './interfaces/neon-user.interface';
