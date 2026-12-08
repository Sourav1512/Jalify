import AuditLog from '../models/AuditLog.js';

export async function recordAuditLog({
  actor = null,
  actorRole = 'system',
  action,
  targetResource,
  targetId = null,
  metadata = {},
  ipAddress = null,
}) {
  try {
    await AuditLog.create({
      actor,
      actorRole,
      action,
      targetResource,
      targetId: targetId ? String(targetId) : null,
      metadata,
      ipAddress,
    });
  } catch (err) {
    console.error('[AuditLog Error]', err.message);
  }
}
