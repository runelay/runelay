export async function readConnectionFile(files: ArrayLike<File>) {
  const file = files[0];
  if (files.length !== 1 || !file || !/\.(?:json|toml)$/i.test(file.name)) return "sources.import.format";
  if (file.size > 25 * 1024 * 1024) return "sources.import.tooLarge";
  try {
    const content = (await file.text()).replace(/^\uFEFF/, "");
    if (!content.trim() || content.includes("\0")) return "sources.import.invalid";
    return { content, filename: file.name };
  } catch {
    return "sources.import.invalid";
  }
}
