/**
 * Formats a school phone number into a safe https://wa.me/ deep link.
 * Normalizes local Ghana numbers (e.g. 0244123456 -> 233244123456)
 * while preserving full international numbers.
 */
export function normalizeWhatsAppDigits(rawPhone: string): string | null {
  const digits = (rawPhone || '').replace(/\D/g, '');
  if (digits.length < 7) return null;

  if (digits.startsWith('00') && digits.length > 9) {
    return digits.slice(2);
  }
  if (digits.length === 10 && digits.startsWith('0')) {
    return `233${digits.slice(1)}`;
  }
  if (digits.length === 9 && !digits.startsWith('0')) {
    return `233${digits}`;
  }
  return digits;
}

export function buildWhatsAppUrl(rawPhone: string, messageText: string): string | null {
  const digits = normalizeWhatsAppDigits(rawPhone);
  if (!digits) return null;
  const encoded = encodeURIComponent(messageText.trim());
  return `https://wa.me/${digits}?text=${encoded}`;
}

export function formatWhatsAppMessage(title: string, body: string, schoolName?: string): string {
  const header = schoolName
    ? `*Admoh Edu Consult — Notice for ${schoolName}*`
    : `*Admoh Edu Consult — Official Notice*`;
  return `${header}\n\n*${title.trim()}*\n${body.trim()}`;
}
