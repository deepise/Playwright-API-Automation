/**
 * otp.read(): send a request that emails an OTP, then wait for that mail and return its code.
 *
 *   const { response, code } = await otp.read(() => api.post('/login', { auth: 'none', data }));
 *
 * The mailbox snapshot is taken BEFORE the request, so only the mail it caused is accepted.
 * A non-2xx answer means no mail was sent: read() fails with the response instead of waiting.
 * The code is registered as a secret (masked in reports).
 */
import type { APIResponse } from '@playwright/test';
import type { Secrets } from '../http/secrets';
import { explicitOtpCapture, type OtpProvider } from './otp';

export interface OtpReadOptions {
  /** Only accept mail to this address. Default: the role's <PREFIX>_EMAIL when set. */
  recipient?: string;
  /** Shown in errors and steps.json. */
  label?: string;
  /** Read this value (first group) instead of an OTP; see OtpBeginOptions.pattern. */
  pattern?: RegExp;
}

export class OtpReader {
  constructor(
    private readonly provider: OtpProvider,
    private readonly secrets: Secrets,
    private readonly opts: { recipient?: () => string | undefined; label?: string; onNote?: (note: string) => void } = {},
  ) {}

  async read<T extends APIResponse>(trigger: () => Promise<T>, o: OtpReadOptions = {}): Promise<{ response: T; code: string }> {
    const label = o.label ?? this.opts.label ?? 'OTP';
    const capture = await this.provider.begin(label, { recipient: o.recipient ?? this.opts.recipient?.(), pattern: o.pattern });
    try {
      let response: T;
      explicitOtpCapture.depth++;
      try {
        response = await trigger();
      } finally {
        explicitOtpCapture.depth--;
      }
      const status = response.status();
      if (status < 200 || status >= 300) {
        const body = this.secrets.mask(await response.text().catch(() => '')).slice(0, 1500);
        throw new Error(`${label}: the request that should send the mail answered ${status}, so nothing was sent.\n  response: ${body || '(empty)'}`);
      }
      capture.sent();
      const code = await capture.wait();
      this.secrets.add(code);
      this.opts.onNote?.(`${label}: ${o.pattern ? 'mail' : 'OTP'} received`);
      return { response, code };
    } finally {
      capture.release();
    }
  }
}
