import nodemailer from 'nodemailer';

// Brand imagery for the magic-link email. Override via env to point at stable,
// self-hosted assets — the defaults are temporary CDN URLs and may expire.
const BRANDING_BACKGROUND_URL =
  process.env.EMAIL_BRANDING_BACKGROUND_URL ||
  'https://lh3.googleusercontent.com/aida-public/AB6AXuAqr7bT2_tPd19NsOtMh6Ye3dIqtJSiTLzDoitEhvIP6-TKD94ybhA13SYvMA0Tnk7wf0Zmn_71LYtkT-DMP61yYm3EZK9sNdVVQjg0Fh8tXUOI2fnjl3wx4CZOG0QTFojOwO4MtYwCZ8S2B9gVokdY1COg6WDlAgNT-BZacA0hikIy8Us4ZyHNsHMzI0ezHHisP_KVXDJ1i1--J0TY7-QUKnwRTWu19lnsBLZqdN_rliJlnElfbw9q1y_n10fyE6Ejxr-tMOjgQLXR';
const BISU_LOGO_URL =
  process.env.EMAIL_BISU_LOGO_URL ||
  '	https://bisu.edu.ph/wp-content/themes/gwt-wordpress-gwt-wordpress-26.0.0/images/bisu-logo2.png';

const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST,
  port: parseInt(process.env.SMTP_PORT || '587'),
  secure: false,
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS,
  },
});

export async function sendMagicLinkEmail(
  email: string,
  schoolId: string,
  magicLink: string,
  studentName?: string
): Promise<void> {
  // A short unique reference from the link's token. Appending it to the subject
  // keeps each email out of the same Gmail conversation, so Gmail won't group
  // repeated sends and hide them behind "Show trimmed content".
  const ref = (magicLink.split('token=')[1] ?? '').slice(0, 6).toUpperCase();

  const mailOptions = {
    from: `"${process.env.SMTP_FROM_NAME}" <${process.env.SMTP_FROM_EMAIL}>`,
    to: email,
    subject: ref
      ? `BISU E-Clearance Login Access · Ref ${ref}`
      : 'BISU E-Clearance Login Access',
    html: renderMagicLinkEmail(schoolId, magicLink, studentName),
  };

  await transporter.sendMail(mailOptions);
}

/**
 * Email-safe HTML for the student magic-link invitation. Uses a table-based
 * layout with inline styles only — email clients don't support Tailwind, external
 * CSS, JS, or flexbox reliably — while keeping the BISU brand: a purple gradient
 * branding column beside a white content column with the School ID card, the
 * login button, the copyable magic link, and security notes.
 */
function renderMagicLinkEmail(
  schoolId: string,
  magicLink: string,
  studentName?: string
): string {
  const greetingName = studentName?.trim() || 'Student';
  return `
  <!DOCTYPE html>
  <html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <meta name="color-scheme" content="light only">
    <title>BISU E-Clearance System | Login Access</title>
  </head>
  <body style="margin:0; padding:0; background-color:#f0f2f5; font-family:'Segoe UI',Arial,Helvetica,sans-serif; color:#1a1c1d;">
    <!-- Hidden, per-send unique preheader. Keeps each email distinct so Gmail
         doesn't collapse repeated sends behind "Show trimmed content". -->
    <div style="display:none; max-height:0; overflow:hidden; mso-hide:all; opacity:0; color:transparent; height:0; width:0; font-size:1px; line-height:1px;">
      BISU E-Clearance login access for School ID ${schoolId}. Ref: ${magicLink}
    </div>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#f0f2f5;">
      <tr>
        <td align="center" style="padding:24px 16px;">
          <!-- Card -->
          <table role="presentation" width="860" cellpadding="0" cellspacing="0" style="width:860px; max-width:860px; background-color:#ffffff; border:1px solid #e5e1ee; border-radius:12px; overflow:hidden;">
            <tr>
              <!-- Left: Branding -->
              <td width="320" valign="middle" align="center" background="${BRANDING_BACKGROUND_URL}" style="width:320px; background-color:#4800b2; background-image:linear-gradient(rgba(72,0,178,0.78),rgba(72,0,178,0.78)),url('${BRANDING_BACKGROUND_URL}'); background-position:center center; background-size:cover; background-repeat:no-repeat; padding:40px 20px; text-align:center;">
                <table role="presentation" cellpadding="0" cellspacing="0" align="center">
                  <tr>
                    <td align="center">
                      <table role="presentation" cellpadding="0" cellspacing="0" width="80" style="width:80px; height:80px; border:2px solid rgba(255,255,255,0.4); border-radius:50%; background-color:rgba(255,255,255,0.2);">
                        <tr>
                          <td align="center" valign="middle" style="height:76px;">
                            <img src="${BISU_LOGO_URL}" alt="BISU Logo" width="64" height="64" style="display:block; width:64px; height:64px; border-radius:50%; object-fit:contain;">
                          </td>
                        </tr>
                      </table>
                    </td>
                  </tr>
                  <tr>
                    <td align="center" style="padding-top:18px; color:#ffffff; font-size:20px; line-height:26px; font-weight:600;">
                      Bohol Island State University
                    </td>
                  </tr>
                  <tr>
                    <td align="center" style="padding-top:14px;">
                      <span style="display:inline-block; padding:5px 12px; background-color:rgba(252,212,0,0.18); border:1px solid rgba(252,212,0,0.35); border-radius:9999px; color:#ffe16d; font-size:11px; font-weight:700; letter-spacing:2px; text-transform:uppercase;">
                        E-Clearance System
                      </span>
                    </td>
                  </tr>
                </table>
              </td>
              <!-- Right: Content -->
              <td valign="top" style="padding:22px 30px; background-color:#ffffff;">
                <p style="margin:0 0 14px; font-size:16px; color:#1a1c1d;">Hello, <strong style="color:#4800b2;">${greetingName}</strong> !,</p>

                <!-- School ID card -->
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#f9f9fb; border:1px solid #e0dbef; border-radius:8px; margin-bottom:14px;">
                  <tr>
                    <td width="48" valign="middle" style="padding:10px 0 10px 14px;">
                      <table role="presentation" cellpadding="0" cellspacing="0" width="38" style="width:38px; height:38px; background-color:#6200ee; border-radius:8px;">
                        <tr>
                          <td align="center" valign="middle" style="height:38px; color:#ffffff; font-size:18px;">&#128179;</td>
                        </tr>
                      </table>
                    </td>
                    <td valign="middle" style="padding:10px 14px;">
                      <div style="font-size:10px; color:#7a7488; text-transform:uppercase; letter-spacing:1px;">School ID</div>
                      <div style="font-size:20px; font-weight:600; color:#4800b2; letter-spacing:3px;">${schoolId}</div>
                    </td>
                  </tr>
                </table>

                <!-- Primary action -->
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
                  <tr>
                    <td align="center" style="padding-bottom:14px;">
                      <a href="${magicLink}" style="display:inline-block; width:100%; max-width:100%; box-sizing:border-box; padding:12px 24px; background-color:#4800b2; color:#ffffff; font-size:14px; font-weight:600; letter-spacing:0.05em; text-decoration:none; border-radius:8px; text-align:center;">
                        Access Student Dashboard
                      </a>
                    </td>
                  </tr>
                </table>

                <!-- Security notes -->
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-top:1px solid #e5e1ee;">
                  <tr><td colspan="4" style="height:14px; line-height:14px; font-size:0;">&nbsp;</td></tr>
                  <tr>
                    <td valign="top" width="18" style="padding:0 6px 0 0; font-size:14px; line-height:16px;">&#9201;</td>
                    <td valign="top" width="45%" style="padding:0 8px 0 0; font-size:11px; line-height:16px; color:#494456;">
                      <strong style="display:block; color:#1a1c1d;">Expires in 24 hours.</strong>
                      Request a new link if it becomes invalid.
                    </td>
                    <td valign="top" width="18" style="padding:0 6px 0 4px; font-size:14px; line-height:16px;">&#128737;</td>
                    <td valign="top" width="45%" style="padding:0 0 0 0; font-size:11px; line-height:16px; color:#494456;">
                      <strong style="display:block; color:#1a1c1d;">Identity Verification.</strong>
                      If you didn't request this, safely ignore this email.
                    </td>
                  </tr>
                </table>

                <!-- Footer -->
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:16px;">
                  <tr>
                    <td align="center" style="font-size:10px; color:#7a7488;">
                      &copy; Bohol Island State University
                    </td>
                  </tr>
                </table>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
  </html>
  `.trim();
}
