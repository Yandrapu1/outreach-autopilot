import nodemailer from 'nodemailer';

export function createGmailTransporter() {
  const user = process.env.GMAIL_USER;
  const pass = process.env.GMAIL_APP_PASSWORD;

  if (!user || !pass) {
    throw new Error('GMAIL_USER and GMAIL_APP_PASSWORD must be configured.');
  }

  return nodemailer.createTransport({
    service: 'gmail',
    auth: { user, pass },
  });
}

export interface SendMailOptions {
  to: string;
  subject: string;
  text: string;
  inReplyTo?: string | null;
}

export async function sendPlainEmail(opts: SendMailOptions): Promise<string> {
  const transporter = createGmailTransporter();
  const senderName = process.env.SENDER_NAME || 'Yandrapu Pradeep';
  const gmailUser = process.env.GMAIL_USER!;

  const info = await transporter.sendMail({
    from: `"${senderName}" <${gmailUser}>`,
    to: opts.to,
    subject: opts.subject,
    text: opts.text,
    ...(opts.inReplyTo
      ? {
          inReplyTo: opts.inReplyTo,
          references: opts.inReplyTo,
        }
      : {}),
  });

  return info.messageId;
}
