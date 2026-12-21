/**
 * Redaction for text that leaves the test run (log files, Jira issues, mails): the values of
 * secret-looking env variables (passwords, tokens, usernames, e-mail addresses), JWTs, Bearer /
 * Basic credentials and the password / OTP / token fields of JSON bodies become ***. Generic.
 */
const SECRET_NAME = /(PASSWORD|TOKEN|SECRET|API_KEY|_KEY$|OTP|USERNAME|_EMAIL$|^IMAP_USER$|^SMTP_USER$|AUTH_HEADER|COOKIE)/i;
/** The OS login name is not a test secret (masking it would hide every path). */
const OS_VARS = /^(USERNAME|USER|LOGNAME|USERDOMAIN(_ROAMINGPROFILE)?)$/i;
const HARMLESS = /^(true|false|on|off|imap|static|dev|stage|prod)$/i;

let cache: { envSize: number; values: string[] } | undefined;
function secretValues(): string[] {
  // Recomputed when the environment grows (e.g. .env loaded after the first call).
  const envSize = Object.keys(process.env).length;
  if (!cache || cache.envSize !== envSize) {
    const values = Object.entries(process.env)
      .filter(([k, v]) => SECRET_NAME.test(k) && !OS_VARS.test(k) && typeof v === 'string' && v.trim().length >= 5 && !HARMLESS.test(v.trim()))
      .map(([, v]) => v!.trim())
      .sort((a, b) => b.length - a.length);
    cache = { envSize, values };
  }
  return cache.values;
}

export function redact(text: string): string {
  let out = text;
  for (const s of secretValues()) if (out.includes(s)) out = out.split(s).join('***');
  return out
    .replace(/eyJ[\w-]{8,}\.[\w-]{8,}\.[\w-]{8,}/g, '[jwt]')
    .replace(/(Bearer|Basic)\s+[\w.~+/=-]{8,}/gi, '$1 ***')
    .replace(/("(?:password|newPassword|currentPassword|otp|code|token|accessToken|refreshToken|secret)"\s*:\s*")[^"]*"/gi, '$1***"');
}
