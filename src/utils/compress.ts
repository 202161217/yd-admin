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
 * 当前环境能否解压 `gz:` 载荷。
 *
 * 与 {@link isCompressionSupported} 分开导出，是因为「**读**一段已有数据」与
 * 「**写**一段新数据」在同一环境里的可行域不同：写入侧没有 API 时降级成 `raw:`，
 * 读取侧没有 API 却只能面对一段祖先环境写下的 `gz:` —— 此时**不是数据损坏**，
 * 只是这台设备暂时解不开。调用方据此必须保留条目，不能按「解密失败」删除。
 */
export function isDecompressSupported(): boolean {
  return typeof DecompressionStream !== "undefined";
}

/**
 * Compress a string using gzip (CompressionStream API)
 * Falls back to raw Base64 if CompressionStream is unavailable
 * @returns Base64-encoded compressed string (prefixed with "gz:" if compressed)
 */
const MAX_COMPRESSED_INPUT_SIZE = 50 * 1024 * 1024;

/**
 * 把任意字符串编码成「只含 0~255 码元」的 latin1 串，供 `btoa` 使用。
 *
 * ⚠️ 不能再用 `unescape(encodeURIComponent(data))`（第九十二轮）：
 * `encodeURIComponent` 对**孤立代理项**（`"\uD800"` 单独出现，常见来源是
 * 截断的 emoji / 按字节切的聊天分片 / 损坏的代理对）抛 `URIError: URI malformed`。
 * `TextEncoder` 则在编码时把孤立代理项替换为 U+FFFD —— 不抛错、内容保真度
 * 与原生 `CompressionStream` 路径一致（后者同样经 `TextEncoder`）。
 * 也就是说：旧实现在「支持 CompressionStream」与「不支持」两种环境下
 * 对同一输入会**一个成功一个抛错**，而这条降级路径恰恰只在老环境走。
 */
function toLatin1(data: string): string {
  const bytes = new TextEncoder().encode(data);
  let binary = "";
  const CHUNK = 8192;
  for (let i = 0; i < bytes.length; i += CHUNK) {
    binary += String.fromCharCode.apply(null, bytes.subarray(i, i + CHUNK) as unknown as number[]);
  }
  return binary;
}

export async function compressString(data: string): Promise<string> {
  if (data.length > MAX_COMPRESSED_INPUT_SIZE) {
    throw new Error("[compress] Input data exceeds size limit (50MB)");
  }
  if (!isCompressionSupported()) {
    return `raw:${btoa(toLatin1(data))}`;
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
    /**
     * ⚠️ `raw:` 分支必须与 `gz:` 分支**同样**吞掉解码错误（第九十二轮）。
     * 本函数的契约是「不是（或不再是）可解压数据 → 返回 `null`」，调用方据此
     * 「回落到原文」。旧实现这里裸调 `atob`：损坏的 base64 抛 `DOMException: Invalid character`
     * —— 同一函数的另一个分支对同类输入返回 `null`，两条路径语义分裂；
     * 而 `decodeURIComponent` 还会对**非法百分号序列**（`"%zz"` / `"%E4"` 半截 UTF-8）
     * 抛 `URIError`。统一到 `null` 后，调用方的「不是压缩数据」兜底才真正成立。
     */
    try {
      return decodeURIComponent(escape(atob(data.slice(4))));
    } catch {
      return null;
    }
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
