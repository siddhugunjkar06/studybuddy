const nodemailer = require('nodemailer');

let transport;
const configured = () => !!(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS);

// Sends an email through SMTP. Without SMTP settings the message is printed in the server console (development).
exports.sendMail = async ({ to, subject, text }) => {
  if (!configured()) {
    console.log(`[mail:dev] To ${to} | ${subject}\n${text}`);
    return { dev: true };
  }
  if (!transport) {
    const port = Number(process.env.SMTP_PORT || 587);
    transport = nodemailer.createTransport({ host: process.env.SMTP_HOST, port, secure: port === 465, auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } });
  }
  await transport.sendMail({ from: process.env.MAIL_FROM || process.env.SMTP_USER, to, subject, text });
  return {};
};
