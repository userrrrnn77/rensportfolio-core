// src/constants/adminIdentity.ts

/**
 * Fixed identity stamped onto every admin reply, regardless of what the
 * dashboard sends. Keeping this hardcoded (not from req.body) means a
 * compromised/buggy dashboard client can never impersonate a different
 * name or photo, and there's only one place to update it.
 */
export const ADMIN_REPLY_NAME = "Rensdev";
export const ADMIN_REPLY_AVATAR_URL =
  "https://assets.rensdev.my.id/comments/mylogo.jpg"; // TODO: swap in the real R2 URL

// Sentinel guestId for admin replies. Guaranteed to never collide with a
// real guest UUID (frontend generates those via crypto.randomUUID()), so
// ownership checks (existing.guestId !== guestId) still work correctly —
// only another request bearing this exact sentinel would "own" the
// comment, and nothing except this backend ever sets it.
export const ADMIN_REPLY_GUEST_ID = "admin:rensdev";
