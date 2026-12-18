const endpoint = process.env.NEXUS_APP_URL || "https://smartapp-d4va.onrender.com";
const secret = process.env.NEXUS_REMINDER_CRON_SECRET;

if (!secret) {
  console.error("NEXUS_REMINDER_CRON_SECRET is not configured.");
  process.exit(1);
}

try {
  const response = await fetch(new URL("/api/jobs/reminders", endpoint), {
    method: "POST",
    headers: { Authorization: `Bearer ${secret}` },
    signal: AbortSignal.timeout(120_000),
  });
  const body = await response.text();
  console.log(`Reminder job returned HTTP ${response.status}: ${body}`);
  if (!response.ok) process.exit(1);
} catch (error) {
  console.error("NEXUS reminder request failed:", error);
  process.exit(1);
}
