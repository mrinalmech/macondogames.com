// Browser side: loads the script and makes a token. The server checks the
// token in verify-recaptcha.ts. The action names and the minimum score are shared.
//
// reCAPTCHA v3. It never shows a challenge: execute() returns a token, and
// the server reads Google's score for it. Each form and its server action
// share an action name, so a token made for one form is refused by another.

type Grecaptcha = {
  ready(callback: () => void): void;
  execute(siteKey: string, options: { action: string }): Promise<string>;
};

declare global {
  interface Window {
    grecaptcha?: Grecaptcha;
  }
}

export const recaptchaActions = {
  contact: "contact",
  newsletter: "newsletter",
  chat: "chat",
  comment: "comment",
} as const;
export type RecaptchaAction = (typeof recaptchaActions)[keyof typeof recaptchaActions];

// Below this score the form is refused.
export const recaptchaMinScore = 0.5;
const recaptchaSiteKey = process.env.NEXT_PUBLIC_RECAPTCHA_SITE_KEY ?? "";
const recaptchaScript = `https://www.google.com/recaptcha/api.js?render=${recaptchaSiteKey}`;

let loading: Promise<Grecaptcha> | undefined;

// The script is about 700 KB of JavaScript with its frame, so it loads when
// the visitor first focuses a form, not with the page. Sending waits for it.
function loadRecaptcha() {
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

// Starts the download when a form first takes focus. A failure here is retried on send.
export function warmRecaptcha() {
  if (recaptchaSiteKey) void loadRecaptcha().catch(() => {});
}

// Without a site key (local dev) the form sends an empty token, and the
// server skips the check only when it has no secret either.
export async function getRecaptchaToken(action: RecaptchaAction) {
  if (!recaptchaSiteKey) return "";

  const grecaptcha = await loadRecaptcha();

  return new Promise<string>((resolve, reject) => {
    grecaptcha.ready(() => {
      grecaptcha.execute(recaptchaSiteKey, { action }).then(resolve, reject);
    });
  });
}
