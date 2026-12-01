import { WHATSAPP_NUMBER } from "@lalibela/site-config";

/** A WhatsApp chat with the business, the message typed in already. The number comes from site settings when set. */
export function whatsappHref(message: string, number?: string | null) {
  const digits = (number ?? `+${WHATSAPP_NUMBER}`).replace(/\D/g, "");
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}

/** A phone number stored as +251921963678, shown as +251 92 196 3678 (Ethiopian numbers; others in groups of three). */
export function displayPhone(e164: string) {
  const d = e164.replace(/\D/g, "");
  if (d.startsWith("251") && d.length === 12) return `+251 ${d.slice(3, 5)} ${d.slice(5, 8)} ${d.slice(8)}`;
  return `+${d.replace(/(\d{3})(?=\d)/g, "$1 ")}`;
}
