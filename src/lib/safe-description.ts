import sanitizeHtml from "sanitize-html";
import { formatDescriptionParagraphs } from "@/lib/property-format";

/** A listing description as safe HTML. Server only: the sanitizer is ~100 KB of JavaScript. */
export function safeDescription(value: string): string {
  return sanitizeHtml(formatDescriptionParagraphs(value), {
    allowedTags: sanitizeHtml.defaults.allowedTags.concat(["h1", "h2", "img"]),
  });
}
