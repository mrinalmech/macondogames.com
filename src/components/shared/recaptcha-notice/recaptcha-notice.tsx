// The notice reCAPTCHA asks for wherever its badge is hidden: the contact
// form, the newsletter sign-up, the chat, and the blog's comment form.
// "Google" sits inside the links so they are not named like the site's own
// privacy policy link.
export function RecaptchaNotice({ linkClassName }: { linkClassName?: string }) {
  return (
    <>
      This site is protected by reCAPTCHA and the{" "}
      <a
        href="https://policies.google.com/privacy"
        className={linkClassName}
        target="_blank"
        rel="noreferrer"
      >
        Google Privacy Policy
      </a>{" "}
      and{" "}
      <a
        href="https://policies.google.com/terms"
        className={linkClassName}
        target="_blank"
        rel="noreferrer"
      >
        Google Terms of Service
      </a>{" "}
      apply.
    </>
  );
}
