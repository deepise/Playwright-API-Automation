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
import { getLogger } from '../log/logger';

const log = getLogger('OtpReader');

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
    const what = o.pattern ? 'mail' : 'OTP';
    log.debug(`${label}: snapshot of the mailbox before the request (waiting for the auth-flow lock)`);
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
        log.warn(`${label}: the request that should send the mail answered ${status}, so nothing was sent`);
        throw new Error(`${label}: the request that should send the mail answered ${status}, so nothing was sent.\n  response: ${body || '(empty)'}`);
      }
      capture.sent();
      log.info(`${label}: request answered ${status}, waiting for the ${what} mail`);
      const waitStarted = Date.now();
      let code: string;
      try {
        code = await capture.wait();
      } catch (e) {
        log.error(`${label}: ${what} mail not received after ${Date.now() - waitStarted} ms: ${(e as Error).message}`);
        throw e;
      }
      this.secrets.add(code);
      log.info(`${label}: ${what} mail received after ${Date.now() - waitStarted} ms`);
      this.opts.onNote?.(`${label}: ${o.pattern ? 'mail' : 'OTP'} received`);
      return { response, code };
    } finally {
      capture.release();
    }
  }
}
