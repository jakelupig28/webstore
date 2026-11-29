/**
 * Transactional email helper via Mailjet Send API v3.1 (zero extra dependencies).
 * Sends branded LARO SPORTS™ account status notifications (Suspend / Reactivate / Delete).
 */

export function isMailjetConfigured() {
  const apiKey = process.env.MAILJET_API_KEY || '';
  const secretKey = process.env.MAILJET_SECRET_KEY || '';
  const senderEmail = process.env.MAILJET_SENDER_EMAIL || '';
  return Boolean(
    apiKey &&
    secretKey &&
    senderEmail &&
    !apiKey.includes('your_mailjet') &&
    !secretKey.includes('your_mailjet')
  );
}

async function sendViaMailjet({ toEmail, toName, subject, htmlBody, textBody }) {
  if (!isMailjetConfigured()) {
    console.info(`[Mailer] Mailjet API keys not configured in env — skipped live send to ${toEmail} (${subject})`);
    return {
      sent: false,
      provider: 'not_configured',
      reason: 'Add MAILJET_API_KEY, MAILJET_SECRET_KEY, and MAILJET_SENDER_EMAIL to .env.local / Vercel to deliver live emails.'
    };
  }

  const apiKey = process.env.MAILJET_API_KEY.trim();
  const secretKey = process.env.MAILJET_SECRET_KEY.trim();
  const senderEmail = process.env.MAILJET_SENDER_EMAIL.trim();
  const senderName = process.env.MAILJET_SENDER_NAME || 'LARO SPORTS™';

  const authHeader = Buffer.from(`${apiKey}:${secretKey}`).toString('base64');

  try {
    const res = await fetch('https://api.mailjet.com/v3.1/send', {
      method: 'POST',
      headers: {
        Authorization: `Basic ${authHeader}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        Messages: [
          {
            From: {
              Email: senderEmail,
              Name: senderName
            },
            To: [
              {
                Email: toEmail,
                Name: toName || toEmail
              }
            ],
            Subject: subject,
            TextPart: textBody,
            HTMLPart: htmlBody
          }
        ]
      })
    });

    const data = await res.json();
    if (!res.ok) {
      console.error('[Mailer] Mailjet error:', data);
      return { sent: false, provider: 'mailjet', reason: data?.ErrorMessage || 'Mailjet rejected send' };
    }

    return { sent: true, provider: 'mailjet' };
  } catch (err) {
    console.error('[Mailer] Network error:', err?.message);
    return { sent: false, provider: 'mailjet', reason: err?.message || 'Network error' };
  }
}

function wrapEmailTemplate({ badgeText, badgeColor, heading, bodyHtml }) {
  return `
    <div style="background:#08080a;color:#ffffff;font-family:'Poppins',Arial,sans-serif;padding:36px 20px;">
      <div style="max-width:560px;margin:0 auto;background:#111115;border:1px solid #26262e;border-radius:12px;padding:32px;">
        <div style="text-align:center;margin-bottom:22px;padding-bottom:16px;border-bottom:1px solid #24242b;">
          <div style="font-size:20px;font-weight:900;letter-spacing:3px;color:#ffffff;">LARO SPORTS™</div>
          <div style="font-size:10px;letter-spacing:2px;color:#9ca3af;margin-top:4px;">WE ONLY COME OUT AT NIGHT</div>
        </div>
        <div style="display:inline-block;padding:4px 10px;border-radius:4px;background:${badgeColor};color:#ffffff;font-size:11px;font-weight:800;letter-spacing:1.2px;text-transform:uppercase;margin-bottom:14px;">
          ${badgeText}
        </div>
        <h2 style="margin:0 0 12px;font-size:20px;color:#ffffff;">${heading}</h2>
        <div style="font-size:13.5px;line-height:1.65;color:#d1d5db;">
          ${bodyHtml}
        </div>
        <div style="margin-top:26px;padding-top:16px;border-top:1px solid #24242b;font-size:11px;color:#6b7280;text-align:center;">
          LARO SPORTS™ Account Security • https://larosports.vercel.app
        </div>
      </div>
    </div>
  `;
}

export async function sendAccountSuspendedEmail({ toEmail, toName, reason = '' }) {
  const safeReason = reason?.trim() || 'Administrative review / policy violation.';
  return await sendViaMailjet({
    toEmail,
    toName,
    subject: 'LARO SPORTS™ — Notice: Your Account Has Been Suspended',
    textBody: `Hi ${toName || 'Customer'},\n\nYour LARO SPORTS™ account (${toEmail}) has been suspended by an administrator.\nReason: ${safeReason}\n\nWhile suspended, you will not be able to sign in. If you believe this was a mistake, please reply to this email to contact LARO SPORTS™ support.\n\n— LARO SPORTS™`,
    htmlBody: wrapEmailTemplate({
      badgeText: 'Account Suspended',
      badgeColor: '#d97706',
      heading: 'Your LARO SPORTS™ Account Has Been Suspended',
      bodyHtml: `
        <p>Hi <strong>${toName || 'Customer'}</strong>,</p>
        <p>This is a notification that your LARO SPORTS™ account (<strong>${toEmail}</strong>) has been <strong>suspended</strong> by an administrator.</p>
        <p style="background:#1a1a22;border-left:3px solid #f59e0b;padding:12px 14px;border-radius:6px;color:#fde68a;">
          <strong>Reason:</strong> ${safeReason}
        </p>
        <p>While suspended, access to sign in is temporarily disabled. If you believe this action was made in error, please contact LARO SPORTS™ support.</p>
      `
    })
  });
}

export async function sendAccountReactivatedEmail({ toEmail, toName }) {
  return await sendViaMailjet({
    toEmail,
    toName,
    subject: 'LARO SPORTS™ — Your Account Has Been Reactivated',
    textBody: `Hi ${toName || 'Customer'},\n\nGood news! Your LARO SPORTS™ account (${toEmail}) has been reactivated. You can now sign in again at https://larosports.vercel.app/Login.\n\n— LARO SPORTS™`,
    htmlBody: wrapEmailTemplate({
      badgeText: 'Account Active',
      badgeColor: '#16a34a',
      heading: 'Your Account Has Been Reactivated',
      bodyHtml: `
        <p>Hi <strong>${toName || 'Customer'}</strong>,</p>
        <p>Your LARO SPORTS™ account (<strong>${toEmail}</strong>) has been restored to <strong>Active</strong> status. You may now sign in again at <a href="https://larosports.vercel.app/Login" style="color:#ffffff;">larosports.vercel.app</a>.</p>
      `
    })
  });
}

export async function sendAccountDeletedEmail({ toEmail, toName, reason = '' }) {
  const safeReason = reason?.trim() || 'Administrative removal.';
  return await sendViaMailjet({
    toEmail,
    toName,
    subject: 'LARO SPORTS™ — Notice: Your Account Has Been Permanently Deleted',
    textBody: `Hi ${toName || 'Customer'},\n\nYour LARO SPORTS™ account (${toEmail}) has been permanently deleted by an administrator.\nReason: ${safeReason}\n\nIf you have questions regarding past orders or this removal, please reply to contact LARO SPORTS™ support.\n\n— LARO SPORTS™`,
    htmlBody: wrapEmailTemplate({
      badgeText: 'Account Deleted',
      badgeColor: '#dc2626',
      heading: 'Your LARO SPORTS™ Account Has Been Permanently Deleted',
      bodyHtml: `
        <p>Hi <strong>${toName || 'Customer'}</strong>,</p>
        <p>This email confirms that your LARO SPORTS™ account (<strong>${toEmail}</strong>) has been <strong>permanently deleted</strong> by an administrator.</p>
        <p style="background:#211417;border-left:3px solid #ef4444;padding:12px 14px;border-radius:6px;color:#fecaca;">
          <strong>Note:</strong> ${safeReason}
        </p>
        <p>If you believe this was an error or need assistance with an existing order, please reach out to LARO SPORTS™ support.</p>
      `
    })
  });
}

export async function sendPasswordResetEmail({ toEmail, toName, resetUrl }) {
  return await sendViaMailjet({
    toEmail,
    toName,
    subject: 'LARO SPORTS™ — Reset Your Password',
    textBody: `Hi ${toName || 'Customer'},\n\nWe received a request to reset the password for your LARO SPORTS™ account (${toEmail}).\n\nOpen this link within 30 minutes to choose a new password:\n${resetUrl}\n\nIf you did not request a password reset, you can safely ignore this email.\n\n— LARO SPORTS™`,
    htmlBody: wrapEmailTemplate({
      badgeText: 'Password Recovery',
      badgeColor: '#18181b',
      heading: 'Reset Your LARO SPORTS™ Password',
      bodyHtml: `
        <p>Hi <strong>${toName || 'Customer'}</strong>,</p>
        <p>We received a request to reset the password for your LARO SPORTS™ account (<strong>${toEmail}</strong>).</p>
        <div style="text-align:center;margin:24px 0;">
          <a href="${resetUrl}" style="display:inline-block;padding:13px 28px;background:#ffffff;color:#000000;font-weight:800;font-size:12px;letter-spacing:1.6px;text-transform:uppercase;text-decoration:none;border-radius:6px;">
            RESET PASSWORD
          </a>
        </div>
        <p style="font-size:12px;color:#9ca3af;">This link expires in <strong>30 minutes</strong> and can only be used once. If you didn&apos;t request this, you can safely ignore this email.</p>
      `
    })
  });
}
