const [file, ...rest] = process.argv.slice(2);

function usage(): never {
  console.error("Usage: bun scripts/check-coverage.ts <lcov.info> --lines <pct> --functions <pct>");
  process.exit(2);
}

function flag(name: string): number {
  const index = rest.indexOf(`--${name}`);
  const value = Number(rest[index + 1]);
  if (index === -1 || !Number.isFinite(value)) usage();
  return value;
}

if (!file) usage();
const minimum = { lines: flag("lines"), functions: flag("functions") };

const lcov = Bun.file(file);
if (!(await lcov.exists())) {
  console.error(`Coverage report not found: ${file}`);
  process.exit(2);
}

const totals = { LF: 0, LH: 0, FNF: 0, FNH: 0 };
for (const line of (await lcov.text()).split("\n")) {
  const [key, value] = line.split(":");
  if (key in totals) totals[key as keyof typeof totals] += Number(value);
}

const percent = (hit: number, found: number) => (found === 0 ? 100 : (hit / found) * 100);
const measured = { lines: percent(totals.LH, totals.LF), functions: percent(totals.FNH, totals.FNF) };

let failed = false;
for (const metric of ["lines", "functions"] as const) {
  const ok = measured[metric] >= minimum[metric];
  failed ||= !ok;
  console.log(
    `${ok ? "ok  " : "FAIL"} ${metric.padEnd(9)} ${measured[metric].toFixed(2)}% (minimum ${minimum[metric]}%)`,
  );
}

if (failed) {
  console.error("Total coverage dropped below the minimum.");
  process.exit(1);
}
