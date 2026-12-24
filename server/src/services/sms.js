// SMS_PROVIDER: console (default, prints the code), fast2sms or twilio.
exports.sendSms = async (phone, code) => {
  const provider = (process.env.SMS_PROVIDER || 'console').toLowerCase();
  const message = `Your AbhyasSarthi code is ${code}. It expires in 10 minutes.`;
  if (provider === 'fast2sms') {
    const r = await fetch('https://www.fast2sms.com/dev/bulkV2', {
      method: 'POST',
      headers: { authorization: process.env.FAST2SMS_API_KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify({ route: 'otp', variables_values: code, numbers: phone.replace(/^\+?91/, '') })
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok || j.return === false) throw Object.assign(new Error('Could not send the SMS: ' + (j.message || r.statusText)), { status: 502 });
    return {};
  }
  if (provider === 'twilio') {
    const sid = process.env.TWILIO_ACCOUNT_SID;
    const r = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`, {
      method: 'POST',
      headers: { Authorization: 'Basic ' + Buffer.from(`${sid}:${process.env.TWILIO_AUTH_TOKEN}`).toString('base64'), 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ To: phone, From: process.env.TWILIO_FROM, Body: message })
    });
    if (!r.ok) {
      const j = await r.json().catch(() => ({}));
      throw Object.assign(new Error('Could not send the SMS: ' + (j.message || r.statusText)), { status: 502 });
    }
    return {};
  }
  console.log(`[sms:dev] To ${phone} | ${message}`);
  return { dev: true };
};
