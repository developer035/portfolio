import type { MailAdapter, MailPayload, MailSendResult } from "@/lib/mail";
import type { MailConfig } from "@/lib/types";

const RESEND_ENDPOINT = "https://api.resend.com/emails";

export const resendAdapter: MailAdapter = {
  async send(payload: MailPayload, config: MailConfig): Promise<MailSendResult> {
    if (!config.apiKey || !config.to) {
      return {
        ok: false,
        code: "UNCONFIGURED",
        message: "Contact form delivery is not configured yet. Please email me directly below.",
      };
    }

    const fromAddress = config.from || "Portfolio Contact <onboarding@resend.dev>";
    const bodyText = [
      `From: ${payload.fromName} <${payload.replyTo}>`,
      payload.subject ? `Topic: ${payload.subject}` : null,
      "",
      payload.message,
    ]
      .filter((line) => line !== null)
      .join("\n");

    try {
      const response = await fetch(RESEND_ENDPOINT, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${config.apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: fromAddress,
          to: [config.to],
          reply_to: payload.replyTo,
          subject: payload.subject,
          text: bodyText,
        }),
      });

      if (!response.ok) {
        // Log only HTTP status so API keys or upstream bodies are never exposed
        console.error(`[mail/resend] delivery failed (status ${response.status})`);
        return {
          ok: false,
          code: "PROVIDER_ERROR",
          message: "Unable to send your message right now. Please email me directly below.",
        };
      }

      return { ok: true };
    } catch {
      console.error("[mail/resend] network request failed");
      return {
        ok: false,
        code: "PROVIDER_ERROR",
        message: "Unable to reach the email service right now. Please email me directly below.",
      };
    }
  },
};
