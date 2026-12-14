import { isEmail } from "@/lib/email";

// The form and the server action both check a comment with these rules, so
// an error the browser shows is the same one the server would return. The
// website field is "url": the bot trap already has "website".

export const nameMax = 80;
export const urlMax = 200;
export const commentMin = 2;
export const commentMax = 3000;

// In the order the form shows them, so focus goes to the first one wrong.
export const fieldNames = ["comment", "name", "email", "url"] as const;

export type FieldName = (typeof fieldNames)[number];
export type Fields = Record<FieldName, string>;
export type FieldErrors = Partial<Record<FieldName, string>>;

// A website is optional, and only a web address: a javascript: link on a
// commenter's name would run in every reader's tab.
export function isWebsite(value: string) {
  if (value.length > urlMax) return false;
  try {
    const url = new URL(value);
    return (url.protocol === "https:" || url.protocol === "http:") && url.hostname.includes(".");
  } catch {
    return false;
  }
}

// What a visitor types without the scheme ("example.com") is taken as https.
export function normalizeWebsite(raw: string) {
  const value = raw.trim();
  if (!value) return "";
  return /^[a-z][a-z0-9+.-]*:/i.test(value) ? value : `https://${value}`;
}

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
    case "url":
      if (!value) return undefined;
      if (!isWebsite(normalizeWebsite(value))) return "That website doesn't look right.";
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
