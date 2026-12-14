import { isEmail } from "@/lib/email";

// The form and the server action both check a comment with these rules, so
// an error the browser shows is the same one the server would return.

export const nameMax = 80;
export const commentMin = 2;
export const commentMax = 3000;

// In the order the form shows them, so focus goes to the first one wrong.
export const fieldNames = ["comment", "name", "email"] as const;

export type FieldName = (typeof fieldNames)[number];
export type Fields = Record<FieldName, string>;
export type FieldErrors = Partial<Record<FieldName, string>>;

function fieldError(name: FieldName, raw: string) {
  const value = raw.trim();

  switch (name) {
    case "name":
      if (!value) return "Enter your name.";
      if (value.length > nameMax) return `Keep it under ${nameMax} characters.`;
      return undefined;
    case "email":
      if (!value) return "Enter your email.";
      if (!isEmail(value)) return "That email doesn't look right.";
      return undefined;
    case "comment":
      if (!value) return "Write a comment.";
      if (value.length < commentMin) return `Write at least ${commentMin} characters.`;
      if (value.length > commentMax) return `Keep it under ${commentMax} characters.`;
      return undefined;
  }
}

export function validate(fields: Fields) {
  const errors: FieldErrors = {};
  for (const name of fieldNames) {
    const error = fieldError(name, fields[name]);
    if (error) errors[name] = error;
  }
  return errors;
}
