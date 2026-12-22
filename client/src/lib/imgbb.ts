/** Uploads an image to ImgBB and returns its direct link. The key comes from NEXT_PUBLIC_IMGBB_API_KEY. */

const IMGBB_KEY = process.env.NEXT_PUBLIC_IMGBB_API_KEY ?? "";

export const imgbbEnabled = IMGBB_KEY.length > 0;

export const IMAGE_MAX_BYTES = 5 * 1024 * 1024;
export const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];

export function checkImageFile(file: File): string | null {
  if (!IMAGE_TYPES.includes(file.type)) return "Choose a JPG, PNG, WebP or GIF image.";
  if (file.size > IMAGE_MAX_BYTES) return "The image must be 5 MB or smaller.";
  return null;
}

export async function uploadToImgbb(file: File): Promise<string> {
  const body = new FormData();
  body.append("image", file);

  const res = await fetch(`https://api.imgbb.com/1/upload?key=${encodeURIComponent(IMGBB_KEY)}`, { method: "POST", body });
  const json = (await res.json().catch(() => null)) as { success?: boolean; data?: { display_url?: string; url?: string } } | null;

  const link = json?.data?.display_url ?? json?.data?.url;
  if (!res.ok || !json?.success || !link) throw new Error("Upload failed. Try again or paste an image link instead.");
  return link;
}
