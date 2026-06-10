import nodemailer from 'nodemailer';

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
  magicLink: string
): Promise<void> {
  const mailOptions = {
    from: `"${process.env.SMTP_FROM_NAME}" <${process.env.SMTP_FROM_EMAIL}>`,
    to: email,
    subject: 'BISU E-Clearance - Login Magic Link',
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
        <h2 style="color: #333;">BISU E-Clearance Login</h2>
        <p>Hello,</p>
        <p>You have been invited to access the BISU E-Clearance system.</p>
        <p><strong>School ID:</strong> ${schoolId}</p>
        <p>Click the button below to log in to your student dashboard:</p>
        <p style="text-align: center; margin: 30px 0;">
          <a href="${magicLink}" 
             style="background-color: #4CAF50; color: white; padding: 12px 24px; 
                    text-decoration: none; border-radius: 4px; font-weight: bold;">
            Access Student Dashboard
          </a>
        </p>
        <p style="color: #666; font-size: 12px;">
          This link will expire in 24 hours. If you didn't request this login, please ignore this email.
        </p>
      </div>
    `,
  };

  await transporter.sendMail(mailOptions);
}
