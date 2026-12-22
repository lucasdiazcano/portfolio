import { createHash } from 'node:crypto';
import { existsSync, readFileSync, openSync, writeSync, closeSync, fsyncSync, renameSync, rmSync, mkdtempSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const digest = /^[a-f0-9]{64}$/;

export function assembleBundle(manifestPath, destination) {
  const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
  if (manifest.schema !== 1 || !Number.isSafeInteger(manifest.bytes) || manifest.bytes < 1 ||
    !digest.test(manifest.sha256) || !Array.isArray(manifest.parts) || !manifest.parts.length || manifest.parts.length > 999) {
    throw new Error('Invalid media bundle');
  }
  if (existsSync(destination)) {
    const existing = readFileSync(destination);
    if (existing.length === manifest.bytes && sha(existing) === manifest.sha256) return { bytes: existing.length, reused: true };
  }
  const directory = mkdtempSync(join(dirname(destination), '.media-assemble-'));
  const temporary = join(directory, 'asset.mp4');
  let fd;
  try {
    fd = openSync(temporary, 'wx');
    const hash = createHash('sha256');
    let total = 0;
    for (const [index, part] of manifest.parts.entries()) {
      const name = 'part-' + String(index).padStart(3, '0') + '.bin';
      if (part.name !== name || !Number.isSafeInteger(part.bytes) || part.bytes < 1 ||
        part.bytes > 2 * 1024 * 1024 || !digest.test(part.sha256)) throw new Error('Invalid media part');
      const data = readFileSync(join(dirname(manifestPath), name));
      if (data.length !== part.bytes || sha(data) !== part.sha256) throw new Error('Media part checksum mismatch: ' + name);
      hash.update(data);
      let offset = 0;
      while (offset < data.length) offset += writeSync(fd, data, offset, data.length - offset);
      total += data.length;
    }
    if (total !== manifest.bytes || hash.digest('hex') !== manifest.sha256) throw new Error('Media bundle checksum mismatch');
    fsyncSync(fd); closeSync(fd); fd = undefined;
    renameSync(temporary, destination);
    return { bytes: total, reused: false };
  } finally {
    if (fd !== undefined) closeSync(fd);
    rmSync(directory, { recursive: true, force: true });
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const root = new URL('../', import.meta.url);
  console.log('Verified perception film:', assembleBundle(fileURLToPath(new URL('media/perception/manifest.json', root)),
    fileURLToPath(new URL('public/demos/documentary-engine-en.mp4', root))));
}
