import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import test from 'node:test';

const root = new URL('../public/assets/ui/', import.meta.url);
const cards = {
  'cards/c1.webp': 86582, 'cards/c2.webp': 76564, 'cards/c3.webp': 82006,
  'cards/c4.webp': 69838, 'cards/c5.webp': 68552,
};
const portraits = {
  'cutins/archivist/archivist_grim.webp': 12418, 'cutins/archivist/archivist_stern.webp': 13020,
  'cutins/archivist/archivist_suspicious.webp': 12770, 'cutins/k/keeper_alert.webp': 17642,
  'cutins/k/keeper_neutral.webp': 17528, 'cutins/k/keeper_relieved.webp': 16108,
  'cutins/v/alert.webp': 15802, 'cutins/v/neutral.webp': 16728, 'cutins/v/relieved.webp': 15796,
};
const badges = { 'badges/log_audio.webp': 3542, 'badges/log_ledger.webp': 2418, 'badges/log_terminal.webp': 3714 };

function dimensions(bytes) {
  const format = bytes.toString('ascii', 12, 16);
  if (format === 'VP8X') return [1 + bytes.readUIntLE(24, 3), 1 + bytes.readUIntLE(27, 3)];
  assert.equal(format, 'VP8 ');
  assert.equal(bytes.readUIntLE(23, 3), 0x2a019d);
  return [bytes.readUInt16LE(26) & 0x3fff, bytes.readUInt16LE(28) & 0x3fff];
}

test('the staged UI inventory has all 17 exact asset paths, byte lengths and pixel sizes', () => {
  const actual = readdirSync(root, { recursive: true }).filter((path) => /\.webp$/i.test(path));
  assert.deepEqual(actual.sort(), Object.keys({ ...cards, ...portraits, ...badges }).sort());
  for (const [group, width, height] of [[cards, 960, 540], [portraits, 320, 320], [badges, 128, 128]]) {
    for (const [path, size] of Object.entries(group)) {
      const bytes = readFileSync(new URL(path, root));
      assert.equal(bytes.length, size, path);
      assert.equal(bytes.toString('ascii', 0, 4), 'RIFF', path);
      assert.equal(bytes.toString('ascii', 8, 12), 'WEBP', path);
      assert.deepEqual(dimensions(bytes), [width, height], path);
    }
  }
});
