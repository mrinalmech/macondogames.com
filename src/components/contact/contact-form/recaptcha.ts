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
const recaptchaScript = `https://www.google.com/recaptcha/api.js?render=${recaptchaSiteKey}`;

let loading: Promise<Grecaptcha> | undefined;

// The script is about 700 KB of JavaScript with its frame, so it loads when
// the visitor first focuses the form, not with the page. Sending waits for it.
export function loadRecaptcha() {
  loading ??= new Promise<Grecaptcha>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = recaptchaScript;
    script.async = true;
    script.onload = () => {
      if (window.grecaptcha) resolve(window.grecaptcha);
      else reject(new Error("reCAPTCHA has not loaded."));
    };
    script.onerror = () => {
      // A later focus or send tries again.
      loading = undefined;
      script.remove();
      reject(new Error("reCAPTCHA has not loaded."));
    };
    document.head.append(script);
  });
  return loading;
}

// Without a site key (local dev) the form sends an empty token, and the
// server skips the check only when it has no secret either.
export async function getRecaptchaToken() {
  if (!recaptchaSiteKey) return "";

  const grecaptcha = await loadRecaptcha();

  return new Promise<string>((resolve, reject) => {
    grecaptcha.ready(() => {
      grecaptcha.execute(recaptchaSiteKey, { action: recaptchaAction }).then(resolve, reject);
    });
  });
}
