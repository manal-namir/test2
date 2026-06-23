// Liste non exhaustive des domaines d'emails jetables/temporaires les plus courants.
// Utilisée pour bloquer les inscriptions avec des adresses temporaires.
const DISPOSABLE_DOMAINS = new Set<string>([
  "10minutemail.com", "10minutemail.net", "20minutemail.com", "tempmail.com", "temp-mail.org",
  "temp-mail.io", "tempmail.io", "tempmailo.com", "tempmail.net", "tempmail.plus",
  "mailinator.com", "mailinator.net", "mailinator.org", "mailinator2.com", "binkmail.com",
  "guerrillamail.com", "guerrillamail.net", "guerrillamail.org", "guerrillamail.biz",
  "guerrillamail.de", "guerrillamailblock.com", "sharklasers.com", "grr.la", "spam4.me",
  "yopmail.com", "yopmail.fr", "yopmail.net", "cool.fr.nf", "jetable.fr.nf", "nospam.ze.tc",
  "trashmail.com", "trashmail.net", "trashmail.de", "trashmail.io", "trashmail.ws",
  "throwawaymail.com", "throwaway.email", "fakeinbox.com", "fakemailgenerator.com",
  "getnada.com", "nada.email", "maildrop.cc", "mintemail.com", "mohmal.com", "moakt.com",
  "tempinbox.com", "tempinbox.co.uk", "dispostable.com", "discard.email", "discardmail.com",
  "harakirimail.com", "incognitomail.com", "mytrashmail.com", "spambox.us", "spambog.com",
  "spamgourmet.com", "spamfree24.org", "mailcatch.com", "mailnesia.com", "mailnull.com",
  "emailondeck.com", "emailtemporanea.net", "easytrashmail.com", "fastmail.fm",
  "mvrht.com", "owlpic.com", "rcpt.at", "rmqkr.net", "tempmailer.com", "tmpeml.com",
  "wegwerfmail.de", "wegwerfemail.de", "20mail.it", "1secmail.com", "1secmail.org",
  "1secmail.net", "esiix.com", "wwjmp.com", "anonbox.net", "anonymbox.com", "deadaddress.com",
  "fakemail.fr", "fakeemail.com", "trbvm.com", "burnermail.io", "guerillamail.com",
  "armyspy.com", "cuvox.de", "dayrep.com", "einrot.com", "fleckens.hu", "gustr.com",
  "jourrapide.com", "rhyta.com", "superrito.com", "teleworm.us"
]);

const PUBLIC_PROVIDER_DOMAINS = new Set<string>([
  "gmail.com", "googlemail.com", "yahoo.com", "yahoo.fr", "outlook.com", "hotmail.com",
  "hotmail.fr", "live.com", "live.fr", "msn.com", "icloud.com", "me.com", "mac.com",
  "aol.com", "protonmail.com", "proton.me", "pm.me", "gmx.com", "gmx.fr", "gmx.de",
  "mail.com", "zoho.com", "yandex.com", "yandex.ru", "free.fr", "orange.fr", "wanadoo.fr",
  "sfr.fr", "laposte.net", "bbox.fr", "neuf.fr", "numericable.fr", "fastmail.com"
]);

const EMAIL_REGEX = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;

export function isValidEmailFormat(email: string): boolean {
  if (!email || email.length > 254) return false;
  return EMAIL_REGEX.test(email.trim());
}

export function isDisposableEmail(email: string): boolean {
  const domain = email.trim().toLowerCase().split("@")[1];
  if (!domain) return false;
  if (DISPOSABLE_DOMAINS.has(domain)) return true;
  // Heuristique : sous-domaines suspects
  for (const d of DISPOSABLE_DOMAINS) {
    if (domain.endsWith("." + d)) return true;
  }
  return false;
}

export function isPublicProvider(email: string): boolean {
  const domain = email.trim().toLowerCase().split("@")[1];
  return domain ? PUBLIC_PROVIDER_DOMAINS.has(domain) : false;
}

export type EmailCheckResult =
  | { ok: true }
  | { ok: false; reason: "format" | "disposable" };

export function validateEmailForSignup(email: string): EmailCheckResult {
  if (!isValidEmailFormat(email)) return { ok: false, reason: "format" };
  if (isDisposableEmail(email)) return { ok: false, reason: "disposable" };
  return { ok: true };
}
