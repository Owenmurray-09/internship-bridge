'use client'

import { useCallback, useRef, useState } from 'react'
import HCaptcha from '@hcaptcha/react-hcaptcha'
import { useI18n } from '@/lib/i18n'

// When unset, no captcha is shown and auth calls go through without a token.
// Supabase verifies the token server-side once captcha is enabled in the Supabase dashboard.
const SITE_KEY = process.env.NEXT_PUBLIC_HCAPTCHA_SITE_KEY

export const captchaEnabled = !!SITE_KEY

/** State + reset helper for one captcha widget. Tokens are single-use, so reset after every attempt. */
export function useCaptcha() {
  const ref = useRef<HCaptcha>(null)
  const [token, setToken] = useState<string | null>(null)
  const reset = useCallback(() => {
    ref.current?.resetCaptcha()
    setToken(null)
  }, [])
  return { ref, token, setToken, reset }
}

interface CaptchaProps {
  ref: React.Ref<HCaptcha>
  onToken: (token: string | null) => void
}

export default function Captcha({ ref, onToken }: CaptchaProps) {
  const { locale } = useI18n()
  if (!SITE_KEY) return null

  return (
    <div className="flex justify-center">
      <HCaptcha
        // Re-mount on language change so the widget text matches the page
        key={locale}
        ref={ref}
        sitekey={SITE_KEY}
        languageOverride={locale}
        onVerify={(token) => onToken(token)}
        onExpire={() => onToken(null)}
        onError={() => onToken(null)}
      />
    </div>
  )
}
