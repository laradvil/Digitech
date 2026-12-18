/**
 * Phase 00 trusted Cloud Functions boundary entrypoint
 * (FIREBASE-ARCHITECTURE.md §5). Handler names follow the §5 table;
 * `recoverAdminSupport` from the domain contract is deployed as
 * `performAdminSupportRecovery`, and client-side Firebase Auth
 * sign-in is completed server-side by `establishSession`.
 */
export {
  bootstrapFirstAdmin,
  changePassword,
  consumeInvitation,
  enrollTotp,
  establishSession,
  initiateAdminPasswordReset,
  issueInvitation,
  listAuthAuditEvents,
  listInvitations,
  listWorkspaceMemberships,
  lockSession,
  performAdminSupportRecovery,
  readSession,
  refreshSession,
  reissueInvitation,
  requestPasswordReset,
  revokeAccountAccess,
  revokeInvitation,
  revokeMembership,
  revokeSession,
  signOut,
  suspendMembership,
  transferWorkspaceAccess,
  unlockPassword,
  updateWorkspaceTransferPermission,
  verifyTotpChallenge,
} from './handlers';
