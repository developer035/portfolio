import type { MailConfig } from "@/lib/types";
import { resendAdapter } from "@/lib/mail/resend";

export interface MailPayload {
  fromName: string;
  replyTo: string;
  subject: string;
  message: string;
}

export type MailSendResult =
  | { ok: true }
  | {
      ok: false;
      code: "UNCONFIGURED" | "UNSUPPORTED_PROVIDER" | "PROVIDER_ERROR";
      message: string;
    };

export interface MailAdapter {
  send(payload: MailPayload, config: MailConfig): Promise<MailSendResult>;
}

const ADAPTERS: Record<MailConfig["provider"], MailAdapter> = {
  resend: resendAdapter,
};

export async function sendContactMail(
  payload: MailPayload,
  config: MailConfig
): Promise<MailSendResult> {
  const adapter = ADAPTERS[config.provider];
  if (!adapter) {
    return {
      ok: false,
      code: "UNSUPPORTED_PROVIDER",
      message: "Contact email delivery is not configured for this provider.",
    };
  }
  return adapter.send(payload, config);
}
