import jwt from "jsonwebtoken";
import bcrypt from "bcryptjs";
import { NextResponse } from "next/server";

const JWT_SECRET = process.env.JWT_SECRET || "dev-secret";
const COOKIE_NAME = "tm-token";

/* ─────────────────────────────
   🔐 PASSWORD HELPERS
───────────────────────────── */

export async function hashPassword(password) {
  const salt = await bcrypt.genSalt(10);
  return bcrypt.hash(password, salt);
}

export async function verifyPassword(password, hashedPassword) {
  return bcrypt.compare(password, hashedPassword);
}

/* ─────────────────────────────
   🪪 JWT HELPERS
───────────────────────────── */

export function signToken(user) {
  return jwt.sign(
    {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
    },
    JWT_SECRET,
    { expiresIn: "7d" }
  );
}

export function verifyToken(token) {
  try {
    return jwt.verify(token, JWT_SECRET);
  } catch {
    return null;
  }
}

/* ─────────────────────────────
   🍪 COOKIE HANDLING
───────────────────────────── */

export function attachTokenCookie(res, token) {
  res.cookies.set({
    name: COOKIE_NAME,
    value: token,
    httpOnly: true,
    path: "/",
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: 60 * 60 * 24 * 7, // 7 days
  });

  return res;
}

/* ─────────────────────────────
   🔒 REQUIRE AUTH (API USE)
───────────────────────────── */

export async function requireAuth(req) {
  try {
    const header = req.headers.get("authorization");
    const token =
      header?.startsWith("Bearer ")
        ? header.split(" ")[1]
        : req.cookies.get(COOKIE_NAME)?.value;

    if (!token) {
      return {
        error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
      };
    }

    const user = verifyToken(token);

    if (!user) {
      return {
        error: NextResponse.json({ error: "Invalid token" }, { status: 401 }),
      };
    }

    return { user };
  } catch (err) {
    return {
      error: NextResponse.json({ error: "Auth failed" }, { status: 401 }),
    };
  }
}