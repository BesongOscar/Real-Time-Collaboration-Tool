const REQUIRED_KEYS = ["DATABASE_URL", "JWT_ACCESS_SECRET"] as const;

function toPositiveInt(value: unknown, fallback: number): number {
  const parsed =
    typeof value === "number"
      ? value
      : Number.parseInt(String(value ?? ""), 10);

  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

export function validateEnv(
  config: Record<string, unknown>,
): Record<string, unknown> {
  const errors: string[] = [];

  for (const key of REQUIRED_KEYS) {
    const value = config[key];
    if (typeof value !== "string" || value.trim().length === 0) {
      errors.push(`${key} is required`);
    }
  }

  const secret = String(config.JWT_ACCESS_SECRET ?? "");
  if (secret.length > 0 && secret.length < 32) {
    errors.push("JWT_ACCESS_SECRET must be at least 32 characters");
  }

  if (errors.length > 0) {
    throw new Error(`Invalid environment:\n- ${errors.join("\n- ")}`);
  }

  return {
    ...config,
    NODE_ENV: String(config.NODE_ENV ?? "development"),
    PORT: toPositiveInt(config.PORT, 4000),
    WEB_ORIGIN: String(config.WEB_ORIGIN ?? "http://localhost:3000"),
    JWT_ACCESS_TTL_SECONDS: toPositiveInt(config.JWT_ACCESS_TTL_SECONDS, 1800),
    REFRESH_TOKEN_TTL_DAYS: toPositiveInt(config.REFRESH_TOKEN_TTL_DAYS, 14),
    BCRYPT_ROUNDS: toPositiveInt(config.BCRYPT_ROUNDS, 12),
  };
}