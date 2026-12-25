/**
 * SAM BOT capability registry and policy gate.
 *
 * This module deliberately does not execute tools. A capability must remain
 * disabled until its backing NEXUS route, authorization rules, side effects,
 * and integration tests have been reviewed and documented.
 */

export type SamBotRisk = "READ_ONLY" | "LOW" | "MEDIUM" | "HIGH";

export const SAM_BOT_CAPABILITIES = {
  READ_MY_PROFILE: {
    risk: "READ_ONLY",
    requiresConfirmation: false,
    enabled: false,
    description: "Read a minimal profile for the authenticated account.",
  },
  READ_MY_SCHEDULE: {
    risk: "READ_ONLY",
    requiresConfirmation: false,
    enabled: false,
    description: "Read the authenticated account's personal schedule.",
  },
  READ_MY_EXPENSE_SUMMARY: {
    risk: "READ_ONLY",
    requiresConfirmation: false,
    enabled: false,
    description: "Read a summary of the authenticated account's own expenses.",
  },
  CREATE_REMINDER: {
    risk: "LOW",
    requiresConfirmation: true,
    enabled: false,
    description: "Create a reminder after the user reviews its exact details.",
  },
  LOG_EXPENSE: {
    risk: "MEDIUM",
    requiresConfirmation: true,
    enabled: false,
    description: "Create a financial record after explicit confirmation.",
  },
  SEND_MESSAGE: {
    risk: "HIGH",
    requiresConfirmation: true,
    enabled: false,
    description: "Send a message only after recipient and exact content confirmation.",
  },
  PUBLISH_POST: {
    risk: "HIGH",
    requiresConfirmation: true,
    enabled: false,
    description: "Publish user-visible content only after exact-content confirmation.",
  },
} as const satisfies Record<string, {
  risk: SamBotRisk;
  requiresConfirmation: boolean;
  enabled: boolean;
  description: string;
}>;

export type SamBotCapabilityName = keyof typeof SAM_BOT_CAPABILITIES;

export type SamBotToolDecision =
  | { allowed: true; capability: SamBotCapabilityName; risk: SamBotRisk; requiresConfirmation: boolean }
  | { allowed: false; code: "UNKNOWN_CAPABILITY" | "CAPABILITY_DISABLED" | "INVALID_PRINCIPAL"; reason: string };

/**
 * Fail-closed policy check. The caller must pass the authenticated server-side
 * principal; never pass a user ID supplied by the browser or model.
 */
export function evaluateSamBotCapability(input: {
  capability: string;
  authenticatedUserId: string | null | undefined;
  resourceOwnerId?: string | null;
}): SamBotToolDecision {
  if (!input.authenticatedUserId || (input.resourceOwnerId && input.resourceOwnerId !== input.authenticatedUserId)) {
    return {
      allowed: false,
      code: "INVALID_PRINCIPAL",
      reason: "A valid authenticated account scope is required.",
    };
  }

  if (!Object.prototype.hasOwnProperty.call(SAM_BOT_CAPABILITIES, input.capability)) {
    return {
      allowed: false,
      code: "UNKNOWN_CAPABILITY",
      reason: "This SAM BOT capability is not registered.",
    };
  }

  const capability = SAM_BOT_CAPABILITIES[input.capability as SamBotCapabilityName];
  if (!capability.enabled) {
    return {
      allowed: false,
      code: "CAPABILITY_DISABLED",
      reason: "This capability is not enabled until its NEXUS integration has passed security and runtime verification.",
    };
  }

  return {
    allowed: true,
    capability: input.capability as SamBotCapabilityName,
    risk: capability.risk,
    requiresConfirmation: capability.requiresConfirmation,
  };
}
