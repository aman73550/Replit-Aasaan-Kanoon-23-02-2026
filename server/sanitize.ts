const RESTRICTED_PHRASES = [
  "call me",
  "my number is",
  "mera number",
  "mera no",
  "whatsapp",
  "whats app",
  "watsapp",
  "contact me",
  "msg me",
  "message me",
  "dm me",
  "inbox me",
  "phone number",
  "mobile number",
  "number de do",
  "number bhej",
  "number send",
  "telegram",
  "signal app",
  "call karo",
  "call kro",
  "ring me",
  "mujhe call",
  "mujhe msg",
  "personal contact",
  "personal number",
];

const PHONE_REGEX = /(?:\+91[\s-]?)?(?:\d[\s-]?){10}(?:\b)?/g;

const EMAIL_REGEX = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g;

export function sanitizeForumText(text: string): string {
  let result = text;

  result = result.replace(PHONE_REGEX, "98******XX ");

  result = result.replace(EMAIL_REGEX, "us***@gmail.com");

  const phrasePattern = new RegExp(
    RESTRICTED_PHRASES.map((p) => p.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|"),
    "gi"
  );
  result = result.replace(phrasePattern, "[Removed by Security]");

  return result;
}
