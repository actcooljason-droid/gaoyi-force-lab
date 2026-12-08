import { writeFile } from "node:fs/promises";

const output = process.argv[2];
if (!output) throw new Error("请指定发布目录中的 account/config.mjs。");
const url = (process.env.PHYSICS_SUPABASE_URL || "").trim().replace(/\/+$/, "");
const key = (process.env.PHYSICS_SUPABASE_PUBLISHABLE_KEY || "").trim();
if (Boolean(url) !== Boolean(key)) throw new Error("物理账号的项目地址和公开密钥需要同时设置。");
if (url) {
  const parsed = new URL(url);
  if (parsed.protocol !== "https:" || parsed.origin !== url) throw new Error("请配置 HTTPS 项目源地址。");
  let role;
  try { role = JSON.parse(Buffer.from(key.split(".")[1], "base64url")).role; } catch {}
  if (!/^sb_publishable_[A-Za-z0-9_-]+$/.test(key) && role !== "anon")
    throw new Error("物理网页只接受 Supabase publishable 或旧版 anon 密钥。");
}
await writeFile(output, "export const supabaseUrl = " + JSON.stringify(url) + ";\nexport const supabaseKey = " + JSON.stringify(key) + ";\n");
