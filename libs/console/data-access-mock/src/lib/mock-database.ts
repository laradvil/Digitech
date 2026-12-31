import { InjectionToken } from '@angular/core';
import { parseOrThrowRepoError, RepoError } from '@console/data-access';
import {
  type ConsolePermissionInput,
  createUserRoleAssignmentSeed,
  resolveTransactionReportScope,
} from '@console/domain';
import type {
  AccessAuditEvent,
  AccessGrant,
  AccessPermission,
  AccessRole,
  ActivationProofMetadata,
  AddProduct,
  AddProductCategory,
  ColorPreset,
  CreateOrder,
  Id,
  ImagePreset,
  ImagePresetInput,
  ImagePresetTagsInput,
  ImageTag,
  ImageTagColorInput,
  ImageTagInput,
  Order,
  OrderableProductSearch,
  OrderQuery,
  OrderStats,
  Paginated,
  PaginatedImagePresets,
  PaginatedOrder,
  PaginatedProduct,
  PatchProduct,
  PatchProductCategory,
  Payment,
  PaymentCompletion,
  PaymentRequest,
  PasswordCredentialMetadata,
  PosIcon,
  Product,
  ProductCategory,
  ProductCategoryQuery,
  ProductQuery,
  ProductStats,
  Query,
  Receipt,
  RecordAccessAuditInput,
  Transaction,
  TransactionHistory,
  TransactionReportQueryInput,
  TransactionReportResult,
  UpdateOrdersStatus,
  User,
  UserPreferences,
  UserRoleAssignment,
  Workspace,
  WorkspaceId,
  WorkspacePosIcon,
} from '@console/domain';
import {
  AccessAuditEventSchema,
  ActivationProofMetadataSchema,
  AccessGrantSchema,
  AccessRoleSchema,
  DEFAULT_WORKSPACE_ID,
  IdSchema,
  ImagePresetSchema,
  ImageTagSchema,
  OrderSchema,
  PASSWORD_COOLDOWN_MINUTES,
  PASSWORD_MAX_FAILED_ATTEMPTS,
  parseQrisPayload,
  PaymentCompletionSchema,
  PaymentRequestSchema,
  PaymentSchema,
  PasswordCredentialMetadataSchema,
  ProductCategorySchema,
  ProductSchema,
  ReceiptSchema,
  RecordAccessAuditInputSchema,
  summarizeTransactionReportRows,
  summarizeTransactionReportRowsByCashier,
  toCanceledOrderReportRow,
  toTransactionReportRow,
  TransactionHistorySchema,
  TransactionReportQuerySchema,
  TransactionReportResultSchema,
  TransactionSchema,
  UserRoleAssignmentSchema,
  UserSchema,
  UserPreferencesSchema,
  WorkspacePosIconSchema,
  WorkspaceSchema,
} from '@console/domain';
import { ObjectUtil } from '@shared/utils';

import { MockAccessControlCollection } from './collections/access-control.collection';
import { MockImageTagsCollection } from './collections/image-tags.collection';
import { MockDataStoreContext } from './collections/mock-data-store-context';
import { MockOrdersCollection } from './collections/orders.collection';
import { MockPresetsCollection } from './collections/presets.collection';
import { MockProductCategoriesCollection } from './collections/product-categories.collection';
import { MockProductsCollection } from './collections/products.collection';
import type { Seed } from './seeds';

export const MOCK_DATABASE = new InjectionToken<MockDatabase>('MOCK_DB');

const DEFAULT_STORAGE_KEY = 'console.mockDb.v1';
const CashOrderIdsSchema = IdSchema.array().min(1);

export interface MockDatabaseOptions {
  readonly clock?: () => Date;
  readonly persistDb?: boolean;
  readonly storageKey?: string;
}

interface PersistedSnapshot {
  readonly seq: number;
  readonly data: Omit<
    Seed,
    | 'imageTags'
    | 'workspaces'
    | 'accessRoles'
    | 'accessGrants'
    | 'userRoleAssignments'
    | 'passwordCredentials'
    | 'activationProofs'
    | 'accessAuditEvents'
  > & {
    readonly imageTags?: ImageTag[];
    readonly imageFolders?: ImageTag[];
    readonly workspaces?: Workspace[];
    readonly accessRoles?: AccessRole[];
    readonly accessGrants?: AccessGrant[];
    readonly userRoleAssignments?: UserRoleAssignment[];
    readonly passwordCredentials?: PasswordCredentialMetadata[];
    readonly activationProofs?: ActivationProofMetadata[];
    readonly accessAuditEvents?: AccessAuditEvent[];
    readonly userPreferences?: UserPreferences[];
  };
}

function mergeSeedRecords<T extends { readonly id: string }>(
  persisted: readonly T[] | undefined,
  seeds: readonly T[],
): T[] {
  return mergeSeedRecordsBy(persisted, seeds, (record) => record.id);
}

function mergeSeedRecordsBy<T>(
  persisted: readonly T[] | undefined,
  seeds: readonly T[],
  getKey: (record: T) => string,
): T[] {
  const records = [...(persisted ?? [])];
  const knownKeys = new Set(records.map(getKey));
  for (const seed of seeds) {
    const key = getKey(seed);
    if (!knownKeys.has(key)) {
      records.push(seed);
      knownKeys.add(key);
    }
  }
  return records;
}

function bindLegacyWorkspace<T extends { readonly workspaceId?: WorkspaceId }>(
  records: readonly T[],
): (T & { readonly workspaceId: WorkspaceId })[] {
  return records.map((record) => ({
    ...record,
    workspaceId: record.workspaceId ?? DEFAULT_WORKSPACE_ID,
  }));
}

/**
 * Owns mock persistence and collection instances. Query-heavy entity families
 * delegate to focused collections; simple records remain arrays and related
 * multi-record workflows use explicit database operations.
 */
export class MockDatabase {
  private readonly initialSeed: Seed;
  private readonly clock: () => Date;
  private readonly persistDb: boolean;
  private readonly storageKey: string;

  private ctx!: MockDataStoreContext;
  private ordersCol!: MockOrdersCollection;
  private productsCol!: MockProductsCollection;
  private categoriesCol!: MockProductCategoriesCollection;
  private imageTagsCol!: MockImageTagsCollection;
  private presetsCol!: MockPresetsCollection;
  private accessControlCol!: MockAccessControlCollection;

  workspaces!: Workspace[];
  userRoleAssignments!: UserRoleAssignment[];
  passwordCredentials!: PasswordCredentialMetadata[];
  activationProofs!: ActivationProofMetadata[];
  accessAuditEvents!: AccessAuditEvent[];
  userPreferences!: UserPreferences[];
  payments!: Payment[];
  transactions!: Transaction[];
  receipts!: Receipt[];
  transactionHistories!: TransactionHistory[];

  constructor(seed: Seed, options: MockDatabaseOptions = {}) {
    this.initialSeed = ObjectUtil.copy(seed);
    this.clock = options.clock ?? (() => new Date());
    this.persistDb = options.persistDb ?? false;
    this.storageKey = options.storageKey ?? DEFAULT_STORAGE_KEY;

    const restored = this.readSnapshot();
    try {
      this.hydrate(
        restored ? restored.data : ObjectUtil.copy(this.initialSeed),
        restored?.seq ?? 1000,
      );
    } catch {
      // Corrupt or old-shape snapshot: drop it and start from the seed
      // instead of failing mock startup.
      if (restored && this.persistDb) {
        try {
          localStorage.removeItem(this.storageKey);
        } catch {
          // Ignore storage errors; seed fallback below still applies.
        }
      }
      this.hydrate(ObjectUtil.copy(this.initialSeed), 1000);
    }
  }

  get users(): User[] {
    return this.ctx.users;
  }

  get accessRoles(): AccessRole[] {
    return this.accessControlCol.roles;
  }

  get accessGrants(): AccessGrant[] {
    return this.accessControlCol.grants;
  }

  get orders(): Order[] {
    return this.ordersCol.items;
  }

  get products(): Product[] {
    return this.productsCol.items;
  }

  get productCategories(): ProductCategory[] {
    return this.categoriesCol.items;
  }

  get images(): ImagePreset[] {
    return this.presetsCol.images;
  }

  get imageTags(): ImageTag[] {
    return this.imageTagsCol.items;
  }

  get colors(): ColorPreset[] {
    return this.presetsCol.colors;
  }

  get posIcons(): WorkspacePosIcon[] {
    return this.presetsCol.posIcons;
  }

  reset(): void {
    if (this.persistDb) {
      try {
        localStorage.removeItem(this.storageKey);
      } catch {
        // ignore storage errors
      }
    }
    this.hydrate(ObjectUtil.copy(this.initialSeed), 1000);
  }

  // ===========================================================================
  // Users
  // ===========================================================================

  get storeContext(): MockDataStoreContext {
    return this.ctx;
  }

  hasPermission(
    actor: User | null,
    permission: ConsolePermissionInput,
    activeWorkspaceId?: WorkspaceId | null,
  ): boolean {
    return this.ctx.hasPermission(actor, permission, activeWorkspaceId);
  }

  evaluatePermissions(
    actor: User | null,
    activeWorkspaceId?: WorkspaceId | null,
  ): ReadonlySet<AccessPermission> {
    return this.ctx.evaluatePermissions(actor, activeWorkspaceId);
  }

  recordAuditEvent(input: RecordAccessAuditInput): AccessAuditEvent {
    const validated = parseOrThrowRepoError(
      RecordAccessAuditInputSchema,
      input,
    );
    const event = AccessAuditEventSchema.parse({
      ...validated,
      id: this.ctx.nextId('audit'),
      timestamp: this.ctx.now(),
    });
    this.accessAuditEvents = [event, ...this.accessAuditEvents];
    this.ctx.persist();
    return ObjectUtil.copy(event);
  }

  createWorkspaceSetup(input: {
    readonly workspace: Workspace;
    readonly owner: User;
    readonly roles: readonly AccessRole[];
    readonly grants: readonly AccessGrant[];
    readonly assignment: UserRoleAssignment;
    readonly activationProof: ActivationProofMetadata;
  }): void {
    const workspace = WorkspaceSchema.parse(input.workspace);
    const owner = UserSchema.parse(input.owner);
    const roles = input.roles.map((role) => AccessRoleSchema.parse(role));
    const grants = input.grants.map((grant) => AccessGrantSchema.parse(grant));
    const assignment = UserRoleAssignmentSchema.parse(input.assignment);
    const activationProof = ActivationProofMetadataSchema.parse(
      input.activationProof,
    );

    if (
      owner.workspaceId !== workspace.id ||
      assignment.userId !== owner.id ||
      assignment.workspaceId !== workspace.id ||
      !roles.some(
        (role) =>
          role.id === assignment.roleId && role.workspaceId === workspace.id,
      ) ||
      activationProof.userId !== owner.id ||
      activationProof.workspaceId !== workspace.id ||
      roles.some((role) => role.workspaceId !== workspace.id) ||
      grants.some((grant) => grant.workspaceId !== workspace.id)
    ) {
      throw new RepoError(
        'VALIDATION',
        'Workspace setup records must belong to the new workspace and owner.',
      );
    }

    this.accessControlCol.addRolesWithGrants(roles, grants);
    this.workspaces = [...this.workspaces, workspace];
    this.ctx.users.push(owner);
    this.userRoleAssignments = [...this.userRoleAssignments, assignment];
    this.activationProofs = [...this.activationProofs, activationProof];
    this.ctx.persist();
  }

  updateWorkspace(workspace: Workspace): Workspace {
    const validated = WorkspaceSchema.parse(workspace);
    this.ctx.must(this.workspaces, validated.id, 'Workspace');
    this.workspaces = this.workspaces.map((entry) =>
      entry.id === validated.id ? validated : entry,
    );
    this.ctx.persist();
    return ObjectUtil.copy(validated);
  }

  createPendingUser(input: {
    readonly user: User;
    readonly assignment: UserRoleAssignment;
    readonly activationProof: ActivationProofMetadata;
  }): void {
    const user = UserSchema.parse(input.user);
    const assignment = UserRoleAssignmentSchema.parse(input.assignment);
    const activationProof = ActivationProofMetadataSchema.parse(
      input.activationProof,
    );
    this.assertAccountRecordsMatch(user, assignment, activationProof);
    this.assertAssignmentRoleMatchesWorkspace(assignment);
    if (this.ctx.users.some((entry) => entry.id === user.id)) {
      throw new RepoError('CONFLICT', 'User already exists.');
    }
    this.ctx.users.push(user);
    this.userRoleAssignments = [...this.userRoleAssignments, assignment];
    this.activationProofs = [...this.activationProofs, activationProof];
    this.ctx.persist();
  }

  assignUserRole(
    userInput: User,
    assignmentInput: UserRoleAssignment,
  ): UserRoleAssignment {
    const user = UserSchema.parse(userInput);
    const assignment = UserRoleAssignmentSchema.parse(assignmentInput);
    if (
      user.id !== assignment.userId ||
      user.workspaceId !== assignment.workspaceId
    ) {
      throw new RepoError(
        'VALIDATION',
        'Role assignment must match its user and workspace.',
      );
    }
    this.ctx.must(this.ctx.users, user.id, 'User');
    this.assertAssignmentRoleMatchesWorkspace(assignment);
    this.replaceStoredUser(user);
    this.userRoleAssignments = [
      ...this.userRoleAssignments.filter(
        (entry) =>
          entry.userId !== assignment.userId ||
          entry.workspaceId !== assignment.workspaceId,
      ),
      assignment,
    ];
    this.ctx.persist();
    return ObjectUtil.copy(assignment);
  }

  updateUser(userInput: User): User {
    const user = UserSchema.parse(userInput);
    this.ctx.must(this.ctx.users, user.id, 'User');
    this.replaceStoredUser(user);
    this.ctx.persist();
    return ObjectUtil.copy(user);
  }

  createRoleWithGrants(
    roleInput: AccessRole,
    grantInputs: readonly AccessGrant[],
  ): AccessRole {
    const role = AccessRoleSchema.parse(roleInput);
    this.accessControlCol.addRoleWithGrants(role, grantInputs);
    this.ctx.persist();
    return ObjectUtil.copy(role);
  }

  updateAccessRole(roleInput: AccessRole): AccessRole {
    const role = this.accessControlCol.updateRole(roleInput);
    this.ctx.persist();
    return ObjectUtil.copy(role);
  }

  replaceRoleGrants(
    roleId: Id,
    grantInputs: readonly AccessGrant[],
  ): AccessGrant[] {
    const grants = this.accessControlCol.replaceRoleGrants(roleId, grantInputs);
    this.ctx.persist();
    return ObjectUtil.copy(grants);
  }

  issueActivationProof(
    proofInput: ActivationProofMetadata,
    revokeActiveAt?: string,
  ): ActivationProofMetadata {
    const proof = ActivationProofMetadataSchema.parse(proofInput);
    const user = this.ctx.must(this.ctx.users, proof.userId, 'User');
    if (proof.workspaceId !== (user.workspaceId ?? DEFAULT_WORKSPACE_ID)) {
      throw new RepoError(
        'VALIDATION',
        'Activation proof workspace must match its user.',
      );
    }
    const current = this.activationProofs.map((entry) =>
      revokeActiveAt &&
      entry.userId === proof.userId &&
      entry.usedAt === null &&
      entry.revokedAt === null
        ? ActivationProofMetadataSchema.parse({
            ...entry,
            revokedAt: revokeActiveAt,
          })
        : entry,
    );
    this.activationProofs = [...current, proof];
    this.ctx.persist();
    return ObjectUtil.copy(proof);
  }

  revokeActivationProofs(userId: Id, revokedAt: string): void {
    this.activationProofs = this.activationProofs.map((proof) =>
      proof.userId === userId &&
      proof.usedAt === null &&
      proof.revokedAt === null
        ? ActivationProofMetadataSchema.parse({ ...proof, revokedAt })
        : proof,
    );
    this.ctx.persist();
  }

  completeAccountActivation(input: {
    readonly userId: Id;
    readonly proofId: Id;
    readonly passwordCredential: PasswordCredentialMetadata;
    readonly activatedAt: string;
  }): void {
    const credential = PasswordCredentialMetadataSchema.parse(
      input.passwordCredential,
    );
    if (credential.userId !== input.userId) {
      throw new RepoError(
        'VALIDATION',
        'Password credential must match its user.',
      );
    }
    const user = this.ctx.must(this.ctx.users, input.userId, 'User');
    const proof = this.activationProofs.find(
      (entry) =>
        entry.id === input.proofId &&
        entry.userId === input.userId &&
        entry.usedAt === null &&
        entry.revokedAt === null,
    );
    if (!proof) {
      throw new RepoError('CONFLICT', 'Activation proof is no longer valid.');
    }
    const updatedUser = UserSchema.parse({ ...user, status: 'ACTIVE' });
    const workspace = this.workspaces.find(
      (entry) => entry.id === updatedUser.workspaceId,
    );
    const updatedWorkspace =
      workspace?.status === 'SETUP_PENDING'
        ? WorkspaceSchema.parse({
            ...workspace,
            status: 'READY',
            updatedAt: input.activatedAt,
          })
        : undefined;
    this.activationProofs = this.activationProofs.map((proof) =>
      proof.id === input.proofId
        ? ActivationProofMetadataSchema.parse({
            ...proof,
            usedAt: input.activatedAt,
          })
        : proof,
    );
    this.replacePasswordCredential(credential);
    this.replaceStoredUser(updatedUser);
    if (updatedWorkspace) {
      this.workspaces = this.workspaces.map((entry) =>
        entry.id === updatedWorkspace.id ? updatedWorkspace : entry,
      );
    }
    this.ctx.persist();
  }

  resetUserPassword(input: {
    readonly user: User;
    readonly activationProof: ActivationProofMetadata;
    readonly resetAt: string;
  }): void {
    const user = UserSchema.parse(input.user);
    const proof = ActivationProofMetadataSchema.parse(input.activationProof);
    this.ctx.must(this.ctx.users, user.id, 'User');
    if (
      user.id !== proof.userId ||
      (user.workspaceId ?? DEFAULT_WORKSPACE_ID) !== proof.workspaceId ||
      user.status !== 'PENDING_ACTIVATION'
    ) {
      throw new RepoError(
        'VALIDATION',
        'Password reset proof must match a pending user and workspace.',
      );
    }
    this.activationProofs = [
      ...this.activationProofs.map((entry) =>
        entry.userId === user.id &&
        entry.usedAt === null &&
        entry.revokedAt === null
          ? ActivationProofMetadataSchema.parse({
              ...entry,
              revokedAt: input.resetAt,
            })
          : entry,
      ),
      proof,
    ];
    this.passwordCredentials = this.passwordCredentials.filter(
      (entry) => entry.userId !== user.id,
    );
    this.replaceStoredUser(user);
    this.ctx.persist();
  }

  upsertPasswordCredentialRecord(input: PasswordCredentialMetadata): void {
    const credential = PasswordCredentialMetadataSchema.parse(input);
    this.replacePasswordCredential(credential);
    this.ctx.persist();
  }

  private replacePasswordCredential(
    credential: PasswordCredentialMetadata,
  ): void {
    this.passwordCredentials = [
      ...this.passwordCredentials.filter(
        (entry) => entry.userId !== credential.userId,
      ),
      credential,
    ];
  }

  private replaceStoredUser(user: User): void {
    const index = this.ctx.users.findIndex((entry) => entry.id === user.id);
    if (index >= 0) this.ctx.users[index] = user;
  }

  removePasswordCredential(userId: Id): void {
    this.passwordCredentials = this.passwordCredentials.filter(
      (credential) => credential.userId !== userId,
    );
    this.ctx.persist();
  }

  recordFailedPasswordAttempt(userId: Id, now: Date, nowIso: string): void {
    this.passwordCredentials = this.passwordCredentials.map((credential) => {
      if (credential.userId !== userId) return credential;
      const expiredCooldown =
        credential.cooldownUntil !== null &&
        Date.parse(credential.cooldownUntil) <= now.getTime();
      const failedAttempts =
        (expiredCooldown ? 0 : credential.failedAttempts) + 1;
      const cooldownUntil =
        failedAttempts >= PASSWORD_MAX_FAILED_ATTEMPTS
          ? new Date(
              now.getTime() + PASSWORD_COOLDOWN_MINUTES * 60_000,
            ).toISOString()
          : null;
      return PasswordCredentialMetadataSchema.parse({
        ...credential,
        failedAttempts,
        cooldownUntil,
        updatedAt: nowIso,
      });
    });
    this.ctx.persist();
  }

  resetPasswordAttempts(userId: Id, nowIso: string): void {
    this.passwordCredentials = this.passwordCredentials.map((credential) =>
      credential.userId === userId &&
      (credential.failedAttempts !== 0 || credential.cooldownUntil !== null)
        ? PasswordCredentialMetadataSchema.parse({
            ...credential,
            failedAttempts: 0,
            cooldownUntil: null,
            updatedAt: nowIso,
          })
        : credential,
    );
    this.ctx.persist();
  }

  private assertAccountRecordsMatch(
    user: User,
    assignment: UserRoleAssignment,
    proof: ActivationProofMetadata,
  ): void {
    if (
      assignment.userId !== user.id ||
      assignment.workspaceId !== user.workspaceId ||
      proof.userId !== user.id ||
      proof.workspaceId !== (user.workspaceId ?? DEFAULT_WORKSPACE_ID)
    ) {
      throw new RepoError(
        'VALIDATION',
        'Account, role assignment, and activation proof must share a user and workspace.',
      );
    }
  }

  private assertAssignmentRoleMatchesWorkspace(
    assignment: UserRoleAssignment,
  ): void {
    const role = this.accessRoles.find(
      (entry) => entry.id === assignment.roleId,
    );
    if (!role || role.workspaceId !== assignment.workspaceId) {
      throw new RepoError(
        'VALIDATION',
        'Role assignment must reference a role in the same workspace.',
      );
    }
  }

  getUser(id: Id): User {
    return this.ctx.getUser(id);
  }

  getUserPreferences(userId: Id): UserPreferences | undefined {
    const preferences = this.userPreferences.find(
      (entry) => entry.userId === userId,
    );
    return preferences ? ObjectUtil.copy(preferences) : undefined;
  }

  upsertUserPreferences(entry: UserPreferences): UserPreferences {
    const validated = UserPreferencesSchema.parse(entry);
    const exists = this.userPreferences.some(
      (preferences) => preferences.userId === validated.userId,
    );
    this.userPreferences = exists
      ? this.userPreferences.map((preferences) =>
          preferences.userId === validated.userId ? validated : preferences,
        )
      : [...this.userPreferences, validated];
    this.ctx.persist();
    return ObjectUtil.copy(validated);
  }

  createUser(
    handle: string,
    role: User['role'] = 'CASHIER',
    details: {
      displayName?: string;
      email?: string;
      status?: User['status'];
      workspaceId?: WorkspaceId | null;
    } = {},
  ): User {
    const normalized = handle.trim();
    if (normalized.length < 2 || normalized.length > 32) {
      throw new RepoError(
        'VALIDATION',
        'Handle must be between 2 and 32 characters',
      );
    }
    if (
      this.users.some(
        (user) =>
          user.handle.toLocaleLowerCase() === normalized.toLocaleLowerCase(),
      )
    ) {
      throw new RepoError(
        'CONFLICT',
        'A mock user with that handle already exists',
      );
    }
    const workspaceId =
      role === 'ADMIN' ? null : (details.workspaceId ?? DEFAULT_WORKSPACE_ID);
    const user = UserSchema.parse({
      id: this.ctx.nextId('u'),
      handle: normalized,
      displayName: (details.displayName ?? normalized).trim(),
      email: details.email ?? this.buildFallbackEmail(normalized),
      role,
      status: details.status ?? 'ACTIVE',
      workspaceId,
      avatarUrl: null,
      bio: null,
      createdAt: this.ctx.now(),
    });
    this.users.push(user);
    this.userRoleAssignments.push(
      createUserRoleAssignmentSeed(user, user.id, user.createdAt),
    );
    this.ctx.persist();
    return ObjectUtil.copy(user);
  }

  // ===========================================================================
  // Orders
  // ===========================================================================

  getOrders(query: OrderQuery, actor: User | null = null): PaginatedOrder {
    return this.ordersCol.list(query, actor);
  }

  getOrderStats(query: OrderQuery, actor: User | null = null): OrderStats {
    return this.ordersCol.stats(query, actor);
  }

  getTransactionReports(
    queryInput: TransactionReportQueryInput,
    actorInput: User | null = null,
  ): TransactionReportResult {
    const actor = this.ctx.requireUser(actorInput);
    const workspaceId = this.ctx.resolveActorWorkspaceId(actor);
    const query = parseOrThrowRepoError(
      TransactionReportQuerySchema,
      queryInput,
    );
    const scope = resolveTransactionReportScope({
      actor,
      activeWorkspaceId: workspaceId,
      permissions: this.ctx.evaluatePermissions(actor, workspaceId),
    });

    if (scope.kind === 'denied') {
      throw new RepoError(
        'FORBIDDEN',
        'You do not have permission to view transaction reports.',
      );
    }

    const now = this.ctx.nowDate();
    const todayStart = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate(),
      0,
      0,
      0,
      0,
    ).getTime();
    const todayEnd = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate(),
      23,
      59,
      59,
      999,
    ).getTime();
    const requestedFrom = query.dateFrom
      ? Date.parse(query.dateFrom)
      : -Infinity;
    const requestedTo = query.dateTo ? Date.parse(query.dateTo) : Infinity;
    const dateFrom = scope.todayOnly
      ? Math.max(requestedFrom, todayStart)
      : requestedFrom;
    const dateTo = scope.todayOnly
      ? Math.min(requestedTo, todayEnd)
      : requestedTo;

    const workspaceHistories = this.transactionHistories.filter(
      (history) => history.workspaceId === scope.workspaceId,
    );
    const assertCashierWorkspace = (cashierId: string): void => {
      const cashier = this.users.find((user) => user.id === cashierId);
      if (cashier && cashier.workspaceId !== scope.workspaceId) {
        throw new RepoError(
          'CONFLICT',
          'A report record references a cashier outside its workspace.',
        );
      }
    };
    workspaceHistories.forEach((history) =>
      assertCashierWorkspace(history.transaction.cashierId),
    );
    this.orders
      .filter(
        (order) =>
          order.workspaceId === scope.workspaceId &&
          order.status === 'CANCELED',
      )
      .forEach((order) => assertCashierWorkspace(order.cashierId));
    const historyOrderIds = new Set(
      workspaceHistories.map((history) => history.order.id),
    );
    const scopedRows = [
      ...workspaceHistories.map(toTransactionReportRow),
      ...this.orders
        .filter(
          (order) =>
            order.workspaceId === scope.workspaceId &&
            order.status === 'CANCELED' &&
            !historyOrderIds.has(order.id),
        )
        .map(toCanceledOrderReportRow),
    ]
      .filter((row) => {
        if (scope.kind === 'cashier' && row.cashierId !== scope.cashierId) {
          return false;
        }
        const occurredAt = Date.parse(row.occurredAt);
        return occurredAt >= dateFrom && occurredAt <= dateTo;
      })
      .sort((left, right) => right.occurredAt.localeCompare(left.occurredAt));

    const rows = scopedRows.filter((row) => {
      if (query.cashierId && row.cashierId !== query.cashierId) return false;
      if (query.status && row.status !== query.status) return false;
      return true;
    });

    const total = rows.length;
    const lastPageIndex = Math.max(0, Math.ceil(total / query.pageSize) - 1);
    const pageIndex = Math.min(query.pageIndex, lastPageIndex);
    const items = rows.slice(
      pageIndex * query.pageSize,
      (pageIndex + 1) * query.pageSize,
    );

    return TransactionReportResultSchema.parse({
      items,
      pageIndex,
      pageSize: query.pageSize,
      total,
      totals: summarizeTransactionReportRows(scopedRows),
      cashierSummaries: query.includeCashierSummaries
        ? summarizeTransactionReportRowsByCashier(scopedRows)
        : [],
    });
  }

  createPendingOrder(input: CreateOrder, actor: User | null = null): Order {
    return this.ordersCol.createPending(input, actor);
  }

  updateOrdersStatus(
    input: UpdateOrdersStatus,
    actor: User | null = null,
  ): Order[] {
    return this.ordersCol.updateStatus(input, actor);
  }

  completePayment(
    input: PaymentRequest,
    actor: User | null = null,
  ): PaymentCompletion {
    const cashier = this.ctx.requireCashier(actor);
    const request = parseOrThrowRepoError(PaymentRequestSchema, input);
    const existing = this.payments.find(
      (payment) => payment.requestId === request.requestId,
    );
    if (existing) {
      if (
        existing.orderId !== request.orderId ||
        existing.method !== request.method ||
        existing.amountPaid !== request.amountTendered
      ) {
        throw new RepoError(
          'CONFLICT',
          'This payment request ID was already used for a different payment.',
        );
      }
      const completion = this.completionForExistingPayment(existing);
      this.ctx.requireOrderAssignment(cashier, completion.order);
      return completion;
    }

    return this.completePaymentsAtomically([request], cashier)[0];
  }

  completeCashPayments(
    orderIds: readonly string[],
    actor: User | null = null,
  ): PaymentCompletion[] {
    const cashier = this.ctx.requireCashier(actor);
    const validatedIds = parseOrThrowRepoError(CashOrderIdsSchema, orderIds);
    if (new Set(validatedIds).size !== validatedIds.length) {
      throw new RepoError(
        'VALIDATION',
        'An order can only be included once in a cash payment batch.',
      );
    }

    const requests = validatedIds.map((orderId): PaymentRequest => {
      const order = this.ctx.must(this.orders, orderId, 'Order');
      return {
        orderId,
        requestId: crypto.randomUUID(),
        method: 'CASH',
        amountTendered: order.total,
      };
    });

    return this.completePaymentsAtomically(requests, cashier);
  }

  // ===========================================================================
  // Products
  // ===========================================================================

  getProducts(
    query: ProductQuery,
    actor: User | null = null,
  ): PaginatedProduct {
    return this.productsCol.list(query, actor);
  }

  listOrderableProducts(
    search: OrderableProductSearch,
    actor: User | null = null,
  ): Product[] {
    return this.productsCol.listOrderable(search, actor);
  }

  listOrderableProductCategories(actor: User | null = null): ProductCategory[] {
    const products = this.productsCol.listOrderable('', actor);
    const categoryIds = new Set(
      products.flatMap((product) => product.categoryIds),
    );
    return this.categoriesCol.listOrderable([...categoryIds], actor);
  }

  getStats(query: ProductQuery, actor: User | null = null): ProductStats {
    return this.productsCol.stats(query, actor);
  }

  createProduct(input: AddProduct, actor: User | null = null): Product {
    return this.productsCol.create(input, actor);
  }

  updateProduct(input: Product, actor: User | null = null): Product {
    return this.productsCol.update(input, actor);
  }

  patchProduct(
    id: Id,
    input: PatchProduct,
    actor: User | null = null,
  ): Product {
    return this.productsCol.patch(id, input, actor);
  }

  deleteProduct(id: Id, actor: User | null = null): Product {
    return this.productsCol.remove(id, actor);
  }

  // ===========================================================================
  // Product Categories
  // ===========================================================================

  getProductCategories(
    query: ProductCategoryQuery,
    actor: User | null = null,
  ): Paginated<ProductCategory> {
    return this.categoriesCol.list(query, actor);
  }

  getProductCategory(id: Id, actor: User | null): ProductCategory {
    return this.categoriesCol.byId(id, actor);
  }

  addProductCategory(
    raw: AddProductCategory,
    actor: User | null,
  ): ProductCategory {
    return this.categoriesCol.create(raw, actor);
  }

  updateProductCategory(
    id: Id,
    raw: PatchProductCategory,
    actor: User | null,
  ): ProductCategory {
    return this.categoriesCol.update(id, raw, actor);
  }

  removeProductCategory(id: Id, actor: User | null): ProductCategory {
    return this.categoriesCol.remove(id, actor, (categoryId) =>
      this.productsCol.hasAssignedCategory(
        categoryId,
        this.ctx.resolveActorWorkspaceId(this.ctx.requireManagement(actor)),
      ),
    );
  }

  // ===========================================================================
  // Presets (Images, Colors, Icons)
  // ===========================================================================

  getImagePresets(
    query: Query,
    actor: User | null = null,
  ): PaginatedImagePresets {
    return this.presetsCol.listImages(query, actor);
  }

  listImageTags(actor: User | null = null): ImageTag[] {
    return this.imageTagsCol.list(actor);
  }

  createImageTag(input: ImageTagInput, actor: User | null = null): ImageTag {
    return this.imageTagsCol.create(input, actor);
  }

  updateImageTagColor(
    id: Id,
    input: ImageTagColorInput,
    actor: User | null = null,
  ): ImageTag {
    return this.imageTagsCol.updateColor(id, input, actor);
  }

  addImagePreset(input: ImagePresetInput, actor: User | null): ImagePreset {
    return this.presetsCol.addImage(input, actor, this.imageTags);
  }

  updateImagePresetTags(
    id: Id,
    input: ImagePresetTagsInput,
    actor: User | null = null,
  ): ImagePreset {
    return this.presetsCol.updateImageTags(id, input, actor, this.imageTags);
  }

  removeImagePreset(id: Id, actor: User | null): ImagePreset {
    return this.presetsCol.removeImage(id, actor);
  }

  getIconPresets(actor: User | null): PosIcon[] {
    return this.presetsCol.getIcons(actor);
  }

  addProductCategoryIcon(input: PosIcon, actor: User | null): PosIcon {
    return this.presetsCol.addIcon(input, actor);
  }

  removeProductCategoryIcon(iconName: PosIcon, actor: User | null): PosIcon {
    const manager = this.ctx.requireManagement(actor, 'images:manage');
    const workspaceId = this.ctx.resolveActorWorkspaceId(manager);
    if (
      this.productCategories.some(
        (category) =>
          category.workspaceId === workspaceId && category.icon === iconName,
      )
    ) {
      throw new RepoError(
        'CONFLICT',
        'Remove this icon from workspace categories before deleting it.',
      );
    }
    return this.presetsCol.removeIcon(iconName, actor);
  }

  getColorPresets(): ColorPreset[] {
    return this.presetsCol.getColors();
  }

  addProductCategoryColor(input: ColorPreset, actor: User | null): ColorPreset {
    return this.presetsCol.addColor(input, actor);
  }

  removeProductCategoryColor(hex: string, actor: User | null): ColorPreset {
    return this.presetsCol.removeColor(hex, actor);
  }

  // ===========================================================================
  // Hydration & Persistence
  // ===========================================================================

  private hydrate(data: PersistedSnapshot['data'], seq: number): void {
    const fallbackSeed = ObjectUtil.copy(this.initialSeed);
    this.workspaces = mergeSeedRecords(
      data.workspaces,
      fallbackSeed.workspaces,
    ).map((workspace) => WorkspaceSchema.parse(workspace));
    this.accessControlCol = new MockAccessControlCollection(
      AccessRoleSchema.array().parse(
        mergeSeedRecords(data.accessRoles, fallbackSeed.accessRoles),
      ),
      AccessGrantSchema.array().parse(
        mergeSeedRecords(data.accessGrants, fallbackSeed.accessGrants),
      ),
    );
    this.userRoleAssignments = UserRoleAssignmentSchema.array().parse(
      mergeSeedRecords(
        data.userRoleAssignments,
        fallbackSeed.userRoleAssignments,
      ),
    );
    this.passwordCredentials = PasswordCredentialMetadataSchema.array().parse(
      mergeSeedRecordsBy(
        data.passwordCredentials,
        fallbackSeed.passwordCredentials,
        (credential) => credential.userId,
      ),
    );
    this.activationProofs = ActivationProofMetadataSchema.array().parse(
      mergeSeedRecords(data.activationProofs, fallbackSeed.activationProofs),
    );
    this.accessAuditEvents = AccessAuditEventSchema.array().parse(
      mergeSeedRecords(data.accessAuditEvents, fallbackSeed.accessAuditEvents),
    );
    this.userPreferences = UserPreferencesSchema.array().parse(
      data.userPreferences ?? [],
    );
    this.payments = PaymentSchema.array().parse(
      bindLegacyWorkspace(data.payments),
    );
    this.transactions = TransactionSchema.array().parse(
      bindLegacyWorkspace(data.transactions),
    );
    this.receipts = ReceiptSchema.array().parse(data.receipts);
    this.transactionHistories = TransactionHistorySchema.array().parse(
      data.transactionHistories.map((history) => ({
        ...history,
        workspaceId:
          history.workspaceId ??
          history.order.workspaceId ??
          DEFAULT_WORKSPACE_ID,
        order: {
          ...history.order,
          workspaceId: history.order.workspaceId ?? DEFAULT_WORKSPACE_ID,
        },
        transaction: {
          ...history.transaction,
          workspaceId:
            history.transaction.workspaceId ??
            history.workspaceId ??
            DEFAULT_WORKSPACE_ID,
        },
        ...(history.payment
          ? {
              payment: {
                ...history.payment,
                workspaceId:
                  history.payment.workspaceId ??
                  history.workspaceId ??
                  DEFAULT_WORKSPACE_ID,
              },
            }
          : {}),
      })),
    );

    const migratedUsers = this.migrateLegacyUsers(
      mergeSeedRecords(data.users, fallbackSeed.users),
    );
    this.ctx = new MockDataStoreContext(
      migratedUsers,
      this.clock,
      seq,
      () => this.writeSnapshot(),
      () => ({
        roles: this.accessRoles,
        grants: this.accessGrants,
        assignments: this.userRoleAssignments,
      }),
    );
    this.ordersCol = new MockOrdersCollection(
      OrderSchema.array().parse(
        mergeSeedRecords(bindLegacyWorkspace(data.orders), fallbackSeed.orders),
      ),
      this.ctx,
      () => this.productsCol.items,
    );
    this.productsCol = new MockProductsCollection(
      ProductSchema.array().parse(
        mergeSeedRecords(
          bindLegacyWorkspace(data.products),
          fallbackSeed.products,
        ),
      ),
      this.ctx,
      () => this.categoriesCol.items,
    );
    this.categoriesCol = new MockProductCategoriesCollection(
      ProductCategorySchema.array().parse(
        mergeSeedRecords(
          bindLegacyWorkspace(data.productCategories),
          fallbackSeed.productCategories,
        ),
      ),
      this.ctx,
      (icon, workspaceId) => this.presetsCol.hasIcon(icon, workspaceId),
    );
    const legacyFolders = data.imageFolders ?? [];
    const imageTags = ImageTagSchema.array().parse([
      ...bindLegacyWorkspace(data.imageTags ?? []),
      ...bindLegacyWorkspace(
        legacyFolders.filter(
          (legacyTag) =>
            !(data.imageTags ?? []).some((tag) => tag.id === legacyTag.id),
        ),
      ),
    ]);
    this.imageTagsCol = new MockImageTagsCollection(imageTags, this.ctx);
    this.presetsCol = new MockPresetsCollection(
      ImagePresetSchema.array().parse(
        this.migrateLegacyImageFolders(
          bindLegacyWorkspace(data.images),
          bindLegacyWorkspace(legacyFolders),
        ),
      ),
      data.colors,
      WorkspacePosIconSchema.array().parse(
        mergeSeedRecords(
          (
            (data.posIcons ??
              fallbackSeed.posIcons) as unknown as readonly unknown[]
          ).flatMap((entry) =>
            typeof entry === 'string'
              ? [
                  {
                    id: `${DEFAULT_WORKSPACE_ID}:icon:${entry}`,
                    workspaceId: DEFAULT_WORKSPACE_ID,
                    icon: entry,
                  },
                ]
              : [entry],
          ) as Seed['posIcons'],
          fallbackSeed.posIcons,
        ),
      ),
      this.ctx,
    );
    this.validateWorkspaceIntegrity();
  }

  private validateWorkspaceIntegrity(): void {
    const workspaceIds = new Set(
      this.workspaces.map((workspace) => workspace.id),
    );
    const categoriesById = new Map(
      this.productCategories.map((record) => [record.id, record]),
    );
    const ordersById = new Map(
      this.orders.map((record) => [record.id, record]),
    );
    const paymentsById = new Map(
      this.payments.map((record) => [record.id, record]),
    );
    const rolesById = new Map(
      this.accessRoles.map((record) => [record.id, record]),
    );
    const usersById = new Map(this.users.map((record) => [record.id, record]));
    const tagsById = new Map(
      this.imageTags.map((record) => [record.id, record]),
    );
    const tenantWorkspaceIds = [
      ...this.users.flatMap(({ workspaceId }) =>
        workspaceId ? [workspaceId] : [],
      ),
      ...this.accessRoles.flatMap(({ workspaceId }) =>
        workspaceId ? [workspaceId] : [],
      ),
      ...this.accessGrants.flatMap(({ workspaceId }) =>
        workspaceId ? [workspaceId] : [],
      ),
      ...this.userRoleAssignments.flatMap(({ workspaceId }) =>
        workspaceId ? [workspaceId] : [],
      ),
      ...this.accessAuditEvents.flatMap(({ workspaceId }) =>
        workspaceId ? [workspaceId] : [],
      ),
      ...this.products.map(({ workspaceId }) => workspaceId),
      ...this.productCategories.map(({ workspaceId }) => workspaceId),
      ...this.images.map(({ workspaceId }) => workspaceId),
      ...this.imageTags.map(({ workspaceId }) => workspaceId),
      ...this.orders.map(({ workspaceId }) => workspaceId),
      ...this.payments.map(({ workspaceId }) => workspaceId),
      ...this.transactions.map(({ workspaceId }) => workspaceId),
      ...this.transactionHistories.map(({ workspaceId }) => workspaceId),
      ...this.posIcons.map(({ workspaceId }) => workspaceId),
    ];
    if (
      tenantWorkspaceIds.some((workspaceId) => !workspaceIds.has(workspaceId))
    ) {
      throw new RepoError(
        'VALIDATION',
        'A tenant record references an unknown workspace.',
      );
    }
    for (const product of this.products) {
      if (
        product.categoryIds.some(
          (id) => categoriesById.get(id)?.workspaceId !== product.workspaceId,
        )
      ) {
        throw new RepoError(
          'VALIDATION',
          `Product ${product.id} references a category outside its workspace.`,
        );
      }
    }
    for (const order of this.orders) {
      if (
        usersById.get(order.cashierId)?.workspaceId !== order.workspaceId ||
        order.items.some((item) => {
          const product = this.products.find(
            (candidate) => candidate.id === item.productId,
          );
          return !product || product.workspaceId !== order.workspaceId;
        })
      ) {
        throw new RepoError(
          'VALIDATION',
          `Order ${order.id} contains a cross-workspace reference.`,
        );
      }
    }
    for (const image of this.images) {
      if (
        (image.tagIds ?? []).some(
          (id) => tagsById.get(id)?.workspaceId !== image.workspaceId,
        )
      ) {
        throw new RepoError(
          'VALIDATION',
          `Image ${image.id} references a tag outside its workspace.`,
        );
      }
    }
    for (const payment of this.payments) {
      if (
        ordersById.get(payment.orderId)?.workspaceId !== payment.workspaceId
      ) {
        throw new RepoError(
          'VALIDATION',
          `Payment ${payment.id} references an order outside its workspace.`,
        );
      }
    }
    for (const transaction of this.transactions) {
      if (
        ordersById.get(transaction.orderId)?.workspaceId !==
          transaction.workspaceId ||
        (transaction.paymentId &&
          paymentsById.get(transaction.paymentId)?.workspaceId !==
            transaction.workspaceId)
      ) {
        throw new RepoError(
          'VALIDATION',
          `Transaction ${transaction.id} contains a cross-workspace reference.`,
        );
      }
    }
    const assignedUserIds = new Set<string>();
    for (const assignment of this.userRoleAssignments) {
      const user = usersById.get(assignment.userId);
      const role = rolesById.get(assignment.roleId);
      if (
        assignedUserIds.has(assignment.userId) ||
        !user ||
        !role ||
        user.workspaceId !== assignment.workspaceId ||
        (role.workspaceId !== assignment.workspaceId &&
          role.builtInRole !== 'ADMIN') ||
        (role.builtInRole !== null && user.role !== role.builtInRole)
      ) {
        throw new RepoError(
          'VALIDATION',
          `Role assignment ${assignment.id} contains a cross-workspace reference.`,
        );
      }
      assignedUserIds.add(assignment.userId);
    }
    for (const grant of this.accessGrants) {
      if (rolesById.get(grant.roleId)?.workspaceId !== grant.workspaceId) {
        throw new RepoError(
          'VALIDATION',
          `Grant ${grant.id} references a role outside its workspace.`,
        );
      }
    }
    this.transactionHistories = TransactionHistorySchema.array().parse(
      this.transactionHistories,
    );
  }

  private completePaymentsAtomically(
    requests: readonly PaymentRequest[],
    cashier: User,
  ): PaymentCompletion[] {
    const orderIds = new Set<string>();
    const now = this.ctx.now();
    const completions = requests.map((request): PaymentCompletion => {
      if (orderIds.has(request.orderId)) {
        throw new RepoError(
          'VALIDATION',
          'An order can only be paid once in a payment batch.',
        );
      }
      orderIds.add(request.orderId);

      const order = this.ctx.must(this.orders, request.orderId, 'Order');
      this.ctx.requireOrderAssignment(cashier, order);
      if (order.status !== 'PENDING') {
        throw new RepoError(
          'CONFLICT',
          `Order ${order.id} is no longer pending.`,
        );
      }

      if (request.method === 'CASH') {
        if (request.amountTendered < order.total) {
          throw new RepoError(
            'VALIDATION',
            'Cash tendered must cover the order total.',
          );
        }
      } else if (request.amountTendered !== order.total) {
        throw new RepoError(
          'VALIDATION',
          'The payment amount must exactly match the order total.',
        );
      }

      if (request.method === 'QRIS') {
        if ('qrPayload' in request) {
          const qris = parseQrisPayload(request.qrPayload);
          if (!qris.success) {
            throw new RepoError('VALIDATION', qris.error);
          }
          if (
            qris.data.amount !== undefined &&
            qris.data.amount !== order.total
          ) {
            throw new RepoError(
              'VALIDATION',
              'The QRIS amount does not match the order total.',
            );
          }
          if (qris.data.amount === undefined && !request.staticQrAttested) {
            throw new RepoError(
              'VALIDATION',
              'Cashier attestation is required for a static QRIS code without an amount.',
            );
          }
        } else if (!request.offlinePaymentVerified) {
          throw new RepoError(
            'VALIDATION',
            'Cashier verification is required for a QRIS payment.',
          );
        }
      }

      const paymentId = this.ctx.nextId('pay');
      const transactionId = this.ctx.nextId('trx');
      const receiptId = this.ctx.nextId('rcpt');
      const change = Math.max(request.amountTendered - order.total, 0);
      const payment = PaymentSchema.parse({
        id: paymentId,
        workspaceId: order.workspaceId,
        requestId: request.requestId,
        orderId: order.id,
        method: request.method,
        amountDue: order.total,
        amountPaid: request.amountTendered,
        change,
        status: 'SUCCESS',
        paidAt: now,
      });
      const updatedOrder = OrderSchema.parse({
        ...order,
        status: 'PAID',
        updatedAt: now,
      });
      const transaction = TransactionSchema.parse({
        id: transactionId,
        workspaceId: order.workspaceId,
        orderId: order.id,
        paymentId,
        status: 'SUCCEEDED',
        total: order.total,
        receiptId,
        cashierId: cashier.id,
        completedAt: now,
      });
      const receipt = ReceiptSchema.parse({
        id: receiptId,
        transactionId,
        receiptNumber: this.receiptNumber(receiptId, now),
        orderId: order.id,
        storeName: this.ctx.must(
          this.workspaces,
          order.workspaceId,
          'Workspace',
        ).name,
        cashierName: this.ctx.resolveUserHandle(cashier.id),
        ...(order.customerName ? { customerName: order.customerName } : {}),
        lines: order.items.map((item) => ({
          name: item.name,
          quantity: item.quantity,
          unitPrice: item.unitPrice,
          subtotal: item.subtotal,
        })),
        subtotal: order.subtotal,
        discount: order.discount,
        tax: order.tax,
        taxRatePercent: order.taxRatePercent,
        total: order.total,
        paymentMethod: request.method,
        amountPaid: request.amountTendered,
        change,
        issuedAt: now,
      });
      const displayOrder = OrderSchema.parse({
        ...updatedOrder,
        cashierName: this.ctx.resolveUserHandle(cashier.id),
      });

      return PaymentCompletionSchema.parse({
        order: displayOrder,
        payment,
        transaction,
        receipt,
      });
    });

    const completionsByOrderId = new Map(
      completions.map((completion) => [completion.order.id, completion]),
    );
    this.ordersCol.items = this.ordersCol.items.map(
      (order) => completionsByOrderId.get(order.id)?.order ?? order,
    );
    this.payments = [...this.payments, ...completions.map((x) => x.payment)];
    this.transactions = [
      ...this.transactions,
      ...completions.map((x) => x.transaction),
    ];
    this.receipts = [...this.receipts, ...completions.map((x) => x.receipt)];
    this.transactionHistories = [
      ...this.transactionHistories,
      ...completions.map((completion) =>
        TransactionHistorySchema.parse({
          workspaceId: completion.order.workspaceId,
          transaction: completion.transaction,
          order: completion.order,
          payment: completion.payment,
          receipt: completion.receipt,
        }),
      ),
    ].sort((a, b) =>
      b.transaction.completedAt.localeCompare(a.transaction.completedAt),
    );
    const stockReductionByProductId = new Map<string, number>();
    for (const completion of completions) {
      for (const item of completion.order.items) {
        stockReductionByProductId.set(
          item.productId,
          (stockReductionByProductId.get(item.productId) ?? 0) + item.quantity,
        );
      }
    }
    if (stockReductionByProductId.size > 0) {
      this.productsCol.items = this.productsCol.items.map((product) => {
        const reduction = stockReductionByProductId.get(product.id);
        if (!reduction) return product;
        return ProductSchema.parse({
          ...product,
          stock: Math.max(product.stock - reduction, 0),
          updatedAt: now,
        });
      });
    }
    this.ctx.persist();

    return ObjectUtil.copy(completions);
  }

  private completionForExistingPayment(payment: Payment): PaymentCompletion {
    const history = this.transactionHistories.find(
      (item) => item.payment?.id === payment.id,
    );
    if (!history?.receipt) {
      throw new RepoError(
        'CONFLICT',
        'The existing payment is missing its transaction or receipt.',
      );
    }
    return PaymentCompletionSchema.parse({
      order: history.order,
      payment,
      transaction: history.transaction,
      receipt: history.receipt,
    });
  }

  private receiptNumber(receiptId: string, timestamp: string): string {
    const date = timestamp.slice(0, 10).replace(/-/g, '');
    const parts = receiptId.split('-');
    const sequence = parts[parts.length - 1]?.padStart(4, '0') ?? '0000';
    return `INV-${date}-${sequence}`;
  }

  private readSnapshot(): PersistedSnapshot | null {
    if (!this.persistDb) return null;
    try {
      const raw = localStorage.getItem(this.storageKey);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as Partial<PersistedSnapshot>;
      if (
        typeof parsed.seq !== 'number' ||
        !parsed.data ||
        !Array.isArray(parsed.data.orders) ||
        !Array.isArray(parsed.data.products)
      ) {
        return null;
      }
      return parsed as PersistedSnapshot;
    } catch {
      return null;
    }
  }

  private migrateLegacyImageFolders(
    images: ImagePreset[],
    legacyFolders: readonly ImageTag[],
  ): ImagePreset[] {
    const legacyFolderIds = new Set(legacyFolders.map((folder) => folder.id));
    return images.map((image) => {
      const match = /^mock\/images\/([^/]+)\/[^/]+$/.exec(
        image.imagePath ?? '',
      );
      if (!match || !legacyFolderIds.has(match[1])) return image;

      return {
        ...image,
        tagIds: [...new Set([...(image.tagIds ?? []), match[1]])],
      };
    });
  }

  private migrateLegacyUsers(users: readonly Partial<User>[]): User[] {
    return users.map((entry) => {
      const handle = (entry.handle ?? entry.id ?? 'user').trim();
      const role = entry.role ?? 'CASHIER';
      return UserSchema.parse({
        ...entry,
        handle,
        displayName: entry.displayName ?? handle,
        email: entry.email ?? this.buildFallbackEmail(handle),
        role,
        status: entry.status ?? 'ACTIVE',
        workspaceId:
          role === 'ADMIN' ? null : (entry.workspaceId ?? DEFAULT_WORKSPACE_ID),
        avatarUrl: entry.avatarUrl ?? null,
        bio: entry.bio ?? null,
      });
    });
  }

  private buildFallbackEmail(handle: string): string {
    const slug =
      handle
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '.')
        .replace(/^\.+|\.+$/g, '') || 'user';
    const local = slug.length >= 2 ? slug : `user.${slug}`;
    const candidate = `${local}@posisu.local`;
    return candidate.length >= 12 ? candidate : `${local}.pos@posisu.local`;
  }

  private writeSnapshot(): void {
    if (!this.persistDb) return;
    try {
      const snapshot: PersistedSnapshot = {
        seq: this.ctx.currentSeq,
        data: {
          workspaces: this.workspaces,
          users: this.users,
          accessRoles: this.accessRoles,
          accessGrants: this.accessGrants,
          userRoleAssignments: this.userRoleAssignments,
          passwordCredentials: this.passwordCredentials,
          activationProofs: this.activationProofs,
          accessAuditEvents: this.accessAuditEvents,
          userPreferences: this.userPreferences,
          products: this.products,
          productCategories: this.productCategories,
          payments: this.payments,
          orders: this.orders,
          transactions: this.transactions,
          receipts: this.receipts,
          transactionHistories: this.transactionHistories,
          posIcons: this.posIcons,
          colors: this.colors,
          images: this.images,
          imageTags: this.imageTags,
        },
      };
      localStorage.setItem(this.storageKey, JSON.stringify(snapshot));
    } catch {
      // ignore: persistence is a convenience only
    }
  }
}
