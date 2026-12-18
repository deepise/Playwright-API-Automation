/**
 * Mail for users a test creates itself: addresses that all arrive in the one test mailbox
 * (plus addressing: name+<number>@domain), and reading a link or token from a mail sent to one.
 *
 *   const email = mail.address();
 *   const { response, value } = await mail.read(() => api.post('/invitations', { data: { email } }),
 *     { to: email, pattern: /token=([\w.~-]+)/ });
 *
 * The value is registered as a secret (masked in reports). Needs OTP_SOURCE=imap.
 */
import type { APIResponse } from '@playwright/test';
import { otpEnv } from '../../../config/env';
import type { OtpReader } from './otp-reader';

let last = 0;

export class TestMail {
  constructor(private readonly reader: OtpReader) {}

  /** A new, never used address that arrives in the test mailbox. */
  address(): string {
    const env = otpEnv();
    if (env.source !== 'imap') throw new Error('mail.address() needs a real mailbox: set OTP_SOURCE=imap.');
    const [local, domain] = env.imap.IMAP_USER.split('@');
    if (!local || !domain) throw new Error('mail.address() needs IMAP_USER to be an email address.');
    last = Math.max(Date.now(), last + 1);
    return `${local.split('+')[0]}+${last}${Math.floor(Math.random() * 90 + 10)}@${domain}`;
  }

  /** Send a request that mails `to`, then return the first group of `pattern` from that mail. */
  async read<T extends APIResponse>(trigger: () => Promise<T>, o: { to: string; pattern: RegExp; label?: string }): Promise<{ response: T; value: string }> {
    const { response, code } = await this.reader.read(trigger, { recipient: o.to, pattern: o.pattern, label: o.label ?? 'mail' });
    return { response, value: code };
  }
}
