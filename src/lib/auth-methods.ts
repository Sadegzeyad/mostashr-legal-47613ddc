export const AUTH_METHODS_KEY = "auth_methods_config";
export const DEFAULT_AUTH_METHODS = { phone: true, email: true, google: true, apple: true };
export type AuthMethods = typeof DEFAULT_AUTH_METHODS;
export function normalizeAuthMethods(value: unknown): AuthMethods {
  const row = value && typeof value === "object" ? value as Record<string, unknown> : {};
  return { phone: row["phone"] !== false, email: row["email"] !== false, google: row["google"] !== false, apple: row["apple"] !== false };
}
export function passwordStrength(value: string) {
  return Number(value.length >= 8) + Number(/[a-z]/.test(value) && /[A-Z]/.test(value)) + Number(/\d/.test(value)) + Number(/[^a-zA-Z\d]/.test(value));
}
export function requiresSocialProfileCompletion(provider: unknown, phone: unknown) {
  return (provider === "google" || provider === "apple") && !(typeof phone === "string" && phone.trim());
}
