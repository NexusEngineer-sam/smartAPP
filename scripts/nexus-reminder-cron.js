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
    signal: AbortSignal.timeout(45_000),
  });
  const body = await response.text();
  if (!response.ok) {
    console.error(`Reminder job returned HTTP ${response.status}: ${body}`);
    process.exit(1);
  }
  let result;
  try {
    result = JSON.parse(body);
  } catch {
    console.error("Reminder job returned a non-JSON response:", body);
    process.exit(1);
  }
  if (result?.ok !== true) {
    console.error("Reminder job did not confirm success:", body);
    process.exit(1);
  }
  console.log("NEXUS reminder scheduler completed:", JSON.stringify({
    eventsChecked: result.eventsChecked,
    personalSchedulesChecked: result.personalSchedulesChecked,
    notificationsCreated: result.notificationsCreated,
    pushConfigured: result.pushConfigured === true,
  }));
  if (result.pushConfigured !== true) {
    console.warn("Push is not configured. In-app notifications can still be created, but device push delivery is unavailable until VAPID environment variables are configured on Render.");
  }
} catch (error) {
  console.error("NEXUS reminder request failed:", error);
  process.exit(1);
}
