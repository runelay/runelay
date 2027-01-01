export async function* readChunksLimited(response: Response, maxBytes: number) {
  const declared = Number(response.headers.get("content-length"));
  if (Number.isFinite(declared) && declared > maxBytes) {
    await response.body?.cancel();
    throw new Error(`A resposta passou do limite de ${maxBytes} bytes.`);
  }
  if (!response.body) return;
  let total = 0;
  for await (const value of response.body) {
    total += value.byteLength;
    if (total > maxBytes) throw new Error(`A resposta passou do limite de ${maxBytes} bytes.`);
    yield value;
  }
}

export const readBytesLimited = async (response: Response, maxBytes: number): Promise<Uint8Array> => {
  const chunks: Uint8Array[] = [];
  for await (const chunk of readChunksLimited(response, maxBytes)) chunks.push(chunk);
  return new Uint8Array(Buffer.concat(chunks));
};

export const readTextLimited = async (response: Response, maxBytes: number) =>
  new TextDecoder().decode(await readBytesLimited(response, maxBytes));
