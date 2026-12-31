import {
  bindRecordsToWorkspace,
  createBuiltInRolesAndGrantsSeed,
  createDefaultWorkspaceSeed,
  createUserRoleAssignmentSeed,
} from '@console/domain';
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
  PasswordCredentialMetadata,
  Product,
  ProductCategory,
  Receipt,
  Transaction,
  TransactionHistory,
  User,
  UserRoleAssignment,
  Workspace,
  WorkspaceId,
  WorkspacePosIcon,
} from '@console/domain';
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
  PasswordCredentialMetadataSchema,
  PaymentSchema,
  POS_ICON_PRESETS,
  WorkspacePosIconSchema,
  PRODUCT_CATEGORY_COLOR_PRESETS,
  ProductCategorySchema,
  ProductSchema,
  ReceiptSchema,
  TransactionHistorySchema,
  TransactionSchema,
  UserSchema,
  UserRoleAssignmentSchema,
  WorkspaceSchema,
} from '@console/domain';
import { TimeUtil } from '@shared/utils';

import { activationProofs, passwordCredentials } from './access';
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

const secondaryImageTag = ImageTagSchema.parse({
  id: 'tag-harbor',
  workspaceId: SECONDARY_WORKSPACE_ID,
  name: 'Harbor Assets',
  color: '#00F0FF',
  createdAt: SEED_TIMESTAMP,
});

const secondaryImage = ImagePresetSchema.parse({
  id: 'img-harbor',
  workspaceId: SECONDARY_WORKSPACE_ID,
  label: 'Harbor Coffee',
  imagePath: 'https://images.example.test/harbor-coffee.webp',
  url: 'https://images.example.test/harbor-coffee.webp',
  tagIds: [secondaryImageTag.id],
  createdAt: SEED_TIMESTAMP,
});

const secondaryOrderTimestamp = TimeUtil.toUTCNoMs(new Date());
const secondaryOrder = OrderSchema.parse({
  id: 'ord-harbor-001',
  workspaceId: SECONDARY_WORKSPACE_ID,
  customerName: 'Harbor Guest',
  cashierId: 'u-cashier-harbor',
  status: 'PAID',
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
  taxRatePercent: 0,
  total: 18_000,
  createdAt: secondaryOrderTimestamp,
  updatedAt: secondaryOrderTimestamp,
});

const secondaryPayment = PaymentSchema.parse({
  id: 'pay-harbor-001',
  workspaceId: SECONDARY_WORKSPACE_ID,
  orderId: secondaryOrder.id,
  method: 'CASH',
  amountDue: secondaryOrder.total,
  amountPaid: secondaryOrder.total,
  change: 0,
  status: 'SUCCESS',
  paidAt: secondaryOrder.updatedAt,
});

const secondaryTransaction = TransactionSchema.parse({
  id: 'trx-harbor-001',
  workspaceId: SECONDARY_WORKSPACE_ID,
  orderId: secondaryOrder.id,
  paymentId: secondaryPayment.id,
  status: 'SUCCEEDED',
  total: secondaryOrder.total,
  receiptId: 'rcpt-harbor-001',
  cashierId: secondaryOrder.cashierId,
  completedAt: secondaryOrder.updatedAt,
});

const secondaryReceipt = ReceiptSchema.parse({
  id: 'rcpt-harbor-001',
  transactionId: secondaryTransaction.id,
  receiptNumber: 'INV-20260120-HARBOR-0001',
  orderId: secondaryOrder.id,
  storeName: 'Harbor Cafe',
  cashierName: 'Harbor Cashier',
  customerName: secondaryOrder.customerName,
  lines: secondaryOrder.items.map(
    ({ name, quantity, unitPrice, subtotal }) => ({
      name,
      quantity,
      unitPrice,
      subtotal,
    }),
  ),
  subtotal: secondaryOrder.subtotal,
  discount: secondaryOrder.discount,
  tax: secondaryOrder.tax,
  taxRatePercent: secondaryOrder.taxRatePercent,
  total: secondaryOrder.total,
  paymentMethod: 'CASH',
  amountPaid: secondaryOrder.total,
  change: 0,
  issuedAt: secondaryOrder.updatedAt,
});

const secondaryHistory = TransactionHistorySchema.parse({
  workspaceId: SECONDARY_WORKSPACE_ID,
  transaction: secondaryTransaction,
  order: secondaryOrder,
  payment: secondaryPayment,
  receipt: secondaryReceipt,
});

export interface Seed {
  workspaces: Workspace[];
  users: User[];
  accessRoles: AccessRole[];
  accessGrants: AccessGrant[];
  userRoleAssignments: UserRoleAssignment[];
  passwordCredentials: PasswordCredentialMetadata[];
  activationProofs: ActivationProofMetadata[];
  accessAuditEvents: AccessAuditEvent[];
  products: Product[];
  productCategories: ProductCategory[];
  payments: Payment[];
  orders: Order[];
  transactions: Transaction[];
  receipts: Receipt[];
  transactionHistories: TransactionHistory[];
  posIcons: WorkspacePosIcon[];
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
    passwordCredentials: PasswordCredentialMetadataSchema.array().parse([
      ...passwordCredentials.map((entry) => ({ ...entry })),
      {
        userId: 'u-owner-harbor',
        algorithm: 'PBKDF2-SHA256',
        iterations: 100_000,
        salt: 'salt-u-owner-harbor',
        hash: '567668129be1ce89da6e7613afd5e459c846ea81bd2159b219c80140ea7606d7',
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
        hash: '8f0486795ad2ed25493232debfbeeb2c6338037a4b57a130595dc647d',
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
        hash: 'f19ee5db51c638eb22c31f442afdb4edd539936480e0cc6395031f7f72b83756',
        failedAttempts: 0,
        cooldownUntil: null,
        enrolledAt: SEED_TIMESTAMP,
        updatedAt: SEED_TIMESTAMP,
      },
    ]),
    activationProofs: activationProofs.map((entry) => ({ ...entry })),
    accessAuditEvents: AccessAuditEventSchema.array().parse([
      {
        id: 'audit-harbor-seed',
        workspaceId: SECONDARY_WORKSPACE_ID,
        actorId: 'u-admin',
        action: 'ROLE_CREATED',
        targetType: 'ROLE',
        targetId: SECONDARY_CUSTOM_ROLE_ID,
        summary: 'Seeded Harbor workspace access fixture.',
        timestamp: SEED_TIMESTAMP,
      },
    ]),
    productCategories: [
      ...ProductCategorySchema.array().parse(
        bindRecordsToWorkspace(productCategories, DEFAULT_WORKSPACE_ID),
      ),
      secondaryCategory,
    ],
    products: [
      ...ProductSchema.array().parse(
        bindRecordsToWorkspace(products, DEFAULT_WORKSPACE_ID),
      ),
      secondaryProduct,
    ],
    payments: [
      ...PaymentSchema.array().parse(
        bindRecordsToWorkspace(payments, DEFAULT_WORKSPACE_ID),
      ),
      secondaryPayment,
    ],
    orders: [
      ...OrderSchema.array().parse(
        bindRecordsToWorkspace(orders, DEFAULT_WORKSPACE_ID),
      ),
      secondaryOrder,
    ],
    receipts: [...ReceiptSchema.array().parse(receipts), secondaryReceipt],
    transactions: [
      ...TransactionSchema.array().parse(
        bindRecordsToWorkspace(transactions, DEFAULT_WORKSPACE_ID),
      ),
      secondaryTransaction,
    ],
    transactionHistories: [
      ...TransactionHistorySchema.array().parse(
        transactionHistories.map((history) => ({
          ...history,
          workspaceId: history.order.workspaceId ?? DEFAULT_WORKSPACE_ID,
        })),
      ),
      secondaryHistory,
    ],
    posIcons: WorkspacePosIconSchema.array().parse(
      [DEFAULT_WORKSPACE_ID, SECONDARY_WORKSPACE_ID].flatMap((workspaceId) =>
        POS_ICON_PRESETS.map((icon) => ({
          id: `${workspaceId}:icon:${icon}`,
          workspaceId,
          icon,
        })),
      ),
    ),
    colors: ColorPresetSchema.array().parse(PRODUCT_CATEGORY_COLOR_PRESETS),
    images: [
      ...ImagePresetSchema.array().parse(
        bindRecordsToWorkspace(imagePresets, DEFAULT_WORKSPACE_ID),
      ),
      secondaryImage,
    ],
    imageTags: bindRecordsToWorkspace(
      ImageTagSchema.array().parse([]),
      DEFAULT_WORKSPACE_ID,
    ).concat(secondaryImageTag),
  };
}
