import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";

function derive(password: string, salt: string) {
  return new Promise<Buffer>((resolve, reject) => {
    scrypt(password, salt, 64, { N: 131072, r: 8, p: 1, maxmem: 160 * 1024 * 1024 },
      (error, key) => error ? reject(error) : resolve(key));
  });
}

export function validNewPassword(password: unknown): password is string {
  return typeof password === "string" && password.length >= 15 && password.length <= 128;
}

export async function hashPassword(password: string) {
  const salt = randomBytes(16).toString("hex");
  return salt + ":" + (await derive(password, salt)).toString("hex");
}

export async function verifyPassword(password: string, saved: string | null) {
  const [salt, hash] = (saved ?? ("0".repeat(32) + ":" + "0".repeat(128))).split(":");
  const matches = timingSafeEqual(await derive(password, salt), Buffer.from(hash, "hex"));
  return Boolean(saved) && matches;
}
