/**
 * XSS Sanitization Utility
 * Requirements: 26.6
 *
 * Sanitizes user-generated content to prevent XSS attacks
 * Used for reviews, support tickets, and other user inputs
 */

import DOMPurify from "isomorphic-dompurify";

/**
 * Sanitize HTML content to prevent XSS attacks
 * Requirement: 26.6
 *
 * @param dirty - Untrusted HTML string
 * @param allowedTags - Optional array of allowed HTML tags
 * @returns Sanitized HTML string
 */
export function sanitizeHtml(dirty: string, allowedTags?: string[]): string {
  if (!dirty) return "";

  const config = {
    ALLOWED_TAGS: allowedTags || [
      "b",
      "i",
      "em",
      "strong",
      "p",
      "br",
      "ul",
      "ol",
      "li",
    ],
    ALLOWED_ATTR: [],
    KEEP_CONTENT: true,
    RETURN_TRUSTED_TYPE: false,
  };

  return DOMPurify.sanitize(dirty, config) as string;
}

/**
 * Sanitize plain text (removes all HTML)
 * Requirement: 26.6
 *
 * @param dirty - Untrusted string
 * @returns Plain text with HTML stripped
 */
export function sanitizeText(dirty: string): string {
  if (!dirty) return "";

  return DOMPurify.sanitize(dirty, {
    ALLOWED_TAGS: [],
    KEEP_CONTENT: true,
  }) as string;
}

/**
 * Sanitize review comment
 * Allows basic formatting but removes dangerous content
 * Requirement: 26.6
 *
 * @param comment - Review comment from user
 * @returns Sanitized comment
 */
export function sanitizeReviewComment(comment: string): string {
  return sanitizeHtml(comment, ["b", "i", "em", "strong", "br"]);
}

/**
 * Sanitize support ticket content
 * Allows more formatting for support tickets
 * Requirement: 26.6
 *
 * @param content - Support ticket description
 * @returns Sanitized content
 */
export function sanitizeSupportTicket(content: string): string {
  return sanitizeHtml(content, [
    "b",
    "i",
    "em",
    "strong",
    "p",
    "br",
    "ul",
    "ol",
    "li",
  ]);
}

/**
 * Escape special characters for safe display
 * Requirement: 26.6
 *
 * @param str - String to escape
 * @returns Escaped string
 */
export function escapeHtml(str: string): string {
  if (!str) return "";

  const map: Record<string, string> = {
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#x27;",
    "/": "&#x2F;",
  };

  return str.replace(/[&<>"'/]/g, (char) => map[char]);
}

/**
 * Validate and sanitize user input
 * Combines validation with sanitization
 * Requirement: 26.5, 26.6
 *
 * @param input - User input
 * @param maxLength - Maximum allowed length
 * @returns Sanitized and validated input
 */
export function validateAndSanitize(
  input: string,
  maxLength: number = 1000,
): string {
  if (!input) return "";

  // Trim whitespace
  let sanitized = input.trim();

  // Enforce max length
  if (sanitized.length > maxLength) {
    sanitized = sanitized.substring(0, maxLength);
  }

  // Sanitize HTML
  sanitized = sanitizeText(sanitized);

  return sanitized;
}
