export function logFailure(event: string, error: unknown) {
  const code = typeof error === "object" && error !== null && "code" in error ? String(error.code) : "unknown";
  // Do not log connection strings, credentials, SMTP messages or customer data.
  console.error(JSON.stringify({ event, code }));
}
