import {
  bindRecordsToWorkspace,
  createBuiltInRolesAndGrantsSeed,
  createDefaultWorkspaceSeed,
  createUserRoleAssignmentSeed,
} from '@lib/console-domain';
import type {
  AccessAuditEvent,
  AccessGrant,
  AccessRole,
  ActivationProofMetadata,
  ColorPreset,
  ImagePreset,
  ImageTag,
  Order,
  Payment,
  PinCredentialMetadata,
  PosIcon,
  Product,
  ProductCategory,
  Receipt,
  Transaction,
  TransactionHistory,
  User,
  UserRoleAssignment,
  Workspace,
  WorkspaceId,
} from '@lib/shared-domain';
import {
  ACCESS_PERMISSION_SPECS,
  AccessAuditEventSchema,
  AccessGrantSchema,
  AccessRoleSchema,
  ColorPresetSchema,
  DEFAULT_WORKSPACE_ID,
  ImagePresetSchema,
  ImageTagSchema,
  OrderSchema,
  PinCredentialMetadataSchema,
  PaymentSchema,
  POS_ICON_PRESETS,
  PosIconSchema,
  PRODUCT_CATEGORY_COLOR_PRESETS,
  ProductCategorySchema,
  ProductSchema,
  ReceiptSchema,
  TransactionHistorySchema,
  TransactionSchema,
  UserSchema,
  UserRoleAssignmentSchema,
  WorkspaceSchema,
} from '@lib/shared-domain';
import { TimeUtil } from '@lib/shared-utils';

import { activationProofs, pinCredentials } from './access';
import { imagePresets } from './image-presets';
import { orders } from './orders';
import { payments } from './payments';
import { productCategories } from './product-categories';
import { products } from './products';
import { receipts } from './receipts';
import { transactions } from './transactions';
import { transactionHistories } from './transactions-history';
import { users } from './users';

const SEED_TIMESTAMP = '2026-01-20T00:00:00Z';
export const SECONDARY_WORKSPACE_ID: WorkspaceId = 'ws-harbor';
const SECONDARY_CUSTOM_ROLE_ID = `${SECONDARY_WORKSPACE_ID}:role-harbor-manager`;

const secondaryWorkspace = WorkspaceSchema.parse({
  id: SECONDARY_WORKSPACE_ID,
  name: 'Harbor Cafe',
  slug: 'harbor-cafe',
  status: 'READY',
  createdAt: SEED_TIMESTAMP,
  updatedAt: SEED_TIMESTAMP,
});

const secondaryUsers = UserSchema.array().parse([
  {
    id: 'u-owner-harbor',
    handle: 'harbor-owner',
    displayName: 'Harbor Owner',
    email: 'harbor.owner@example.test',
    role: 'OWNER',
    status: 'ACTIVE',
    workspaceId: SECONDARY_WORKSPACE_ID,
    avatarUrl: null,
    bio: null,
    createdAt: SEED_TIMESTAMP,
  },
  {
    id: 'u-cashier-harbor',
    handle: 'harbor-cashier',
    displayName: 'Harbor Cashier',
    email: 'harbor.cashier@example.test',
    role: 'CASHIER',
    status: 'ACTIVE',
    workspaceId: SECONDARY_WORKSPACE_ID,
    avatarUrl: null,
    bio: null,
    createdAt: SEED_TIMESTAMP,
  },
  {
    id: 'u-manager-harbor',
    handle: 'harbor-manager',
    displayName: 'Harbor Manager',
    email: 'harbor.manager@example.test',
    role: 'CASHIER',
    status: 'ACTIVE',
    workspaceId: SECONDARY_WORKSPACE_ID,
    avatarUrl: null,
    bio: null,
    createdAt: SEED_TIMESTAMP,
  },
]);

const secondaryCategory = ProductCategorySchema.parse({
  id: 'cat-harbor',
  workspaceId: SECONDARY_WORKSPACE_ID,
  name: 'Harbor Menu',
  code: 'CAT-HARBOR',
  createdAt: SEED_TIMESTAMP,
  updatedAt: SEED_TIMESTAMP,
  imagePath: '',
  imageUrl: '',
  color: PRODUCT_CATEGORY_COLOR_PRESETS[0].hex,
  icon: POS_ICON_PRESETS[12],
  active: true,
});

const secondaryProduct = ProductSchema.parse({
  id: 'p-harbor-coffee',
  workspaceId: SECONDARY_WORKSPACE_ID,
  sku: 'HARBOR-COFFEE',
  name: 'Harbor Coffee',
  categoryIds: [secondaryCategory.id],
  cost: 8_000,
  price: 18_000,
  stock: 24,
  isActive: true,
  imagePath: '',
  createdAt: SEED_TIMESTAMP,
  updatedAt: SEED_TIMESTAMP,
});

const secondaryOrderTimestamp = TimeUtil.toUTCNoMs(new Date());
const secondaryOrder = OrderSchema.parse({
  id: 'ord-harbor-001',
  workspaceId: SECONDARY_WORKSPACE_ID,
  customerName: 'Harbor Guest',
  cashierId: 'u-cashier-harbor',
  status: 'PENDING',
  items: [
    {
      productId: secondaryProduct.id,
      name: secondaryProduct.name,
      unitPrice: 18_000,
      quantity: 1,
      subtotal: 18_000,
    },
  ],
  subtotal: 18_000,
  discount: 0,
  tax: 0,
  total: 18_000,
  createdAt: secondaryOrderTimestamp,
  updatedAt: secondaryOrderTimestamp,
});

export interface Seed {
  workspaces: Workspace[];
  users: User[];
  accessRoles: AccessRole[];
  accessGrants: AccessGrant[];
  userRoleAssignments: UserRoleAssignment[];
  pinCredentials: PinCredentialMetadata[];
  activationProofs: ActivationProofMetadata[];
  accessAuditEvents: AccessAuditEvent[];
  products: Product[];
  productCategories: ProductCategory[];
  payments: Payment[];
  orders: Order[];
  transactions: Transaction[];
  receipts: Receipt[];
  transactionHistories: TransactionHistory[];
  posIcons: PosIcon[];
  colors: ColorPreset[];
  images: ImagePreset[];
  imageTags: ImageTag[];
}

export function loadSeed(): Seed {
  const defaultWorkspace = createDefaultWorkspaceSeed(SEED_TIMESTAMP);
  const parsedUsers = [...UserSchema.array().parse(users), ...secondaryUsers];
  const { roles, grants } = createBuiltInRolesAndGrantsSeed(
    defaultWorkspace.id,
    SEED_TIMESTAMP,
  );
  const userRoleAssignments = parsedUsers.map((user) =>
    user.id === 'u-manager-harbor'
      ? UserRoleAssignmentSchema.parse({
          ...createUserRoleAssignmentSeed(user, 'u-admin', SEED_TIMESTAMP),
          roleId: SECONDARY_CUSTOM_ROLE_ID,
        })
      : createUserRoleAssignmentSeed(user, 'u-admin', SEED_TIMESTAMP),
  );
  const secondaryAccess = createBuiltInRolesAndGrantsSeed(
    SECONDARY_WORKSPACE_ID,
    SEED_TIMESTAMP,
  );
  const secondaryRoles = secondaryAccess.roles.filter(
    (role) => role.workspaceId !== null,
  );
  const secondaryGrants = secondaryAccess.grants.filter(
    (grant) => grant.workspaceId !== null,
  );
  const customRole = AccessRoleSchema.parse({
    id: SECONDARY_CUSTOM_ROLE_ID,
    workspaceId: SECONDARY_WORKSPACE_ID,
    name: 'Harbor Manager',
    description: 'Scoped fixture role for workspace isolation checks.',
    builtInRole: null,
    isLocked: false,
    archivedAt: null,
    createdAt: SEED_TIMESTAMP,
    updatedAt: SEED_TIMESTAMP,
  });
  const customGrants = (['orders:read', 'orders:write'] as const).map(
    (permission) =>
      AccessGrantSchema.parse({
        id: `${SECONDARY_CUSTOM_ROLE_ID}:${permission}`,
        workspaceId: SECONDARY_WORKSPACE_ID,
        roleId: SECONDARY_CUSTOM_ROLE_ID,
        permission,
        resource: ACCESS_PERMISSION_SPECS[permission].resource,
        action: ACCESS_PERMISSION_SPECS[permission].action,
        effect: 'ALLOW',
        createdAt: SEED_TIMESTAMP,
      }),
  );

  return {
    workspaces: [defaultWorkspace, secondaryWorkspace],
    users: parsedUsers,
    accessRoles: [...roles, ...secondaryRoles, customRole],
    accessGrants: [...grants, ...secondaryGrants, ...customGrants],
    userRoleAssignments,
    pinCredentials: PinCredentialMetadataSchema.array().parse([
      ...pinCredentials.map((entry) => ({ ...entry })),
      {
        userId: 'u-owner-harbor',
        algorithm: 'PBKDF2-SHA256',
        iterations: 100_000,
        salt: 'salt-u-owner-harbor',
        hash: '3bdbaeceb2dc8d50b60c535f14a8c4ed215e56e2ca0d98ec023f6d5fc9c4dfa1',
        failedAttempts: 0,
        cooldownUntil: null,
        enrolledAt: SEED_TIMESTAMP,
        updatedAt: SEED_TIMESTAMP,
      },
      {
        userId: 'u-cashier-harbor',
        algorithm: 'PBKDF2-SHA256',
        iterations: 100_000,
        salt: 'salt-u-cashier-harbor',
        hash: 'd10da99ca9eea66bf0491e526e4841d75d9b73e83a5e1780b609309a8b0e46a4',
        failedAttempts: 0,
        cooldownUntil: null,
        enrolledAt: SEED_TIMESTAMP,
        updatedAt: SEED_TIMESTAMP,
      },
      {
        userId: 'u-manager-harbor',
        algorithm: 'PBKDF2-SHA256',
        iterations: 100_000,
        salt: 'salt-u-manager-harbor',
        hash: 'b6041a62a5d3a6c2a8e4cd1253dff08c7dedabbf23f694ca89526e50880aae50',
        failedAttempts: 0,
        cooldownUntil: null,
        enrolledAt: SEED_TIMESTAMP,
        updatedAt: SEED_TIMESTAMP,
      },
    ]),
    activationProofs: activationProofs.map((entry) => ({ ...entry })),
    accessAuditEvents: AccessAuditEventSchema.array().parse([]),
    productCategories: [
      ...bindRecordsToWorkspace(
        ProductCategorySchema.array().parse(productCategories),
        DEFAULT_WORKSPACE_ID,
      ),
      secondaryCategory,
    ],
    products: [
      ...bindRecordsToWorkspace(
        ProductSchema.array().parse(products),
        DEFAULT_WORKSPACE_ID,
      ),
      secondaryProduct,
    ],
    payments: PaymentSchema.array().parse(payments),
    orders: [
      ...bindRecordsToWorkspace(
        OrderSchema.array().parse(orders),
        DEFAULT_WORKSPACE_ID,
      ),
      secondaryOrder,
    ],
    receipts: ReceiptSchema.array().parse(receipts),
    transactions: TransactionSchema.array().parse(transactions),
    transactionHistories:
      TransactionHistorySchema.array().parse(transactionHistories),
    posIcons: PosIconSchema.array().parse(POS_ICON_PRESETS),
    colors: ColorPresetSchema.array().parse(PRODUCT_CATEGORY_COLOR_PRESETS),
    images: bindRecordsToWorkspace(
      ImagePresetSchema.array().parse(imagePresets),
      DEFAULT_WORKSPACE_ID,
    ),
    imageTags: bindRecordsToWorkspace(
      ImageTagSchema.array().parse([]),
      DEFAULT_WORKSPACE_ID,
    ),
  };
}
