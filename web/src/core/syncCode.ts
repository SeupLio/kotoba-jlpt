/**
 * 零服务器跨设备同步口令（Gzip + Base64URL）：
 * 让用户把备份压缩为一段便携文本，通过微信/隔空投送在电脑与手机间一键迁移进度，
 * 无需注册账号、不经过任何第三方服务器。
 */

import type { ExportBundle } from '../db/store';

const PREFIX_GZ = 'KOTOBA1G:';
const PREFIX_RAW = 'KOTOBA1R:';

function toBase64Url(bytes: Uint8Array): string {
  let bin = '';
  const CHUNK = 0x8000;
  for (let i = 0; i < bytes.length; i += CHUNK) {
    bin += String.fromCharCode(...bytes.subarray(i, i + CHUNK));
  }
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(str: string): Uint8Array {
  const norm = str.replace(/-/g, '+').replace(/_/g, '/');
  const pad = norm.length % 4 === 0 ? '' : '='.repeat(4 - (norm.length % 4));
  const bin = atob(norm + pad);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

async function gzipBytes(input: Uint8Array): Promise<Uint8Array> {
  const cs = new CompressionStream('gzip');
  const writer = cs.writable.getWriter();
  await writer.write(input as unknown as BufferSource);
  await writer.close();
  const buf = await new Response(cs.readable).arrayBuffer();
  return new Uint8Array(buf);
}

async function gunzipBytes(input: Uint8Array): Promise<Uint8Array> {
  const ds = new DecompressionStream('gzip');
  const writer = ds.writable.getWriter();
  await writer.write(input as unknown as BufferSource);
  await writer.close();
  const buf = await new Response(ds.readable).arrayBuffer();
  return new Uint8Array(buf);
}

export async function encodeSyncCode(bundle: ExportBundle): Promise<string> {
  const jsonBytes = new TextEncoder().encode(JSON.stringify(bundle));
  if (typeof CompressionStream !== 'undefined') {
    const gz = await gzipBytes(jsonBytes);
    return PREFIX_GZ + toBase64Url(gz);
  }
  return PREFIX_RAW + toBase64Url(jsonBytes);
}

export async function decodeSyncCode(raw: string): Promise<ExportBundle> {
  const trimmed = raw.trim().replace(/\s+/g, '');
  if (trimmed.startsWith(PREFIX_GZ)) {
    if (typeof DecompressionStream === 'undefined') {
      throw new Error('当前浏览器不支持 Gzip 解压，请改用 JSON 文件导入');
    }
    const bytes = await gunzipBytes(fromBase64Url(trimmed.slice(PREFIX_GZ.length)));
    return JSON.parse(new TextDecoder().decode(bytes)) as ExportBundle;
  }
  if (trimmed.startsWith(PREFIX_RAW)) {
    const bytes = fromBase64Url(trimmed.slice(PREFIX_RAW.length));
    return JSON.parse(new TextDecoder().decode(bytes)) as ExportBundle;
  }
  throw new Error('同步口令格式无效（应以 KOTOBA1G: 或 KOTOBA1R: 开头）');
}
