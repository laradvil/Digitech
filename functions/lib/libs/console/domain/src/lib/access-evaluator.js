"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.isActorWorkspaceAuthorized = isActorWorkspaceAuthorized;
exports.resolveActorScopeWorkspaceId = resolveActorScopeWorkspaceId;
exports.evaluateUserPermissions = evaluateUserPermissions;
exports.hasEvaluatedPermission = hasEvaluatedPermission;
exports.resolveLandingRoute = resolveLandingRoute;
exports.missingSubsetPermissions = missingSubsetPermissions;
exports.canActorAssignRole = canActorAssignRole;
exports.countActiveWorkspaceOwners = countActiveWorkspaceOwners;
const access_policy_1 = require("./access-policy");
const constants_1 = require("./constants");
const schemas_1 = require("./schemas");
function isActorWorkspaceAuthorized(actor, targetWorkspaceId) {
    if (!actor || actor.status !== 'ACTIVE')
        return false;
    if (actor.role === 'ADMIN')
        return true;
    if (targetWorkspaceId === null)
        return false;
    return actor.workspaceId === targetWorkspaceId;
}
function resolveActorScopeWorkspaceId(actor) {
    if (!actor)
        return null;
    return actor.role === 'ADMIN' ? null : actor.workspaceId;
}
function evaluateUserPermissions(actor, snapshot) {
    if (!actor || actor.status !== 'ACTIVE') {
        return new Set();
    }
    if (actor.role !== 'ADMIN') {
        if (!actor.workspaceId)
            return new Set();
        if (snapshot.activeWorkspaceId !== null &&
            actor.workspaceId !== snapshot.activeWorkspaceId) {
            return new Set();
        }
    }
    const scopeWorkspaceId = resolveActorScopeWorkspaceId(actor);
    const assignment = snapshot.assignments.find((entry) => entry.userId === actor.id && entry.workspaceId === scopeWorkspaceId);
    if (!assignment) {
        return new Set();
    }
    const role = snapshot.roles.find((entry) => entry.id === assignment.roleId &&
        entry.workspaceId === scopeWorkspaceId &&
        entry.archivedAt === null);
    if (!role) {
        return new Set();
    }
    const permissions = new Set();
    for (const grant of snapshot.grants) {
        if (grant.roleId === role.id &&
            grant.workspaceId === scopeWorkspaceId &&
            grant.effect === 'ALLOW' &&
            grant.permission in schemas_1.ACCESS_PERMISSION_SPECS) {
            permissions.add(grant.permission);
        }
    }
    return permissions;
}
function hasEvaluatedPermission(actor, snapshot, permission) {
    const normalized = (0, access_policy_1.toAccessPermission)(permission);
    return evaluateUserPermissions(actor, snapshot).has(normalized);
}
function resolveLandingRoute(permissions) {
    for (const entry of schemas_1.LANDING_ROUTE_CAPABILITY_ORDER) {
        if (permissions.has(entry.permission)) {
            return entry.route;
        }
    }
    return `${constants_1.CONSOLE_BASE_URL}/no-destination`;
}
function missingSubsetPermissions(actorPermissions, requestedPermissions) {
    return requestedPermissions.filter((permission) => !actorPermissions.has(permission));
}
function canActorAssignRole(params) {
    const { actor, actorPermissions, role, rolePermissions, targetWorkspaceId } = params;
    if (actor.status !== 'ACTIVE') {
        return { allowed: false, reason: 'Actor account must be active.' };
    }
    if (role.archivedAt !== null) {
        return { allowed: false, reason: 'Cannot assign an archived role.' };
    }
    if (role.builtInRole === 'ADMIN' || role.workspaceId === null) {
        if (actor.role !== 'ADMIN') {
            return {
                allowed: false,
                reason: 'Workspace owners cannot assign the global ADMIN role.',
            };
        }
        if (targetWorkspaceId !== null) {
            return {
                allowed: false,
                reason: 'Global ADMIN role cannot be scoped to a single workspace.',
            };
        }
        return { allowed: true };
    }
    if (role.workspaceId !== targetWorkspaceId) {
        return {
            allowed: false,
            reason: 'Role does not belong to the target user scope.',
        };
    }
    if (actor.role !== 'ADMIN' && actor.workspaceId !== targetWorkspaceId) {
        return {
            allowed: false,
            reason: 'Cannot assign roles outside your workspace.',
        };
    }
    // Built-in workspace presets (CASHIER, OWNER) are assignable by authorized workspace admins
    // even when operational permissions like orders:write are withheld from OWNER.
    if (role.isLocked &&
        (role.builtInRole === 'CASHIER' || role.builtInRole === 'OWNER')) {
        return { allowed: true };
    }
    const disallowed = missingSubsetPermissions(actorPermissions, rolePermissions);
    if (disallowed.length > 0) {
        return {
            allowed: false,
            reason: `Cannot grant permissions outside your authority: ${disallowed.join(', ')}`,
        };
    }
    return { allowed: true };
}
function countActiveWorkspaceOwners(params) {
    const ownerRoleIds = new Set(params.roles
        .filter((role) => role.workspaceId === params.workspaceId &&
        role.builtInRole === 'OWNER' &&
        role.archivedAt === null)
        .map((role) => role.id));
    if (ownerRoleIds.size === 0)
        return 0;
    const activeUsersById = new Map(params.users
        .filter((user) => user.status === 'ACTIVE' &&
        user.workspaceId === params.workspaceId &&
        user.id !== params.excludingUserId)
        .map((user) => [user.id, user]));
    return params.assignments.filter((assignment) => assignment.workspaceId === params.workspaceId &&
        ownerRoleIds.has(assignment.roleId) &&
        activeUsersById.has(assignment.userId)).length;
}
//# sourceMappingURL=access-evaluator.js.map