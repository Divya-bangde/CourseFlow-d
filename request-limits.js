export const hex = bytes => Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');
export const encode = value => new TextEncoder().encode(value);

export async function hash(value) {
  return hex(new Uint8Array(await crypto.subtle.digest('SHA-256', encode(value))));
}

export async function rateAllowed(db, bucket, subject, max, ms) {
  const now = Date.now();
  if (Math.random() < 0.01) await db.run('DELETE FROM request_limits WHERE expires_at <= ?', now);
  return Boolean(await db.first(`INSERT INTO request_limits(bucket, subject, count, expires_at) VALUES (?, ?, 1, ?)
    ON CONFLICT(bucket, subject) DO UPDATE SET count = CASE WHEN expires_at <= ? THEN 1 ELSE count + 1 END,
      expires_at = CASE WHEN expires_at <= ? THEN excluded.expires_at ELSE expires_at END
    WHERE expires_at <= ? OR count < ? RETURNING count`, bucket, subject, now + ms, now, now, now, max));
}
