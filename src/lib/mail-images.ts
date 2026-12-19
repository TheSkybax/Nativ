import { MAIL_IMAGE_MAX_DATA_URL_LENGTH, type MailImage } from "./mail";
import { getImageFileError } from "./post-images";

const maxStoredImageDimension = 1200;
const keepOriginalLength = 150_000;
const startQuality = 0.78;
const minQuality = 0.4;

function readFileAsDataUrl(file: File) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        resolve(reader.result);
      } else {
        reject(new Error(`"${file.name}" could not be read.`));
      }
    };
    reader.onerror = () => reject(new Error(`"${file.name}" could not be read.`));
    reader.readAsDataURL(file);
  });
}

function loadImage(src: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("One of those images could not be read."));
    image.src = src;
  });
}

/**
 * Mail stays in browser storage, so large photos are scaled down and encoded
 * before they join a letter. Small images keep their original bytes.
 */
export async function prepareMailImage(file: File): Promise<MailImage> {
  const fileError = getImageFileError(file);
  if (fileError) {
    throw new Error(fileError);
  }

  const dataUrl = await readFileAsDataUrl(file);
  if (dataUrl.length <= keepOriginalLength) {
    return { url: dataUrl };
  }

  const image = await loadImage(dataUrl);
  const width = Math.max(1, image.naturalWidth);
  const height = Math.max(1, image.naturalHeight);
  const scale = Math.min(1, maxStoredImageDimension / Math.max(width, height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(width * scale));
  canvas.height = Math.max(1, Math.round(height * scale));
  const context = canvas.getContext("2d");
  if (!context) {
    throw new Error("One of those images could not be read.");
  }
  context.drawImage(image, 0, 0, canvas.width, canvas.height);

  let format = "image/webp";
  let quality = startQuality;
  let compressed = canvas.toDataURL(format, quality);
  if (!compressed.startsWith("data:image/webp")) {
    format = "image/jpeg";
    compressed = canvas.toDataURL(format, quality);
  }
  while (
    compressed.length > MAIL_IMAGE_MAX_DATA_URL_LENGTH &&
    quality > minQuality
  ) {
    quality -= 0.1;
    compressed = canvas.toDataURL(format, quality);
  }

  const chosen = compressed.length < dataUrl.length ? compressed : dataUrl;
  if (chosen.length > MAIL_IMAGE_MAX_DATA_URL_LENGTH) {
    throw new Error(`"${file.name}" is too large to attach. Try a smaller image.`);
  }
  return { url: chosen };
}
