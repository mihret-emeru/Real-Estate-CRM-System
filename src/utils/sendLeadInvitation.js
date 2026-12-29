import { randomBytes, createHash } from "crypto";
import { sendEmail } from "@/utils/sendEmail";

function escapeHtml(value = "") {
  return String(value).replace(/[&<>"']/g, (character) => {
    const entities = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    };

    return entities[character];
  });
}

export async function sendLeadInvitation(lead) {
  try {
    if (!lead?._id || !lead.email || !lead.fullName) {
      return {
        sent: false,
        message: "Lead information is incomplete.",
      };
    }

    // Generate a secure, random registration token.
    const token = randomBytes(32).toString("hex");

    // Store only the SHA-256 hash, never the original token.
    const tokenHash = createHash("sha256").update(token).digest("hex");

    const baseUrl =
      process.env.NEXTAUTH_URL ||
      process.env.NEXT_PUBLIC_APP_URL ||
      (process.env.VERCEL_URL
        ? `https://${process.env.VERCEL_URL}`
        : "http://localhost:3000");

    const registrationUrl = new URL(
      `/register?invite=${token}`,
      baseUrl,
    ).toString();

    // Invitation expires after 24 hours.
    lead.registrationInviteTokenHash = tokenHash;
    lead.registrationInviteExpiresAt = new Date(
      Date.now() + 24 * 60 * 60 * 1000,
    );
    lead.registrationInviteStatus = "not_sent";

    await lead.save();

    const safeName = escapeHtml(lead.fullName);

    const emailResult = await sendEmail({
      to: lead.email,
      subject: "Your EverHome Client Portal Invitation",

      text: `
Hello ${lead.fullName},

Thank you for your interest in EverHome Real Estate.

We invite you to create your Client Portal account.

After registering, you can:
- Receive property recommendations based on your preferences.
- Save your favorite properties.
- Message our real estate agents.
- Schedule property viewings.
- Follow your property interests.

Register using this secure link:

${registrationUrl}

This invitation expires in 24 hours.

Best regards,
EverHome Real Estate Team
      `,

      html: `
        <div style="font-family: Arial, sans-serif; color: #333; line-height: 1.7; max-width: 600px; margin: auto;">
          <h2 style="color: #55745d;">Welcome to EverHome Real Estate</h2>

          <p>Hello ${safeName},</p>

          <p>
            Thank you for your interest in EverHome Real Estate.
            We invite you to create your personal Client Portal account.
          </p>

          <p>After registering, you can:</p>

          <ul>
            <li>Receive property recommendations based on your preferences.</li>
            <li>Save your favorite properties.</li>
            <li>Message our real estate agents.</li>
            <li>Schedule property viewings.</li>
            <li>Follow your property interests.</li>
          </ul>

          <p>Click below to create your account:</p>

          <p style="margin: 30px 0;">
            <a
              href="${registrationUrl}"
              style="background: #55745d; color: white; padding: 13px 24px; text-decoration: none; border-radius: 6px; display: inline-block;"
            >
              Create Client Account
            </a>
          </p>

          <p>
            This secure invitation expires in <strong>24 hours</strong>.
          </p>

          <p>
            Best regards,<br />
            EverHome Real Estate Team
          </p>
        </div>
      `,
    });

    if (!emailResult.success) {
      lead.registrationInviteStatus = "failed";
      await lead.save();

      return {
        sent: false,
        message: "The invitation email could not be delivered.",
      };
    }

    lead.registrationInviteStatus = "sent";
    lead.registrationInviteSentAt = new Date();

    lead.activities.push({
      type: "email",
      message: `Client registration invitation email sent successfully to ${lead.email}.`,
      createdAt: new Date(),
    });

    await lead.save();

    return {
      sent: true,
      message: "Invitation email sent successfully.",
    };
  } catch (error) {
    console.error("Lead invitation error:", error);

    try {
      lead.registrationInviteStatus = "failed";
      await lead.save();
    } catch (saveError) {
      console.error("Failed to update invitation status:", saveError);
    }

    return {
      sent: false,
      message: "The invitation email could not be sent.",
    };
  }
}
