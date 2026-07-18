/**
 * Derives a human-friendly filename from a stored S3 key.
 *
 * s3Key format (see WP-B1 / Documentation): `${tenantId}/${openingId}/${timestamp}_${filename}`
 * This helper strips the path prefix and the leading `${timestamp}_` segment when present,
 * falling back gracefully for any key that doesn't match the expected shape.
 *
 * Local copy for the vendor module (mirrors `src/controllers/hiring/openings/deriveFilename.ts`)
 * to keep the vendor feature self-contained rather than reaching into the hiring-manager module.
 */
export function deriveFilename(s3Key: string): string {
  const basename = s3Key.split("/").pop() ?? s3Key;
  const underscoreIndex = basename.indexOf("_");

  if (underscoreIndex > 0) {
    const prefix = basename.slice(0, underscoreIndex);
    if (/^\d+$/.test(prefix)) {
      return basename.slice(underscoreIndex + 1);
    }
  }

  return basename;
}
