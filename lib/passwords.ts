/** What the site takes as a new password. */
export const PASSWORD_LENGTH = { min: 8, max: 200 };

// No l, 1, i, o and 0: these passwords get read out and typed.
const CHARACTERS = "abcdefghjkmnpqrstuvwxyz23456789";

/** Four groups of four, such as "k7mf-w3xq-9tbr-p4hn": too many to guess, and still easy to pass on. */
export function strongPassword(): string {
  const numbers = crypto.getRandomValues(new Uint32Array(16));
  const characters = Array.from(numbers, (number) => CHARACTERS[number % CHARACTERS.length]).join("");
  return characters.replace(/.{4}(?=.)/g, "$&-");
}
