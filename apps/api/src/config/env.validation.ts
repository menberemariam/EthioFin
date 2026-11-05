export function validateEnvironment(
  values: Record<string, unknown>,
): Record<string, unknown> {
  const port = Number(values.API_PORT ?? 3000);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error("API_PORT must be an integer between 1 and 65535");
  }

  for (const key of [
    "DATABASE_URL",
    "JWT_ACCESS_SECRET",
    "JWT_REFRESH_SECRET",
  ]) {
    if (typeof values[key] !== "string" || values[key].length === 0) {
      throw new Error(`${key} is required`);
    }
  }

  const accessSecret = values.JWT_ACCESS_SECRET as string;
  const refreshSecret = values.JWT_REFRESH_SECRET as string;
  if (accessSecret.length < 32 || refreshSecret.length < 32) {
    throw new Error("JWT secrets must be at least 32 characters long");
  }
  if (accessSecret === refreshSecret) {
    throw new Error("JWT_ACCESS_SECRET and JWT_REFRESH_SECRET must differ");
  }

  return { ...values, API_PORT: port };
}
