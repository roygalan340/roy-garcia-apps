import fs from 'fs';
import path from 'path';
import { PNG } from 'pngjs';

const inputPath = path.resolve('public/assets/aistudio/image_1e6babd1.png');
const outputDir = path.resolve('public/stamps');

if (!fs.existsSync(outputDir)) {
  fs.mkdirSync(outputDir, { recursive: true });
}

fs.createReadStream(inputPath)
  .pipe(new PNG())
  .on('parsed', function () {
    console.log(`Loaded image: ${this.width} x ${this.height}`);

    function crop(x, y, w, h, outFile) {
      // Bounds check
      x = Math.max(0, Math.min(x, this.width - 1));
      y = Math.max(0, Math.min(y, this.height - 1));
      w = Math.min(w, this.width - x);
      h = Math.min(h, this.height - y);

      const out = new PNG({ width: w, height: h });
      for (let cy = 0; cy < h; cy++) {
        for (let cx = 0; cx < w; cx++) {
          const srcIdx = ((y + cy) * this.width + (x + cx)) << 2;
          const dstIdx = (cy * w + cx) << 2;
          out.data[dstIdx] = this.data[srcIdx];
          out.data[dstIdx + 1] = this.data[srcIdx + 1];
          out.data[dstIdx + 2] = this.data[srcIdx + 2];
          out.data[dstIdx + 3] = this.data[srcIdx + 3];
        }
      }
      out.pack().pipe(fs.createWriteStream(path.join(outputDir, outFile)));
      console.log(`Saved ${outFile} (${w}x${h})`);
    }

    // 1. Large S-842 from Detail view (Col 3)
    crop.call(this, 670, 85, 175, 180, 's842_large.png');

    // 2. S-842 from Catalog (Col 2)
    crop.call(this, 335, 142, 105, 115, 's842.png');

    // 3. S-722 from Catalog (Col 2)
    crop.call(this, 337, 275, 105, 115, 's722.png');

    // 4. Pocket 37x14 mm (Col 2)
    crop.call(this, 338, 400, 105, 115, 'pocket.png');

    // 5. Redondo 38mm (Col 2)
    crop.call(this, 340, 520, 100, 75, 'redondo.png');

    // 6. Carousel banner Trodat duo (Col 1)
    crop.call(this, 32, 160, 240, 165, 'banner_duo.png');

    // 7. Variety group from About page (Row 2 Col 1)
    crop.call(this, 40, 970, 225, 130, 'variety.png');

    // 8. Full Promo Poster (Row 2 Col 4)
    crop.call(this, 922, 730, 266, 520, 'promo_poster.png');
  });
