const ECC_PER_BLOCK = [10, 16, 26, 18, 24, 16, 18, 22, 22, 26, 30, 22, 22, 24, 24];
const BLOCKS = [1, 1, 1, 2, 2, 4, 4, 4, 5, 5, 5, 8, 9, 9, 10];
const MASKS: ((x: number, y: number) => boolean)[] = [
  (x, y) => (x + y) % 2 === 0,
  (_x, y) => y % 2 === 0,
  (x) => x % 3 === 0,
  (x, y) => (x + y) % 3 === 0,
  (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0,
  (x, y) => ((x * y) % 2) + ((x * y) % 3) === 0,
  (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2 === 0,
  (x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2 === 0,
];
const FINDER_RUNS = ["10111010000", "00001011101"];

const sizeOf = (version: number) => version * 4 + 17;

const alignmentCenters = (version: number) => {
  if (version === 1) return [];
  const count = Math.floor(version / 7) + 2;
  const step = Math.ceil((version * 4 + 4) / (count * 2 - 2)) * 2;
  const tail = Array.from({ length: count - 1 }, (_, index) => sizeOf(version) - 7 - index * step);
  return [6, ...tail.reverse()];
};

const codewordsOf = (version: number) => {
  const align = version === 1 ? 0 : Math.floor(version / 7) + 2;
  const alignment = align ? (25 * align - 10) * align - 55 : 0;
  const bits = (16 * version + 128) * version + 64 - alignment - (version >= 7 ? 36 : 0);
  return Math.floor(bits / 8);
};

const multiply = (left: number, right: number) => {
  let product = 0;
  for (let bit = 7; bit >= 0; bit--) {
    product = (product << 1) ^ ((product >>> 7) * 0x11d);
    product ^= ((right >>> bit) & 1) * left;
  }
  return product;
};

const divisorOf = (degree: number) => {
  const divisor = Array<number>(degree).fill(0);
  divisor[degree - 1] = 1;
  let root = 1;
  for (let round = 0; round < degree; round++) {
    for (let index = 0; index < degree; index++)
      divisor[index] = multiply(divisor[index] ?? 0, root) ^ (divisor[index + 1] ?? 0);
    root = multiply(root, 2);
  }
  return divisor;
};

const remainderOf = (data: number[], divisor: number[]) => {
  let remainder = divisor.map(() => 0);
  for (const byte of data) {
    const factor = byte ^ (remainder[0] ?? 0);
    remainder = divisor.map((coefficient, index) => (remainder[index + 1] ?? 0) ^ multiply(coefficient, factor));
  }
  return remainder;
};

const bitsOf = (value: number, length: number) =>
  Array.from({ length }, (_, index) => (value >>> (length - 1 - index)) & 1);

const encodeData = (bytes: Uint8Array, version: number, capacity: number) => {
  const bits = [
    ...bitsOf(4, 4),
    ...bitsOf(bytes.length, version < 10 ? 8 : 16),
    ...[...bytes].flatMap((byte) => bitsOf(byte, 8)),
  ];
  bits.push(...Array<number>(Math.min(4, capacity * 8 - bits.length)).fill(0));
  bits.push(...Array<number>((8 - (bits.length % 8)) % 8).fill(0));
  const words = Array.from({ length: bits.length / 8 }, (_, index) =>
    bits.slice(index * 8, index * 8 + 8).reduce((word, bit) => (word << 1) | bit, 0),
  );
  for (let pad = 0xec; words.length < capacity; pad ^= 0xec ^ 0x11) words.push(pad);
  return words;
};

const interleave = (data: number[], version: number) => {
  const blocks = BLOCKS[version - 1] ?? 1;
  const ecc = ECC_PER_BLOCK[version - 1] ?? 10;
  const total = codewordsOf(version);
  const long = total % blocks;
  const short = Math.floor(total / blocks) - ecc;
  const divisor = divisorOf(ecc);
  let start = 0;
  const parts = Array.from({ length: blocks }, (_, index) => {
    const words = data.slice(start, start + short + (index < blocks - long ? 0 : 1));
    start += words.length;
    return { words, check: remainderOf(words, divisor) };
  });
  const column = (index: number) => parts.flatMap(({ words }) => words.slice(index, index + 1));
  const checks = (index: number) => parts.map(({ check }) => check[index] ?? 0);
  return [
    ...Array.from({ length: short + 1 }, (_, index) => column(index)).flat(),
    ...Array.from({ length: ecc }, (_, index) => checks(index)).flat(),
  ];
};

const formatBits = (mask: number) => {
  let rest = mask;
  for (let round = 0; round < 10; round++) rest = (rest << 1) ^ ((rest >>> 9) * 0x537);
  return ((mask << 10) | rest) ^ 0x5412;
};

const versionBits = (version: number) => {
  let rest = version;
  for (let round = 0; round < 12; round++) rest = (rest << 1) ^ ((rest >>> 11) * 0x1f25);
  return (version << 12) | rest;
};

type Grid = (boolean | null)[][];

const put = (grid: Grid, x: number, y: number, dark: boolean) => {
  const row = grid[y];
  if (row && x >= 0 && x < row.length) row[x] = dark;
};

const drawFormat = (grid: Grid, mask: number) => {
  const size = grid.length;
  const bits = formatBits(mask);
  const bit = (index: number) => ((bits >>> index) & 1) === 1;
  for (let index = 0; index < 6; index++) put(grid, 8, index, bit(index));
  put(grid, 8, 7, bit(6));
  put(grid, 8, 8, bit(7));
  put(grid, 7, 8, bit(8));
  for (let index = 9; index < 15; index++) put(grid, 14 - index, 8, bit(index));
  for (let index = 0; index < 8; index++) put(grid, size - 1 - index, 8, bit(index));
  for (let index = 8; index < 15; index++) put(grid, 8, size - 15 + index, bit(index));
  put(grid, 8, size - 8, true);
};

const drawPatterns = (version: number) => {
  const size = sizeOf(version);
  const grid: Grid = Array.from({ length: size }, () => Array<boolean | null>(size).fill(null));
  for (let index = 0; index < size; index++) {
    put(grid, 6, index, index % 2 === 0);
    put(grid, index, 6, index % 2 === 0);
  }
  for (const [centerX, centerY] of [
    [3, 3],
    [size - 4, 3],
    [3, size - 4],
  ] as const)
    for (let dy = -4; dy <= 4; dy++)
      for (let dx = -4; dx <= 4; dx++) {
        const distance = Math.max(Math.abs(dx), Math.abs(dy));
        put(grid, centerX + dx, centerY + dy, distance !== 2 && distance !== 4);
      }
  const centers = alignmentCenters(version);
  const last = centers.length - 1;
  centers.forEach((x, column) => {
    centers.forEach((y, row) => {
      if ((column === 0 && (row === 0 || row === last)) || (column === last && row === 0)) return;
      for (let dy = -2; dy <= 2; dy++)
        for (let dx = -2; dx <= 2; dx++) put(grid, x + dx, y + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
    });
  });
  drawFormat(grid, 0);
  if (version >= 7) {
    const bits = versionBits(version);
    for (let index = 0; index < 18; index++) {
      const dark = ((bits >>> index) & 1) === 1;
      const far = size - 11 + (index % 3);
      const near = Math.floor(index / 3);
      put(grid, far, near, dark);
      put(grid, near, far, dark);
    }
  }
  return grid;
};

const placeData = (patterns: Grid, words: number[], mask: number): Grid => {
  const size = patterns.length;
  const grid = patterns.map((row) => [...row]);
  let index = 0;
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let step = 0; step < size; step++)
      for (const x of [right, right - 1]) {
        const y = ((right + 1) & 2) === 0 ? size - 1 - step : step;
        if (patterns[y]?.[x] !== null) continue;
        const dark = (((words[index >>> 3] ?? 0) >>> (7 - (index & 7))) & 1) === 1;
        put(grid, x, y, dark !== MASKS[mask]?.(x, y));
        index++;
      }
  }
  drawFormat(grid, mask);
  return grid;
};

const penaltyOf = (grid: Grid) => {
  const size = grid.length;
  const rows = grid.map((row) => row.map((dark) => (dark ? "1" : "0")).join(""));
  const columns = rows.map((_, x) => rows.map((row) => row[x]).join(""));
  let penalty = 0;
  for (const line of [...rows, ...columns]) {
    for (const run of line.match(/0{5,}|1{5,}/g) ?? []) penalty += run.length - 2;
    for (const pattern of FINDER_RUNS)
      for (let at = line.indexOf(pattern); at >= 0; at = line.indexOf(pattern, at + 1)) penalty += 40;
  }
  for (let y = 1; y < size; y++)
    for (let x = 1; x < size; x++) {
      const dark = grid[y]?.[x];
      if (dark === grid[y - 1]?.[x] && dark === grid[y]?.[x - 1] && dark === grid[y - 1]?.[x - 1]) penalty += 3;
    }
  const dark = rows.join("").replaceAll("0", "").length;
  return penalty + Math.floor(Math.abs(dark * 20 - size * size * 10) / (size * size)) * 10;
};

export const qrCode = (text: string): boolean[][] => {
  const bytes = new TextEncoder().encode(text);
  const capacityOf = (version: number) =>
    codewordsOf(version) - (ECC_PER_BLOCK[version - 1] ?? 0) * (BLOCKS[version - 1] ?? 0);
  const version = BLOCKS.findIndex((_, index) => capacityOf(index + 1) >= bytes.length + (index < 9 ? 2 : 3)) + 1;
  if (version === 0) throw new RangeError("Text is too long for a QR code");
  const words = interleave(encodeData(bytes, version, capacityOf(version)), version);
  const patterns = drawPatterns(version);
  const [best] = MASKS.map((_, mask) => placeData(patterns, words, mask))
    .map((grid) => ({ grid, penalty: penaltyOf(grid) }))
    .sort((left, right) => left.penalty - right.penalty);
  return (best?.grid ?? []).map((row) => row.map(Boolean));
};
