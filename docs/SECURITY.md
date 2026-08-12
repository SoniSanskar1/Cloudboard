# Security

- Passwords are normalized by email and hashed with bcrypt cost 12. Secure HttpOnly, SameSite=Lax cookies hold random session tokens; only token hashes are stored.
- Each paired device receives one random bearer token once. Turso stores only SHA-256 hashes. Revocation immediately excludes the device.
- Six-digit pairing codes expire after five minutes, are stored hashed, and are consumed atomically once.
- Clipboard payloads use AES-256-GCM authenticated encryption with a unique 96-bit nonce. The key stays in Vercel server environment variables.
- This is encrypted application storage, **not zero-knowledge end-to-end encryption**, because the Vercel backend can decrypt content.
- All item lookups include user ownership and TTL checks. History never embeds image content. Content responses use `private, no-store` and `nosniff`.
- The app never intentionally logs clipboard data, passwords, bearer tokens, or secrets. Keep Vercel/Turso request logging configured without bodies.
- Cookie-authenticated mutations validate same-origin requests. React output encoding mitigates XSS; Drizzle parameterizes database queries.
- Windows tokens are encrypted using Electron `safeStorage`, backed by Windows DPAPI.

Rotate a suspected device token by revoking and re-pairing the device. Rotate `DATA_ENCRYPTION_KEY` only with a migration/re-encryption plan; old records cannot be decrypted with a new key and should otherwise be allowed to expire first.
