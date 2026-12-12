/**
 * Client-side Image Watermarking Utility for BAYT (بَيْت)
 * Stamps a clean branded watermark ("بَيْت | BAYT") on uploaded apartment photos
 * to protect listings from theft and promote brand recognition.
 */

export async function applyBaytWatermark(file: File): Promise<File> {
  if (typeof window === "undefined") return file;
  if (!file.type.startsWith("image/")) return file;

  return new Promise((resolve) => {
    const img = new Image();
    const objectUrl = URL.createObjectURL(file);

    img.onload = () => {
      try {
        URL.revokeObjectURL(objectUrl);

        // Cap max dimension at 1600px for fast mobile upload & sharp quality
        const MAX_DIM = 1600;
        let width = img.naturalWidth || img.width;
        let height = img.naturalHeight || img.height;

        if (width > MAX_DIM || height > MAX_DIM) {
          const ratio = Math.min(MAX_DIM / width, MAX_DIM / height);
          width = Math.round(width * ratio);
          height = Math.round(height * ratio);
        }

        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");

        if (!ctx) {
          resolve(file);
          return;
        }

        // 1. Draw original image
        ctx.drawImage(img, 0, 0, width, height);

        // 2. Subtle centered diagonal watermark (anti-crop protection)
        ctx.save();
        ctx.translate(width / 2, height / 2);
        ctx.rotate(-Math.PI / 10);
        const centerFontSize = Math.max(24, Math.round(Math.min(width, height) * 0.085));
        ctx.font = `800 ${centerFontSize}px "IBM Plex Sans Arabic", Arial, sans-serif`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.shadowColor = "rgba(0, 0, 0, 0.35)";
        ctx.shadowBlur = 8;
        ctx.fillStyle = "rgba(255, 255, 255, 0.24)";
        ctx.fillText("بَيْت  |  BAYT", 0, 0);
        ctx.restore();

        // 3. Crisp corner brand badge (bottom-right)
        const pad = Math.max(14, Math.round(width * 0.025));
        const badgeFontSize = Math.max(13, Math.round(width * 0.022));
        ctx.font = `700 ${badgeFontSize}px "IBM Plex Sans Arabic", Arial, sans-serif`;
        const label = "بَيْت | BAYT";
        const textWidth = ctx.measureText(label).width;
        const badgeW = textWidth + badgeFontSize * 2.1;
        const badgeH = badgeFontSize * 2.0;
        const badgeX = width - badgeW - pad;
        const badgeY = height - badgeH - pad;
        const radius = Math.round(badgeH * 0.35);

        // Rounded badge background (#4e2e6d with slight transparency)
        ctx.save();
        ctx.beginPath();
        ctx.roundRect(badgeX, badgeY, badgeW, badgeH, radius);
        ctx.fillStyle = "rgba(78, 46, 109, 0.85)";
        ctx.fill();
        ctx.lineWidth = 1.5;
        ctx.strokeStyle = "rgba(71, 236, 181, 0.75)";
        ctx.stroke();

        // Mint green accent dot (#47ecb5)
        ctx.beginPath();
        ctx.arc(badgeX + badgeFontSize * 0.8, badgeY + badgeH / 2, badgeFontSize * 0.28, 0, Math.PI * 2);
        ctx.fillStyle = "#47ecb5";
        ctx.fill();

        // White badge text
        ctx.fillStyle = "#ffffff";
        ctx.textAlign = "right";
        ctx.textBaseline = "middle";
        ctx.fillText(label, badgeX + badgeW - badgeFontSize * 0.65, badgeY + badgeH / 2 + 1);
        ctx.restore();

        // Export watermarked JPEG
        canvas.toBlob(
          (blob) => {
            if (!blob) {
              resolve(file);
              return;
            }
            const baseName = file.name.replace(/\.[^.]+$/, "");
            const watermarkedFile = new File([blob], `${baseName}_bayt.jpg`, {
              type: "image/jpeg",
              lastModified: Date.now(),
            });
            resolve(watermarkedFile);
          },
          "image/jpeg",
          0.88
        );
      } catch {
        resolve(file);
      }
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(file);
    };

    img.src = objectUrl;
  });
}
