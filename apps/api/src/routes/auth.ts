import { createHash, randomBytes } from "node:crypto";
import { Router, type Request, type RequestHandler, type Response } from "express";
import type { DatabaseError } from "pg";
import { pool } from "../db.js";
import { hashPassword, validNewPassword, verifyPassword } from "../passwords.js";

const cookieName = "planner_session";
const registrationEnabled = () => process.env.PLANNER_ALLOW_REGISTRATION !== "false";
const lifetime = 8 * 60 * 60 * 1000;
const cookieOptions = { httpOnly: true, sameSite: "strict" as const, secure: process.env.NODE_ENV === "production", path: "/api" };
const sessions = new Map<string, { userId: number; expiresAt: number }>();
const attempts = new Map<string, { count: number; expiresAt: number }>();
const digest = (token: string) => createHash("sha256").update(token).digest("hex");
const userFields = 'id, email, display_name AS "displayName"';
interface Account { id: number; email: string; displayName: string }

function sessionKey(req: Request) {
  const match = req.headers.cookie?.match(/(?:^|;\s*)planner_session=([0-9a-f]{64})(?:;|$)/);
  return match ? digest(match[1]) : undefined;
}

function signedInUser(req: Request) {
  const key = sessionKey(req);
  if (!key) return undefined;
  const session = sessions.get(key);
  if (session && session.expiresAt > Date.now()) return session.userId;
  sessions.delete(key);
  return undefined;
}

function startSession(req: Request, res: Response, user: Account, status = 200) {
  const previous = sessionKey(req);
  if (previous) sessions.delete(previous);
  const now = Date.now();
  for (const [key, session] of sessions) {
    if (session.expiresAt <= now) sessions.delete(key);
  }
  const token = randomBytes(32).toString("hex");
  sessions.set(digest(token), { userId: user.id, expiresAt: now + lifetime });
  res.cookie(cookieName, token, { ...cookieOptions, maxAge: lifetime });
  res.status(status).json(user);
}

let passwordChecks = 0;
const limitAuth: RequestHandler = async (req, res, next) => {
  const now = Date.now();
  for (const [key, entry] of attempts) {
    if (entry.expiresAt <= now) attempts.delete(key);
  }
  const key = req.ip ?? "local";
  const attempt = attempts.get(key) ?? { count: 0, expiresAt: now + 60_000 };
  if (attempt.count >= 12 || passwordChecks >= 2) {
    res.status(429).json({ message: "Too many attempts. Please try again shortly." });
    return;
  }
  attempts.set(key, { ...attempt, count: attempt.count + 1 });
  passwordChecks++;
  const release = () => { passwordChecks--; };
  res.once("finish", release);
  res.once("close", () => {
    if (!res.writableFinished) {
      res.off("finish", release);
      release();
    }
  });
  next();
};

export const requireSignIn: RequestHandler = (req, res, next) => {
  res.set("Cache-Control", "no-store");
  const userId = signedInUser(req);
  if (userId === undefined) {
    res.status(401).json({ message: "Sign in to continue." });
    return;
  }
  res.locals.userId = userId;
  next();
};

export const requireSameSiteWrite: RequestHandler = (req, res, next) => {
  if (["POST", "PATCH", "PUT", "DELETE"].includes(req.method)) {
    const site = req.get("Sec-Fetch-Site");
    const origin = req.get("Origin");
    const allowedOrigin = process.env.PLANNER_ORIGIN ?? process.env.RENDER_EXTERNAL_URL;
    const originAllowed = !origin || (allowedOrigin
      ? origin === allowedOrigin
      : process.env.NODE_ENV !== "production" && /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin));
    if ((site && site !== "same-origin") || !originAllowed) {
      res.status(403).json({ message: "Request origin is not allowed." });
      return;
    }
    if (req.method !== "DELETE" && !req.is("application/json")) {
      res.status(415).json({ message: "Use a JSON request body." });
      return;
    }
  }
  next();
};

export const authRouter = Router();
authRouter.use((_req, res, next) => {
  res.set("Cache-Control", "no-store");
  next();
});

function emailAddress(value: unknown) {
  const email = typeof value === "string" ? value.trim().toLowerCase() : "";
  return email.length <= 255 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : null;
}

authRouter.post("/register", (_req, res, next) => {
  if (!registrationEnabled()) {
    res.status(403).json({ message: "Account creation is closed." });
    return;
  }
  next();
}, limitAuth, async (req, res) => {
  const { password, displayName } = req.body ?? {};
  const email = emailAddress(req.body?.email);
  const name = typeof displayName === "string" ? displayName.trim() : "";
  if (!email || !name || name.length > 100 || !validNewPassword(password)) {
    res.status(400).json({ message: "Enter a name, a valid email, and a password of 15 to 128 characters." });
    return;
  }
  try {
    const hash = await hashPassword(password);
    const { rows: [user] } = await pool.query<Account>(
      `INSERT INTO users (email, display_name, password_hash) VALUES ($1, $2, $3) RETURNING ${userFields}`,
      [email, name, hash],
    );
    startSession(req, res, user, 201);
  } catch (error) {
    if ((error as DatabaseError).code === "23505") {
      res.status(409).json({ message: "An account already uses that email." });
      return;
    }
    throw error;
  }
});

authRouter.post("/login", limitAuth, async (req, res) => {
  const email = emailAddress(req.body?.email);
  const password = req.body?.password;
  if (!email || typeof password !== "string" || password.length > 128) {
    res.status(401).json({ message: "Email or password is incorrect." });
    return;
  }
  const { rows: [account] } = await pool.query<Account & { passwordHash: string | null }>(
    `SELECT ${userFields}, password_hash AS "passwordHash" FROM users WHERE lower(email) = $1`,
    [email],
  );
  if (!(await verifyPassword(password, account?.passwordHash ?? null)) || !account) {
    res.status(401).json({ message: "Email or password is incorrect." });
    return;
  }
  const { id, displayName, email: accountEmail } = account;
  startSession(req, res, { id, displayName, email: accountEmail });
});

authRouter.get("/session", async (req, res) => {
  const userId = signedInUser(req);
  if (userId === undefined) {
    res.status(401).json({ message: "Sign in to continue.", registrationEnabled: registrationEnabled() });
    return;
  }
  const { rows: [user] } = await pool.query<Account>(
    `SELECT ${userFields} FROM users WHERE id = $1`, [userId],
  );
  if (!user) {
    res.status(401).json({ message: "Sign in to continue.", registrationEnabled: registrationEnabled() });
    return;
  }
  res.json(user);
});

authRouter.post("/logout", (req, res) => {
  const key = sessionKey(req);
  if (key) sessions.delete(key);
  res.clearCookie(cookieName, cookieOptions);
  res.status(204).send();
});
