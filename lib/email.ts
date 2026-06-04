import nodemailer from "nodemailer";

// Create reusable transporter using your configured SMTP
const createTransporter = () => {
  const {
    SMTP_HOST,
    SMTP_PORT,
    SMTP_USER,
    SMTP_PASS,
    SMTP_FROM_EMAIL,
    SMTP_FROM_NAME,
  } = process.env;

  if (!SMTP_HOST || !SMTP_PORT || !SMTP_USER || !SMTP_PASS) {
    console.warn("⚠️ SMTP credentials not configured in .env.local");
    return null;
  }

  return nodemailer.createTransport({
    host: SMTP_HOST,
    port: Number(SMTP_PORT),
    secure: Number(SMTP_PORT) === 465, // true for 465, false for other ports
    auth: {
      user: SMTP_USER,
      pass: SMTP_PASS,
    },
  });
};

export interface SendEmailOptions {
  to: string;
  subject: string;
  html: string;
  text?: string;
}

export async function sendEmail(options: SendEmailOptions): Promise<boolean> {
  try {
    const transporter = createTransporter();
    if (!transporter) {
      console.error("❌ Email service not configured");
      return false;
    }

    const {
      SMTP_FROM_EMAIL = "noreply@bisu.edu.ph",
      SMTP_FROM_NAME = "BISU E-Clearance",
    } = process.env;

    const result = await transporter.sendMail({
      from: `"${SMTP_FROM_NAME}" <${SMTP_FROM_EMAIL}>`,
      to: options.to,
      subject: options.subject,
      html: options.html,
      text: options.text,
    });

    console.log(`✅ Email sent to ${options.to} (Message ID: ${result.messageId})`);
    return true;
  } catch (error) {
    console.error("❌ Failed to send email:", error);
    return false;
  }
}

export function generateOtpEmailHtml(otpCode: string, studentName: string): string {
  return `
    <!DOCTYPE html>
    <html>
      <head>
        <meta charset="utf-8" />
        <style>
          body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
          .container { max-width: 600px; margin: 0 auto; padding: 20px; }
          .header { background-color: #1f2937; color: white; padding: 20px; text-align: center; border-radius: 5px 5px 0 0; }
          .content { background-color: #f9fafb; padding: 20px; border: 1px solid #e5e7eb; border-radius: 0 0 5px 5px; }
          .otp-box { background-color: #ffffff; border: 2px solid #3b82f6; padding: 20px; margin: 20px 0; text-align: center; border-radius: 5px; }
          .otp-code { font-size: 32px; font-weight: bold; letter-spacing: 2px; color: #3b82f6; font-family: monospace; }
          .footer { margin-top: 20px; padding-top: 20px; border-top: 1px solid #e5e7eb; font-size: 12px; color: #666; text-align: center; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1>BISU E-Clearance System</h1>
          </div>
          <div class="content">
            <p>Hi ${studentName},</p>
            <p>You requested a verification code for your student registration. Use the code below to complete your registration:</p>
            <div class="otp-box">
              <p>Your verification code:</p>
              <div class="otp-code">${otpCode}</div>
            </div>
            <p><strong>⏰ This code expires in 10 minutes.</strong></p>
            <p>If you didn't request this code, please ignore this email.</p>
            <div class="footer">
              <p>© 2024 Bohol Island State University. All rights reserved.</p>
              <p>This is an automated message, please do not reply to this email.</p>
            </div>
          </div>
        </div>
      </body>
    </html>
  `;
}
