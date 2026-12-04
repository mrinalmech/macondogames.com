// The form and the server action both check a message with these rules,
// so an error the browser shows is the same one the server would return.

export const topics = [
  { value: "press", label: "Press" },
  { value: "business", label: "Business / publishing" },
  { value: "support", label: "Bug or player support" },
  { value: "other", label: "Other" },
] as const;

export const nameMax = 100;
export const emailMax = 254;
export const messageMin = 20;
export const messageMax = 5000;

export const fieldNames = ["name", "email", "topic", "message"] as const;

export type FieldName = (typeof fieldNames)[number];
export type Fields = Record<FieldName, string>;
export type FieldErrors = Partial<Record<FieldName, string>>;

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function fieldError(name: FieldName, raw: string) {
  const value = raw.trim();

  switch (name) {
    case "name":
      if (!value) return "Enter your name.";
      if (value.length > nameMax) return `Keep it under ${nameMax} characters.`;
      return undefined;
    case "email":
      if (!value) return "Enter your email so we can reply.";
      if (value.length > emailMax || !emailPattern.test(value)) {
        return "That email doesn't look right.";
      }
      return undefined;
    case "topic":
      if (!topics.some((topic) => topic.value === value)) return "Pick a topic.";
      return undefined;
    case "message":
      if (!value) return "Write a message.";
      if (value.length < messageMin) return `Write at least ${messageMin} characters.`;
      if (value.length > messageMax) return `Keep it under ${messageMax} characters.`;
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
