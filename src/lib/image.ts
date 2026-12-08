/**
 * Réduit une photo (data URL ou fichier) en JPEG d'au plus `maxSide` px :
 * envoi plus rapide, coût IA plus bas, et sous la limite de 4 Mo de l'API.
 */
export async function shrinkImage(src: string | Blob, maxSide = 1280, quality = 0.82): Promise<Blob> {
  const url = typeof src === "string" ? src : URL.createObjectURL(src);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const scale = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(img.naturalWidth * scale);
    canvas.height = Math.round(img.naturalHeight * scale);
    canvas.getContext("2d")!.drawImage(img, 0, 0, canvas.width, canvas.height);
    return await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Conversion impossible"))), "image/jpeg", quality),
    );
  } finally {
    if (typeof src !== "string") URL.revokeObjectURL(url);
  }
}
