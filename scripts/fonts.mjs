// Converts the OFL fonts shipped by @fontsource into typeface JSON for three's TextGeometry
// (same conversion as three's TTFLoader, limited to printable Latin to keep files small).
import { readFileSync, writeFileSync } from 'node:fs';
import opentype from 'opentype.js';
const jobs = [
  ['@fontsource/space-grotesk/files/space-grotesk-latin-700-normal.woff', 'grotesk'],
  ['@fontsource/gochi-hand/files/gochi-hand-latin-400-normal.woff', 'hand'],
  ['@fontsource/jetbrains-mono/files/jetbrains-mono-latin-700-normal.woff', 'mono'],
];
const CHARS = [...Array(95)].map((_, i) => String.fromCharCode(32 + i)).join('') + '’‘“”–—…•©®™€£';
for (const [f, name] of jobs) {
  const b = readFileSync('node_modules/' + f);
  const font = opentype.parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength));
  const r = Math.round, scale = 100000 / ((font.unitsPerEm || 2048) * 72), glyphs = {};
  for (const ch of CHARS) {
    const g = font.charToGlyph(ch); if (!g || (g.index === 0 && ch !== ' ')) continue;
    const t = { ha: r(g.advanceWidth * scale), x_min: r((g.xMin || 0) * scale), x_max: r((g.xMax || 0) * scale), o: '' };
    for (const c of g.path.commands) {
      const ty = c.type.toLowerCase() === 'c' ? 'b' : c.type.toLowerCase(); t.o += ty + ' ';
      if (c.x !== undefined) t.o += r(c.x * scale) + ' ' + r(c.y * scale) + ' ';
      if (c.x1 !== undefined) t.o += r(c.x1 * scale) + ' ' + r(c.y1 * scale) + ' ';
      if (c.x2 !== undefined) t.o += r(c.x2 * scale) + ' ' + r(c.y2 * scale) + ' ';
    }
    glyphs[ch] = t;
  }
  const json = { glyphs, familyName: font.getEnglishName('fullName'), ascender: r(font.ascender * scale), descender: r(font.descender * scale),
    underlinePosition: font.tables.post.underlinePosition, underlineThickness: font.tables.post.underlineThickness,
    boundingBox: { xMin: font.tables.head.xMin, xMax: font.tables.head.xMax, yMin: font.tables.head.yMin, yMax: font.tables.head.yMax }, resolution: 1000 };
  writeFileSync(`src/fonts/${name}.json`, JSON.stringify(json));
  console.log(name, Object.keys(glyphs).length, 'glyphs');
}
