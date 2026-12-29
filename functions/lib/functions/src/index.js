"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.verifyTotpChallenge = exports.updateWorkspaceTransferPermission = exports.unlockPassword = exports.transferWorkspaceAccess = exports.suspendMembership = exports.signOut = exports.revokeSession = exports.revokeMembership = exports.revokeInvitation = exports.revokeAccountAccess = exports.requestPasswordReset = exports.reissueInvitation = exports.refreshSession = exports.readSession = exports.performAdminSupportRecovery = exports.lockSession = exports.listWorkspaceMemberships = exports.listInvitations = exports.listAuthAuditEvents = exports.issueInvitation = exports.initiateAdminPasswordReset = exports.establishSession = exports.enrollTotp = exports.consumeInvitation = exports.changePassword = exports.bootstrapFirstAdmin = void 0;
/**
 * Phase 00 trusted Cloud Functions boundary entrypoint
 * (FIREBASE-ARCHITECTURE.md §5). Handler names follow the §5 table;
 * `recoverAdminSupport` from the domain contract is deployed as
 * `performAdminSupportRecovery`, and client-side Firebase Auth
 * sign-in is completed server-side by `establishSession`.
 */
var handlers_1 = require("./handlers");
Object.defineProperty(exports, "bootstrapFirstAdmin", { enumerable: true, get: function () { return handlers_1.bootstrapFirstAdmin; } });
Object.defineProperty(exports, "changePassword", { enumerable: true, get: function () { return handlers_1.changePassword; } });
Object.defineProperty(exports, "consumeInvitation", { enumerable: true, get: function () { return handlers_1.consumeInvitation; } });
Object.defineProperty(exports, "enrollTotp", { enumerable: true, get: function () { return handlers_1.enrollTotp; } });
Object.defineProperty(exports, "establishSession", { enumerable: true, get: function () { return handlers_1.establishSession; } });
Object.defineProperty(exports, "initiateAdminPasswordReset", { enumerable: true, get: function () { return handlers_1.initiateAdminPasswordReset; } });
Object.defineProperty(exports, "issueInvitation", { enumerable: true, get: function () { return handlers_1.issueInvitation; } });
Object.defineProperty(exports, "listAuthAuditEvents", { enumerable: true, get: function () { return handlers_1.listAuthAuditEvents; } });
Object.defineProperty(exports, "listInvitations", { enumerable: true, get: function () { return handlers_1.listInvitations; } });
Object.defineProperty(exports, "listWorkspaceMemberships", { enumerable: true, get: function () { return handlers_1.listWorkspaceMemberships; } });
Object.defineProperty(exports, "lockSession", { enumerable: true, get: function () { return handlers_1.lockSession; } });
Object.defineProperty(exports, "performAdminSupportRecovery", { enumerable: true, get: function () { return handlers_1.performAdminSupportRecovery; } });
Object.defineProperty(exports, "readSession", { enumerable: true, get: function () { return handlers_1.readSession; } });
Object.defineProperty(exports, "refreshSession", { enumerable: true, get: function () { return handlers_1.refreshSession; } });
Object.defineProperty(exports, "reissueInvitation", { enumerable: true, get: function () { return handlers_1.reissueInvitation; } });
Object.defineProperty(exports, "requestPasswordReset", { enumerable: true, get: function () { return handlers_1.requestPasswordReset; } });
Object.defineProperty(exports, "revokeAccountAccess", { enumerable: true, get: function () { return handlers_1.revokeAccountAccess; } });
Object.defineProperty(exports, "revokeInvitation", { enumerable: true, get: function () { return handlers_1.revokeInvitation; } });
Object.defineProperty(exports, "revokeMembership", { enumerable: true, get: function () { return handlers_1.revokeMembership; } });
Object.defineProperty(exports, "revokeSession", { enumerable: true, get: function () { return handlers_1.revokeSession; } });
Object.defineProperty(exports, "signOut", { enumerable: true, get: function () { return handlers_1.signOut; } });
Object.defineProperty(exports, "suspendMembership", { enumerable: true, get: function () { return handlers_1.suspendMembership; } });
Object.defineProperty(exports, "transferWorkspaceAccess", { enumerable: true, get: function () { return handlers_1.transferWorkspaceAccess; } });
Object.defineProperty(exports, "unlockPassword", { enumerable: true, get: function () { return handlers_1.unlockPassword; } });
Object.defineProperty(exports, "updateWorkspaceTransferPermission", { enumerable: true, get: function () { return handlers_1.updateWorkspaceTransferPermission; } });
Object.defineProperty(exports, "verifyTotpChallenge", { enumerable: true, get: function () { return handlers_1.verifyTotpChallenge; } });
//# sourceMappingURL=index.js.map