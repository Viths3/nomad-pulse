export type Health = "up" | "down" | "unknown";
export function transition(
  previous: Health,
  ok: boolean,
  failures: number,
  successes: number,
) {
  const failureStreak = ok ? 0 : failures + 1;
  const successStreak = ok ? successes + 1 : 0;
  // Two failed samples open an incident. Two successful samples resolve it.
  const status: Health = ok
    ? previous === "down" && successStreak < 2
      ? "down"
      : "up"
    : failureStreak >= 2
      ? "down"
      : previous;
  return {
    status,
    failureStreak,
    successStreak,
    opened: status === "down" && previous !== "down",
    resolved: status === "up" && previous === "down",
  };
}
export function uptime(checks: { status: string }[]): number | null {
  return checks.length
    ? (checks.filter((check) => check.status === "up").length / checks.length) *
        100
    : null;
}
export function safeWindow(value: unknown) {
  return value === "7d" ? 7 : 1;
}
