// Small built-in list; matches whole words case-insensitively and masks them.
const WORDS = ['fuck', 'shit', 'bitch', 'bastard', 'asshole', 'dick', 'cunt', 'slut', 'whore', 'retard', 'chutiya', 'madarchod', 'bhenchod', 'gandu'];
const pattern = new RegExp(`\\b(${WORDS.join('|')})\\w*`, 'gi');

export function cleanChatText(raw) {
  return String(raw ?? '')
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u001f\u007f]/g, '')
    .trim()
    .slice(0, 200)
    .replace(pattern, (m) => m[0] + '*'.repeat(m.length - 1));
}
