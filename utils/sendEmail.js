const nodemailer = require("nodemailer");

const sendEmail = async ({ email, subject, message }) => {
  const transporter = nodemailer.createTransport({
    service: "gmail",
    auth: {
      user: process.env.EMAIL_USER,
      pass: process.env.EMAIL_PASS,
    },
  });

  const info = await transporter.sendMail({
    from:    `"Support" <${process.env.EMAIL_USER}>`,
    to:      email,
    subject: subject,
    text:    message,
    html: `
      <div style="font-family:Arial,sans-serif;max-width:500px;margin:auto;padding:24px;border:1px solid #e5e7eb;border-radius:8px">
        <h2 style="color:#1e3c72">${subject}</h2>
        <p style="color:#374151">${message.replace(/\n/g, "<br>")}</p>
        <hr style="border:none;border-top:1px solid #e5e7eb;margin:20px 0">
        <p style="font-size:12px;color:#9ca3af">Cet email a été envoyé automatiquement, merci de ne pas y répondre.</p>
      </div>
    `,
  });

  console.log("✅ Email envoyé à :", email);
  console.log("📧 Message ID :", info.messageId);
  return info;
};

module.exports = sendEmail;