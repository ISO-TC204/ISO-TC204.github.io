/**
 * Convenors area configuration.
 *
 * To change the shared password:
 *   1. Compute SHA-256 of the new password (UTF-8, no trailing newline), e.g.:
 *        echo -n 'your-new-password' | shasum -a 256
 *   2. Paste the hex digest into PASSWORD_SHA256 below.
 *   3. Redeploy the site.
 *
 * This is an intentional lightweight gate (not cryptographic access control).
 * Do not put personal data into this file.
 */
window.TC204Convenors = window.TC204Convenors || {};

window.TC204Convenors.config = {
  /** SHA-256 of the shared password */
  PASSWORD_SHA256:
    "43e19550d675a4ea5180187b37507578fb79ab81901cb01ec17cf4f5755e1afb",
  SESSION_KEY: "tc204_convenors_unlocked",
  /** ISO/IEC Directives Part 1 reference used in helper text */
  DIRECTIVES_NOTE:
    "Aligned with ISO/IEC Directives, Part 1 (current edition), clause 2.2 for PWIs.",
};
