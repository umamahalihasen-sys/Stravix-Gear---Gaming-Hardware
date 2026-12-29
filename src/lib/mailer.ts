import "server-only";

export type OutgoingEmail = {
  to: string;
  subject: string;
  text: string;
  html?: string;
};

/**
 * Transactional email adapter.
 * Uses Resend HTTP API when RESEND_API_KEY and EMAIL_FROM are configured.
 * Never logs sensitive tokens, passwords, or reset/verification URLs.
 */
export async function sendEmail(mail: OutgoingEmail): Promise<{ sent: boolean; provider: string }> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const from = process.env.EMAIL_FROM?.trim();

  if (apiKey && from) {
    try {
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from,
          to: [mail.to],
          subject: mail.subject,
          text: mail.text,
          html: mail.html,
        }),
      });
      if (!res.ok) {
        console.error(`[email] Resend delivery failed with status ${res.status}`);
        return { sent: false, provider: "resend" };
      }
      return { sent: true, provider: "resend" };
    } catch {
      console.error("[email] Resend request failed");
      return { sent: false, provider: "resend" };
    }
  }

  // No provider configured — emit safe metadata only (no tokens or secrets).
  if (process.env.NODE_ENV !== "production") {
    console.info(`[email] Provider not configured; queued "${mail.subject}" (no token logged).`);
  }
  return { sent: false, provider: "unconfigured" };
}
