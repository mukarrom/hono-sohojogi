import sharp from 'sharp';
import { uploadToCloudinary, deleteFromCloudinary, CLOUDINARY_FOLDERS } from '../../config/cloudinary';
import { uploadToR2, R2_KEY_PREFIXES } from '../../config/r2';

export async function processAndUploadAvatar(
  buffer: Buffer,
  existingUrl?: string,
): Promise<string> {
  const optimized = await sharp(buffer)
    .resize(400, 400, { fit: 'cover' })
    .webp({ quality: 80 })
    .toBuffer();

  if (existingUrl) {
    const { extractPublicId } = await import('../../config/cloudinary');
    const publicId = extractPublicId(existingUrl);
    if (publicId) await deleteFromCloudinary(publicId).catch(() => {});
  }

  const result = await uploadToCloudinary(optimized, CLOUDINARY_FOLDERS.AVATARS);
  return result.url;
}

export async function processAndUploadCategoryIcon(
  buffer: Buffer,
  existingUrl?: string,
): Promise<string> {
  const optimized = await sharp(buffer)
    .resize(256, 256, { fit: 'cover' })
    .webp({ quality: 80 })
    .toBuffer();

  if (existingUrl) {
    const { extractPublicId } = await import('../../config/cloudinary');
    const publicId = extractPublicId(existingUrl);
    if (publicId) await deleteFromCloudinary(publicId).catch(() => {});
  }

  const result = await uploadToCloudinary(optimized, CLOUDINARY_FOLDERS.CATEGORIES);
  return result.url;
}

export async function processAndUploadServiceTemplateImage(
  buffer: Buffer,
  existingUrl?: string,
): Promise<string> {
  const optimized = await sharp(buffer)
    .resize(800, 600, { fit: 'cover' })
    .webp({ quality: 80 })
    .toBuffer();

  if (existingUrl) {
    const { extractPublicId } = await import('../../config/cloudinary');
    const publicId = extractPublicId(existingUrl);
    if (publicId) await deleteFromCloudinary(publicId).catch(() => {});
  }

  const result = await uploadToCloudinary(optimized, CLOUDINARY_FOLDERS.SERVICE_TEMPLATES);
  return result.url;
}

export async function processAndUploadKYCSelfie(
  buffer: Buffer,
): Promise<string> {
  const optimized = await sharp(buffer)
    .resize(600, 600, { fit: 'cover' })
    .webp({ quality: 85 })
    .toBuffer();

  const result = await uploadToCloudinary(optimized, CLOUDINARY_FOLDERS.KYC_SELFIE);
  return result.url;
}

export async function uploadKYCDocument(
  buffer: Buffer,
  providerId: string,
  side: 'front' | 'back',
): Promise<string> {
  const optimized = await sharp(buffer)
    .resize(1200, 800, { fit: 'inside' })
    .webp({ quality: 90 })
    .toBuffer();

  const key = `${R2_KEY_PREFIXES.KYC_NID}/${providerId}/${side}-${Date.now()}.webp`;
  await uploadToR2(key, optimized, 'image/webp');
  return key;
}
