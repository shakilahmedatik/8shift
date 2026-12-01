export function isVideoUrl(url?: string): boolean {
  if (!url) return false;
  const clean = url.split("?")[0].toLowerCase();
  return clean.endsWith(".mp4") || clean.endsWith(".webm") || clean.endsWith(".mov");
}

export function isGifUrl(url?: string): boolean {
  if (!url) return false;
  return url.split("?")[0].toLowerCase().endsWith(".gif");
}

function injectCloudinaryTransform(url: string, transform: string): string {
  const marker = "/upload/";
  const idx = url.indexOf(marker);
  if (idx === -1) return url;

  const prefix = url.slice(0, idx + marker.length);
  const rest = url.slice(idx + marker.length);

  // Skip if custom transforms already exist before the version segment (v12345/) or folder
  if (/^(f_|q_|w_|c_|pg_|so_)/.test(rest)) {
    return url;
  }

  return `${prefix}${transform}/${rest}`;
}

export function getOptimizedMediaUrl(
  url?: string,
  width = 720
): string | undefined {
  if (!url) return undefined;
  if (!url.includes("res.cloudinary.com")) return url;

  if (isVideoUrl(url)) {
    return injectCloudinaryTransform(url, `f_auto:video,q_auto,w_${width},c_limit`);
  }
  return injectCloudinaryTransform(url, `f_auto,q_auto,w_${width},c_limit`);
}

export function getMediaPosterUrl(
  url?: string,
  width = 480
): string | undefined {
  if (!url) return undefined;
  if (!url.includes("res.cloudinary.com")) {
    return isVideoUrl(url) ? undefined : url;
  }

  if (isVideoUrl(url)) {
    const transformed = injectCloudinaryTransform(
      url,
      `so_1,f_jpg,q_auto,w_${width},c_limit`
    );
    return transformed.replace(/\.(mp4|webm|mov)(\?.*)?$/i, ".jpg$2");
  }

  if (isGifUrl(url)) {
    const transformed = injectCloudinaryTransform(
      url,
      `pg_1,f_jpg,q_auto,w_${width},c_limit`
    );
    return transformed.replace(/\.gif(\?.*)?$/i, ".jpg$1");
  }

  return injectCloudinaryTransform(url, `f_auto,q_auto,w_${width},c_limit`);
}
