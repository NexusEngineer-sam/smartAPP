type BudgetAccessUser = { role: string; budgetPremiumUntil: Date | string | null };

export function hasBudgetPremiumAccess(user: BudgetAccessUser) {
  if (user.role === "ADMIN") return true;
  if (!user.budgetPremiumUntil) return false;
  return new Date(user.budgetPremiumUntil).getTime() > Date.now();
}
