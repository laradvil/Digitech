"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.resolveTransactionReportScope = resolveTransactionReportScope;
/**
 * Resolve a report read scope from the trusted actor, active workspace, and
 * effective grants. Repository implementations must call this at each read.
 */
function resolveTransactionReportScope(params) {
    const { actor, activeWorkspaceId, permissions } = params;
    if (!actor ||
        actor.status !== 'ACTIVE' ||
        !permissions.has('reports:read') ||
        activeWorkspaceId === null) {
        return { kind: 'denied' };
    }
    if (actor.role === 'ADMIN') {
        return {
            kind: 'workspace',
            workspaceId: activeWorkspaceId,
            todayOnly: false,
        };
    }
    if (actor.workspaceId !== activeWorkspaceId) {
        return { kind: 'denied' };
    }
    if (actor.role !== 'CASHIER' && permissions.has('orders:filter-any-date')) {
        return {
            kind: 'workspace',
            workspaceId: activeWorkspaceId,
            todayOnly: false,
        };
    }
    // Without an explicit workspace-wide date grant, reads stay self-scoped and Today-only.
    return {
        kind: 'cashier',
        workspaceId: activeWorkspaceId,
        cashierId: actor.id,
        todayOnly: true,
    };
}
//# sourceMappingURL=transaction-report-scope.js.map