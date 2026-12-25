export const nextAccountName = (sourceName: string, taken: Set<string>) => {
  const base = sourceName.replace(/_\d+$/, "");
  let suffix = 2;
  while (taken.has(`${base}_${suffix}`)) suffix += 1;
  return `${base}_${suffix}`;
};
