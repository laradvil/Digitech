import type { RepoRequestOptions } from '@lib/shared-data-access';
import type {
  Id,
  UserPreferences,
  UserPreferencesPatch,
} from '@lib/shared-domain';

export abstract class UserPreferencesRepo {
  abstract getForCurrentUser(
    opts?: RepoRequestOptions,
  ): Promise<UserPreferences | null>;
  abstract getByUserId(
    userId: Id,
    opts?: RepoRequestOptions,
  ): Promise<UserPreferences>;
  abstract saveForCurrentUser(
    patch: UserPreferencesPatch,
  ): Promise<UserPreferences>;
  abstract resetForCurrentUser(): Promise<UserPreferences>;
}
