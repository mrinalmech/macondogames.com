import { isEmail } from "@/lib/email";

// The banner and its server action both check the address with this rule.
export function emailError(raw: string) {
  const value = raw.trim();
  if (!value) return "Enter your email.";
  if (!isEmail(value)) return "That email doesn't look right.";
  return undefined;
}
