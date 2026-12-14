/**
 * Compresses large camera photos (> 700 KB) using HTML5 canvas so uploads to
 * Google Drive via Apps Script / Vercel stay fast and reliable on mobile networks.
 * PDFs and small images are returned as-is.
 */
export async function optimizeAttachmentFile(file: File): Promise<{
  base64: string;
  mimeType: string;
  name: string;
}> {
  const isCompressibleImage =
    file.type.startsWith('image/') &&
    !file.type.includes('svg') &&
    !file.type.includes('gif') &&
    file.size > 700 * 1024;

  if (!isCompressibleImage) {
    const base64 = await readFileAsBase64(file);
    return {
      base64,
      mimeType: file.type || (file.name.toLowerCase().endsWith('.pdf') ? 'application/pdf' : 'image/jpeg'),
      name: file.name,
    };
  }

  try {
    const img = await loadImage(file);
    const maxDim = 1600;
    let { width, height } = img;
    if (width > maxDim || height > maxDim) {
      if (width >= height) {
        height = Math.round((height * maxDim) / width);
        width = maxDim;
      } else {
        width = Math.round((width * maxDim) / height);
        height = maxDim;
      }
    }

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return {
        base64: await readFileAsBase64(file),
        mimeType: file.type,
        name: file.name,
      };
    }

    ctx.drawImage(img, 0, 0, width, height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.82);
    const base64 = dataUrl.includes(',') ? dataUrl.split(',')[1] : dataUrl;
    const baseName = file.name.replace(/\.[^.]+$/, '');

    return {
      base64,
      mimeType: 'image/jpeg',
      name: `${baseName}.jpg`,
    };
  } catch {
    return {
      base64: await readFileAsBase64(file),
      mimeType: file.type,
      name: file.name,
    };
  }
}

function loadImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Image decode failed'));
    };
    img.src = objectUrl;
  });
}

export function readFileAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      const base64 = result.includes(',') ? result.split(',')[1] : result;
      resolve(base64);
    };
    reader.onerror = () => reject(new Error(`Failed to read ${file.name}`));
    reader.readAsDataURL(file);
  });
}
