// reCAPTCHA v3. It never shows a challenge: execute() returns a token, and
// the server reads Google's score for it. The form and the server action
// share the action name, so a token made for another page is refused.

type Grecaptcha = {
  ready(callback: () => void): void;
  execute(siteKey: string, options: { action: string }): Promise<string>;
};

declare global {
  interface Window {
    grecaptcha?: Grecaptcha;
  }
}

export const recaptchaAction = "contact";
// Below this score the message is refused and the visitor is shown the email.
export const recaptchaMinScore = 0.5;
export const recaptchaSiteKey = process.env.NEXT_PUBLIC_RECAPTCHA_SITE_KEY ?? "";
export const recaptchaScript = `https://www.google.com/recaptcha/api.js?render=${recaptchaSiteKey}`;

// Without a site key (local dev) the form sends an empty token, and the
// server skips the check only when it has no secret either.
export function getRecaptchaToken() {
  if (!recaptchaSiteKey) return Promise.resolve("");

  const grecaptcha = window.grecaptcha;
  if (!grecaptcha) return Promise.reject(new Error("reCAPTCHA has not loaded."));

  return new Promise<string>((resolve, reject) => {
    grecaptcha.ready(() => {
      grecaptcha.execute(recaptchaSiteKey, { action: recaptchaAction }).then(resolve, reject);
    });
  });
}
