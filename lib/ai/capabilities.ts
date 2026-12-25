/**
 * SAM BOT capability registry and policy gate.
 * Read-only tools and narrowly scoped, user-confirmed schedule writes are enabled.
 */
export type SamBotRisk = "READ_ONLY" | "LOW" | "MEDIUM" | "HIGH";

export const SAM_BOT_CAPABILITIES = {
  READ_MY_PROFILE: { risk: "READ_ONLY", requiresConfirmation: false, enabled: true, description: "Read a minimal profile for the authenticated account." },
  READ_MY_SCHEDULE: { risk: "READ_ONLY", requiresConfirmation: false, enabled: true, description: "Read the authenticated account's upcoming timetable." },
  READ_MY_EXPENSE_SUMMARY: { risk: "READ_ONLY", requiresConfirmation: false, enabled: true, description: "Read a summary of the authenticated account's own expenses." },
  CREATE_STUDY_BLOCK: { risk: "LOW", requiresConfirmation: true, enabled: true, description: "Create a study block only after the user confirms its exact title and time." },
  CREATE_REMINDER: { risk: "LOW", requiresConfirmation: true, enabled: true, description: "Create a personal reminder only after the user confirms its exact title and time." },
  LOG_EXPENSE: { risk: "MEDIUM", requiresConfirmation: true, enabled: false, description: "Create a financial record after explicit confirmation." },
  SEND_MESSAGE: { risk: "HIGH", requiresConfirmation: true, enabled: false, description: "Send a message only after recipient and exact content confirmation." },
  PUBLISH_POST: { risk: "HIGH", requiresConfirmation: true, enabled: false, description: "Publish user-visible content only after exact-content confirmation." },
  CHANGE_SETTINGS: { risk: "HIGH", requiresConfirmation: true, enabled: false, description: "Change account settings only after showing the current and proposed values and receiving explicit confirmation." },
} as const satisfies Record<string, { risk: SamBotRisk; requiresConfirmation: boolean; enabled: boolean; description: string }>;

export type SamBotCapabilityName = keyof typeof SAM_BOT_CAPABILITIES;
export type SamBotToolDecision =
  | { allowed: true; capability: SamBotCapabilityName; risk: SamBotRisk; requiresConfirmation: boolean }
  | { allowed: false; code: "UNKNOWN_CAPABILITY" | "CAPABILITY_DISABLED" | "INVALID_PRINCIPAL"; reason: string };

/** The principal must come from the server-side session, never the model/client. */
export function evaluateSamBotCapability(input: {
  capability: string;
  authenticatedUserId: string | null | undefined;
  resourceOwnerId?: string | null;
}): SamBotToolDecision {
  if (!input.authenticatedUserId || (input.resourceOwnerId && input.resourceOwnerId !== input.authenticatedUserId)) {
    return { allowed: false, code: "INVALID_PRINCIPAL", reason: "A valid authenticated account scope is required." };
  }
  if (!Object.prototype.hasOwnProperty.call(SAM_BOT_CAPABILITIES, input.capability)) {
    return { allowed: false, code: "UNKNOWN_CAPABILITY", reason: "This SAM BOT capability is not registered." };
  }
  const capability = SAM_BOT_CAPABILITIES[input.capability as SamBotCapabilityName];
  if (!capability.enabled) return { allowed: false, code: "CAPABILITY_DISABLED", reason: "This capability is not enabled." };
  return {
    allowed: true,
    capability: input.capability as SamBotCapabilityName,
    risk: capability.risk,
    requiresConfirmation: capability.requiresConfirmation,
  };
}
