"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.PHASE_10_ADDED_PERMISSIONS = exports.CAPABILITY_TO_ACCESS_PERMISSION = exports.CONSOLE_CAPABILITIES = void 0;
exports.toAccessPermission = toAccessPermission;
exports.CONSOLE_CAPABILITIES = [
    'orders.read',
    'orders.write',
    'orders.filter.any-date',
    'images.read',
    'catalog.manage',
    'images.manage',
    'settings.access',
];
/** Explicit Phase 10 migration map from legacy static capabilities to closed (resource, action) keys. */
exports.CAPABILITY_TO_ACCESS_PERMISSION = {
    'orders.read': 'orders:read',
    'orders.write': 'orders:write',
    'orders.filter.any-date': 'orders:filter-any-date',
    'images.read': 'images:read',
    'catalog.manage': 'catalog:manage',
    'images.manage': 'images:manage',
    'settings.access': 'settings:access',
};
/** New Phase 10 permissions added beyond the Phase 5 static capability baseline. */
exports.PHASE_10_ADDED_PERMISSIONS = [
    'users:manage',
    'access:manage',
    'translations:manage',
    'widgets:active-orders:read',
    'widgets:shift-summary:read',
];
function toAccessPermission(permission) {
    if (permission in exports.CAPABILITY_TO_ACCESS_PERMISSION) {
        return exports.CAPABILITY_TO_ACCESS_PERMISSION[permission];
    }
    return permission;
}
//# sourceMappingURL=access-policy.js.map