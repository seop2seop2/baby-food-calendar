// icons/icon.svg로 홈 화면 아이콘 PNG를 만든다. 저장소 루트에서 `npm run icons`로 실행한다.
import sharp from 'sharp';

for (const size of [180, 192, 512]) {
  await sharp('icons/icon.svg', { density: 300 })
    .resize(size, size)
    .flatten({ background: '#ffffff' })
    .png()
    .toFile(`icons/icon-${size}.png`);
  console.log(`icons/icon-${size}.png`);
}
