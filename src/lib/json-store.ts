import fs from "fs/promises";
import path from "path";

const dataDir = path.join(process.cwd(), "data");

async function ensureDataDir() {
  await fs.mkdir(dataDir, { recursive: true });
}

export async function readJson(filename: string, defaultValue: any = []) {
  const filePath = path.join(dataDir, filename);
  try {
    const s = await fs.readFile(filePath, "utf8");
    return JSON.parse(s);
  } catch (e) {
    return defaultValue;
  }
}

export async function writeJson(filename: string, data: any) {
  await ensureDataDir();
  const filePath = path.join(dataDir, filename);
  await fs.writeFile(filePath, JSON.stringify(data, null, 2), "utf8");
}

export function makeId(prefix = "id") {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}
