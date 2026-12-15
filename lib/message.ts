export interface SurprisePayload {
  recipient: string;
  sender: string;
  paragraphs: string[];
}

/** Splits the authored message into paragraphs on blank lines, keeping single line breaks. */
export function toParagraphs(text: string): string[] {
  return text
    .replace(/\r\n/g, "\n")
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);
}
