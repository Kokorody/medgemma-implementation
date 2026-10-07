/**
 * Client-Side Image Optimizer
 * Downsamples and compresses high-resolution smartphone camera photos (e.g. 5-15MB)
 * to an optimal ~1280px WebP/JPEG payload (<300KB) before transmission.
 * Crucial for mobile traffic from Instagram Bio / Linktree over 4G/cellular connections.
 */

export interface OptimizedImageResult {
  base64: string;
  mimeType: string;
  originalSize: number;
  compressedSize: number;
  width: number;
  height: number;
  compressionRatio: string;
}

/**
 * Optimizes an uploaded File object via an offscreen HTML5 Canvas.
 * Max dimension: 1280px (preserves full medical legibility for ultrasound text & markers)
 * Output format: image/webp (fallback to image/jpeg if webp canvas export is unsupported)
 * Quality: 0.82
 */
export async function optimizeImageFile(
  file: File,
  maxDimension = 1280,
  quality = 0.82
): Promise<OptimizedImageResult> {
  const originalSize = file.size;

  return new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.onerror = () => {
      reject(new Error("Gagal membaca file gambar."));
    };

    reader.onload = (event) => {
      const img = new Image();

      img.onerror = () => {
        reject(new Error("File gambar tidak valid atau rusak."));
      };

      img.onload = () => {
        let { width, height } = img;

        // Calculate aspect-ratio preserved downscaled dimensions
        if (width > maxDimension || height > maxDimension) {
          if (width > height) {
            height = Math.round((height * maxDimension) / width);
            width = maxDimension;
          } else {
            width = Math.round((width * maxDimension) / height);
            height = maxDimension;
          }
        }

        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;

        const ctx = canvas.getContext("2d");
        if (!ctx) {
          // Fallback if canvas context fails
          const rawBase64 = event.target?.result as string;
          resolve({
            base64: rawBase64,
            mimeType: file.type || "image/jpeg",
            originalSize,
            compressedSize: originalSize,
            width: img.width,
            height: img.height,
            compressionRatio: "1.0x"
          });
          return;
        }

        // Draw with high quality smoothing
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = "high";
        ctx.drawImage(img, 0, 0, width, height);

        // Try WebP first, fallback to JPEG
        let mimeType = "image/webp";
        let base64 = canvas.toDataURL(mimeType, quality);

        if (!base64.startsWith("data:image/webp")) {
          mimeType = "image/jpeg";
          base64 = canvas.toDataURL(mimeType, quality);
        }

        // Estimate byte size from base64 string
        const base64Content = base64.split(",")[1] || "";
        const compressedSize = Math.round((base64Content.length * 3) / 4);
        const ratio = (originalSize / Math.max(compressedSize, 1)).toFixed(1) + "x";

        resolve({
          base64,
          mimeType,
          originalSize,
          compressedSize,
          width,
          height,
          compressionRatio: ratio
        });
      };

      img.src = event.target?.result as string;
    };

    reader.readAsDataURL(file);
  });
}

/**
 * Format bytes to human readable string (KB / MB)
 */
export function formatBytes(bytes: number, decimals = 1): string {
  if (bytes === 0) return "0 B";
  const k = 1024;
  const dm = decimals < 0 ? 0 : decimals;
  const sizes = ["B", "KB", "MB", "GB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(dm)) + " " + sizes[i];
}
