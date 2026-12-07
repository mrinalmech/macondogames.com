// The contact form and the newsletter sign-up accept an address by this rule.
export const emailMax = 254;

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function isEmail(value: string) {
  return value.length <= emailMax && emailPattern.test(value);
}
