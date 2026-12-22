export function isCreativeOwner(userId: string, configuredOwnerId = process.env.NEXUS_CREATIVE_OWNER_USER_ID): boolean {
  const ownerId = configuredOwnerId?.trim();
  return Boolean(userId && ownerId && userId === ownerId);
}
