export type NepAuditSignal = {
  id: string;
  actorId: string | null;
  action: string;
  entityType: string;
  entityId: string | null;
  createdAt: Date;
  actor: { name: string } | null;
};

export type NepDefenseFinding = {
  id: string;
  rule: string;
  severity: "HIGH" | "MEDIUM";
  title: string;
  summary: string;
  actor: string;
  count: number;
  windowMinutes: number;
  firstSeen: string;
  lastSeen: string;
  requiresHumanReview: true;
};

function isWithinWindow(createdAt: Date, now: number, windowMs: number): boolean {
  const age = now - createdAt.getTime();
  return Number.isFinite(age) && age >= 0 && age <= windowMs;
}

export function evaluateNepDefense(logs: NepAuditSignal[], now = Date.now()): NepDefenseFinding[] {
  const findings: NepDefenseFinding[] = [];
  const byActor = new Map<string, NepAuditSignal[]>();
  const byTarget = new Map<string, NepAuditSignal[]>();
  // Normalize ordering so firstSeen/lastSeen remain correct for every caller.
  const orderedLogs = [...logs].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());

  for (const item of orderedLogs) {
    if (item.actorId) byActor.set(item.actorId, [...(byActor.get(item.actorId) ?? []), item]);
    if (item.entityType === "User" && item.entityId) byTarget.set(item.entityId, [...(byTarget.get(item.entityId) ?? []), item]);
  }

  for (const [actorId, items] of byActor) {
    const actor = items[0]?.actor?.name || "Unknown administrator";
    const roleChanges = items.filter(x => x.action === "USER_ROLE_CHANGED" && isWithinWindow(x.createdAt, now, 15 * 60 * 1000));
    if (roleChanges.length >= 4) findings.push({
      id: "role-change-burst:" + actorId, rule: "ADMIN_ROLE_CHANGE_BURST", severity: "HIGH",
      title: "Unusual administrator role-change activity",
      summary: "Multiple account-role changes were recorded in a short period. Review the affected accounts and the administrator session.",
      actor, count: roleChanges.length, windowMinutes: 15,
      firstSeen: roleChanges[roleChanges.length - 1].createdAt.toISOString(),
      lastSeen: roleChanges[0].createdAt.toISOString(), requiresHumanReview: true,
    });

    const accountActions = items.filter(x => ["USER_DEACTIVATED", "USER_ACTIVATED"].includes(x.action) && isWithinWindow(x.createdAt, now, 10 * 60 * 1000));
    if (accountActions.length >= 6) findings.push({
      id: "account-action-burst:" + actorId, rule: "ADMIN_ACCOUNT_ACTION_BURST", severity: "MEDIUM",
      title: "High volume of account access changes",
      summary: "Several account activation or suspension actions occurred in a short period. Confirm each action was authorized.",
      actor, count: accountActions.length, windowMinutes: 10,
      firstSeen: accountActions[accountActions.length - 1].createdAt.toISOString(),
      lastSeen: accountActions[0].createdAt.toISOString(), requiresHumanReview: true,
    });

    const botCommands = items.filter(x => x.action === "ADMIN_BOT_COMMAND" && isWithinWindow(x.createdAt, now, 10 * 60 * 1000));
    if (botCommands.length >= 10) findings.push({
      id: "admin-bot-burst:" + actorId, rule: "ADMIN_BOT_COMMAND_BURST", severity: "MEDIUM",
      title: "Unusual ADMIN BOT command frequency",
      summary: "The administrator account issued many ADMIN BOT commands in a short period. Review the command history and session.",
      actor, count: botCommands.length, windowMinutes: 10,
      firstSeen: botCommands[botCommands.length - 1].createdAt.toISOString(),
      lastSeen: botCommands[0].createdAt.toISOString(), requiresHumanReview: true,
    });
  }

  for (const [targetId, items] of byTarget) {
    const changes = items.filter(x => x.action === "USER_ROLE_CHANGED" && isWithinWindow(x.createdAt, now, 30 * 60 * 1000));
    const actors = new Set(changes.map(x => x.actorId).filter(Boolean));
    if (changes.length >= 3 && actors.size >= 2) findings.push({
      id: "multi-admin-role-changes:" + targetId, rule: "MULTI_ADMIN_ROLE_CHANGE", severity: "HIGH",
      title: "Repeated role changes on one account",
      summary: "More than one administrator changed this account's role repeatedly. Verify the final role and approval history.",
      actor: actors.size + " administrators", count: changes.length, windowMinutes: 30,
      firstSeen: changes[changes.length - 1].createdAt.toISOString(),
      lastSeen: changes[0].createdAt.toISOString(), requiresHumanReview: true,
    });
  }

  return findings.sort((a, b) => a.severity === b.severity ? b.count - a.count : a.severity === "HIGH" ? -1 : 1);
}
