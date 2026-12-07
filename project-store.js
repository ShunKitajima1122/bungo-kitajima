import { createHash, randomUUID } from "node:crypto";
import { readFile, rename, unlink, writeFile } from "node:fs/promises";
import { join } from "node:path";

export function createProjectStore(directory) {
  const pendingWrites = new Map();
  const accountKey = username => createHash("sha256").update(username).digest("hex");
  const etag = (key, revision) => '"' + key + "-" + revision + '"';

  async function read(key) {
    try {
      const { revision, work } = JSON.parse(await readFile(join(directory, key + ".json"), "utf8"));
      return { etag: etag(key, revision), work };
    } catch (error) {
      if (error.code !== "ENOENT") throw error;
      return { etag: etag(key, "empty"), work: null };
    }
  }

  return {
    read: username => read(accountKey(username)),
    async write(username, expected, work) {
      const key = accountKey(username);
      const pending = (pendingWrites.get(key) || Promise.resolve()).catch(() => {}).then(async () => {
        const current = await read(key);
        if (current.etag !== expected) return null;
        const revision = randomUUID();
        const temporary = join(directory, revision + ".tmp");
        try {
          await writeFile(temporary, JSON.stringify({ revision, work }), { flag: "wx", mode: 0o600, flush: true });
          await rename(temporary, join(directory, key + ".json"));
        } finally {
          await unlink(temporary).catch(error => {
            if (error.code !== "ENOENT") throw error;
          });
        }
        return etag(key, revision);
      });
      pendingWrites.set(key, pending);
      try {
        return await pending;
      } finally {
        if (pendingWrites.get(key) === pending) pendingWrites.delete(key);
      }
    },
  };
}
