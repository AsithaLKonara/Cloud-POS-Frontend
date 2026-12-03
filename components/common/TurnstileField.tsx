"use client";

import { Turnstile } from "@marsidev/react-turnstile";

interface TurnstileFieldProps {
  onVerify: (token: string | null) => void;
}

export function TurnstileField({ onVerify }: TurnstileFieldProps) {
  const siteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY?.trim();
  const isEnabled =
    Boolean(siteKey) &&
    (process.env.NODE_ENV === "production" || process.env.NEXT_PUBLIC_ENABLE_CAPTCHA === "true");

  if (!isEnabled || !siteKey) {
    return null;
  }

  return (
    <div className="pt-1 flex justify-center">
      <Turnstile
        siteKey={siteKey}
        onSuccess={(token) => onVerify(token)}
        onExpire={() => onVerify(null)}
        onError={() => onVerify(null)}
        options={{ theme: "dark", size: "flexible" }}
      />
    </div>
  );
}
