// Crop the centre of an image to width:height and save it as a small JPEG
function cropToJpeg(file, width, height) {
  return new Promise(function (resolve, reject) {
    const img = new Image();
    const objectUrl = URL.createObjectURL(file);

    img.onload = function () {
      const targetRatio = width / height;
      let sw = img.width;
      let sh = img.width / targetRatio;

      if (sh > img.height) {
        sh = img.height;
        sw = img.height * targetRatio;
      }

      const sx = (img.width - sw) / 2;
      const sy = (img.height - sh) / 2;

      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;

      const ctx = canvas.getContext("2d");
      ctx.fillStyle = "#15100f";
      ctx.fillRect(0, 0, width, height);
      ctx.drawImage(img, sx, sy, sw, sh, 0, 0, width, height);

      URL.revokeObjectURL(objectUrl);
      canvas.toBlob(function (blob) {
        if (blob) {
          resolve(blob);
        } else {
          reject(new Error("Could not process the image."));
        }
      }, "image/jpeg", 0.85);
    };

    img.onerror = function () {
      URL.revokeObjectURL(objectUrl);
      reject(new Error("That file is not a valid image."));
    };

    img.src = objectUrl;
  });
}

// Shrink an image to at most maxWidth pixels wide and save it as a JPEG
function resizeToJpeg(file, maxWidth) {
  return new Promise(function (resolve, reject) {
    const img = new Image();
    const objectUrl = URL.createObjectURL(file);

    img.onload = function () {
      const scale = Math.min(1, maxWidth / img.width);
      const width = Math.round(img.width * scale);
      const height = Math.round(img.height * scale);

      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;

      const ctx = canvas.getContext("2d");
      ctx.fillStyle = "#15100f";
      ctx.fillRect(0, 0, width, height);
      ctx.drawImage(img, 0, 0, width, height);

      URL.revokeObjectURL(objectUrl);
      canvas.toBlob(function (blob) {
        if (blob) {
          resolve(blob);
        } else {
          reject(new Error("Could not process the image."));
        }
      }, "image/jpeg", 0.8);
    };

    img.onerror = function () {
      URL.revokeObjectURL(objectUrl);
      reject(new Error("That file is not a valid image."));
    };

    img.src = objectUrl;
  });
}
