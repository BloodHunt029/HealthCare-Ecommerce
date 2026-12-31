const load = (file) => new Promise((resolve, reject) => {
  const url = URL.createObjectURL(file);
  const img = new window.Image();
  img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
  img.onerror = () => {
    URL.revokeObjectURL(url);
    reject(new Error(`${file.name} is not a picture this browser can read. Use a JPG, PNG or WEBP file.`));
  };
  img.src = url;
});
function draw(img, maxSize, clear = false) {
  const scale = Math.min(1, maxSize / Math.max(img.width, img.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(img.width * scale));
  canvas.height = Math.max(1, Math.round(img.height * scale));
  const ctx = canvas.getContext('2d');
  if (!clear) {
    ctx.fillStyle = '#ffffff'; // a transparent PNG would turn black
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  return canvas;
}

/** Reads a chosen picture as a small JPEG, because pictures are stored inside database documents (1 MB each at most). */
export async function readImage(file, maxSize = 1000) {
  return draw(await load(file), maxSize).toDataURL('image/jpeg', 0.75);
}

/** A picture for the website's design. All of them share one document, so each is made to fit in about 130 KB. A logo keeps its clear background. */
export async function readPhoto(file, { logo = false } = {}) {
  const img = await load(file);
  if (logo) {
    for (const size of [480, 320, 200]) {
      const data = draw(img, size, true).toDataURL('image/png');
      if (data.length < 90000) return data;
    }
    return draw(img, 320).toDataURL('image/jpeg', 0.8);
  }
  let data;
  for (const size of [1400, 1200, 1000, 800]) {
    const canvas = draw(img, size);
    for (const quality of [0.8, 0.68, 0.55]) {
      data = canvas.toDataURL('image/jpeg', quality);
      if (data.length < 175000) return data;
    }
  }
  return data;
}
