/**
 * Shared gzip compression/decompression utilities
 * Used by SecureStorage and SecureIndexedDB
 */

/**
 * 解压后数据大小上限 (50MB)，防止 zip bomb 攻击
 */
const MAX_DECOMPRESSED_SIZE = 50 * 1024 * 1024;

/**
 * Check if CompressionStream/DecompressionStream APIs are available
 */
function isCompressionSupported(): boolean {
  return typeof CompressionStream !== "undefined" && typeof DecompressionStream !== "undefined";
}

/**
 * Compress a string using gzip (CompressionStream API)
 * Falls back to raw Base64 if CompressionStream is unavailable
 * @returns Base64-encoded compressed string (prefixed with "gz:" if compressed)
 */
const MAX_COMPRESSED_INPUT_SIZE = 50 * 1024 * 1024;

export async function compressString(data: string): Promise<string> {
  if (data.length > MAX_COMPRESSED_INPUT_SIZE) {
    throw new Error("[compress] Input data exceeds size limit (50MB)");
  }
  if (!isCompressionSupported()) {
    return `raw:${btoa(unescape(encodeURIComponent(data)))}`;
  }

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    start(controller) {
      controller.enqueue(encoder.encode(data));
      controller.close();
    },
  });
  const compressed = stream.pipeThrough(new CompressionStream("gzip"));
  const reader = compressed.getReader();
  const chunks: Uint8Array[] = [];
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
  }
  const merged = new Uint8Array(chunks.reduce((a, c) => a + c.length, 0));
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.length;
  }
  // Chunked Base64 encoding to avoid O(n²) string concatenation
  const CHUNK_SIZE = 8192;
  let binary = "";
  for (let i = 0; i < merged.length; i += CHUNK_SIZE) {
    binary += String.fromCharCode.apply(
      null,
      merged.subarray(i, i + CHUNK_SIZE) as unknown as number[],
    );
  }
  return `gz:${btoa(binary)}`;
}

/**
 * Decompress a gzip-compressed Base64 string
 * Supports both "gz:" prefixed (compressed) and "raw:" prefixed (fallback) formats
 * @returns Decompressed string, or null if not compressed
 */
export async function decompressString(data: string): Promise<string | null> {
  if (data.startsWith("raw:")) {
    return decodeURIComponent(escape(atob(data.slice(4))));
  }

  if (data.startsWith("gz:")) {
    data = data.slice(3);
  }

  if (!isCompressionSupported()) {
    return null;
  }

  try {
    const decoded = atob(data);
    const bytes = Uint8Array.from(decoded, (c) => c.charCodeAt(0));
    const stream = new ReadableStream({
      start(controller) {
        controller.enqueue(bytes);
        controller.close();
      },
    });
    const decompressed = stream.pipeThrough(new DecompressionStream("gzip"));
    const reader = decompressed.getReader();
    const chunks: Uint8Array[] = [];
    let totalSize = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      totalSize += value.length;
      if (totalSize > MAX_DECOMPRESSED_SIZE) {
        void reader.cancel();
        throw new Error("[compress] Decompressed data exceeds size limit (50MB)");
      }
      chunks.push(value);
    }
    const merged = new Uint8Array(totalSize);
    let offset = 0;
    for (const chunk of chunks) {
      merged.set(chunk, offset);
      offset += chunk.length;
    }
    return new TextDecoder().decode(merged);
  } catch {
    return null;
  }
}
