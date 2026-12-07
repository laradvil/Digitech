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
} from '@lib/shared-domain';
import {
  AccessAuditEventSchema,
  ColorPresetSchema,
  DEFAULT_WORKSPACE_ID,
  ImagePresetSchema,
  ImageTagSchema,
  OrderSchema,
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
} from '@lib/shared-domain';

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
  const parsedUsers = UserSchema.array().parse(users);
  const { roles, grants } = createBuiltInRolesAndGrantsSeed(
    defaultWorkspace.id,
    SEED_TIMESTAMP,
  );
  const userRoleAssignments = parsedUsers.map((user) =>
    createUserRoleAssignmentSeed(user, 'u-admin', SEED_TIMESTAMP),
  );

  return {
    workspaces: [defaultWorkspace],
    users: parsedUsers,
    accessRoles: roles,
    accessGrants: grants,
    userRoleAssignments,
    pinCredentials: pinCredentials.map((entry) => ({ ...entry })),
    activationProofs: activationProofs.map((entry) => ({ ...entry })),
    accessAuditEvents: AccessAuditEventSchema.array().parse([]),
    productCategories: bindRecordsToWorkspace(
      ProductCategorySchema.array().parse(productCategories),
      DEFAULT_WORKSPACE_ID,
    ),
    products: bindRecordsToWorkspace(
      ProductSchema.array().parse(products),
      DEFAULT_WORKSPACE_ID,
    ),
    payments: PaymentSchema.array().parse(payments),
    orders: bindRecordsToWorkspace(
      OrderSchema.array().parse(orders),
      DEFAULT_WORKSPACE_ID,
    ),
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
