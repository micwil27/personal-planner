import { createInterface } from "node:readline/promises";
import { Writable } from "node:stream";
import { pool } from "../db.js";
import { hashPassword, validNewPassword } from "../passwords.js";

const terminal = process.stdin;
let muted = false;
const output = new Writable({
  write(chunk, _encoding, done) {
    if (!muted) process.stdout.write(chunk);
    done();
  },
});
const input = createInterface({ input: terminal, output, terminal: true });
try {
  if (!terminal.isTTY) throw new Error("Run this command in an interactive terminal.");
  const email = (await input.question("Existing account email: ")).trim().toLowerCase();
  process.stdout.write("New password (15 to 128 characters, hidden): ");
  muted = true;
  const password = await input.question("");
  process.stdout.write("\nConfirm password (hidden): ");
  const confirmation = await input.question("");
  muted = false;
  process.stdout.write("\n");
  if (!validNewPassword(password) || password !== confirmation) {
    throw new Error("The password did not match or was outside the allowed length.");
  }
  const result = await pool.query(
    "UPDATE users SET password_hash = $2 WHERE lower(email) = $1 AND password_hash IS NULL",
    [email, await hashPassword(password)],
  );
  if (result.rowCount !== 1) throw new Error("No matching account without a password was found.");
  console.log("Account activated. You can sign in with its existing planner data.");
} catch (error) {
  console.error(error instanceof Error ? error.message : "Unable to activate the account.");
  process.exitCode = 1;
} finally {
  input.close();
  await pool.end();
}
