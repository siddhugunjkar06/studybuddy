const pdf = require('pdf-parse/lib/pdf-parse.js'); // direct path avoids the package's debug-mode bug

exports.extractText = async (file) => {
  const name = (file.originalname || '').toLowerCase();
  if (file.mimetype === 'application/pdf' || name.endsWith('.pdf')) {
    const data = await pdf(file.buffer);
    return data.text || '';
  }
  if ((file.mimetype || '').startsWith('text/') || /\.(txt|md)$/.test(name)) return file.buffer.toString('utf8');
  const e = new Error('Only PDF, TXT or MD files are supported.');
  e.status = 400;
  throw e;
};
