const types = ["image/jpeg", "image/png", "image/gif", "image/webp"];

export const MAX_PHOTO_BYTES = 100 * 1024 * 1024;
export const MAX_STAFF_PHOTO_BYTES = 100 * 1024;

export function readPhoto(file: File, maxBytes = MAX_PHOTO_BYTES) {
  if (!types.includes(file.type)) return Promise.reject(new Error("Photo must be a JPG, PNG, GIF, or WEBP"));
  if (file.size > maxBytes) {
    const label = maxBytes >= 1024 * 1024 ? `${Math.round(maxBytes / (1024 * 1024))} MB` : `${Math.round(maxBytes / 1024)} KB`;
    return Promise.reject(new Error(`Photo must be ${label} or smaller`));
  }
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("Could not read the photo"));
    reader.readAsDataURL(file);
  });
}
