import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { User } from "../models/user-model.js";

const INVALID_LOGIN = "Invalid email or password";

function normalizeEmail(value) {
  return typeof value === "string" ? value.trim().toLowerCase() : "";
}

// POST /auth/register
export async function register(req, res, next) {
  const { name, email, password } = req.body ?? {};
  const normalizedEmail = normalizeEmail(email);
  if (typeof name !== "string" || !name.trim() || !normalizedEmail ||
      typeof password !== "string" || !password) {
    return res.status(400).json({ error: { message: "name, email and password are required" } });
  }
  if (password.length < 6 || bcrypt.truncates(password)) {
    return res.status(400).json({ error: { message: "Password must be at least 6 characters and at most 72 bytes" } });
  }

  try {
    if (await User.findOne({ email: normalizedEmail })) {
      return res.status(409).json({ error: { message: "Email already registered" } });
    }
    const passwordHash = await bcrypt.hash(password, 10);
    const user = await User.create({ name, email: normalizedEmail, passwordHash });
    res.status(201).json(user);
  } catch (error) {
    // unique indeksi aynı anda gelen iki kayıt isteğini de korur.
    if (error.code === 11000) {
      return res.status(409).json({ error: { message: "Email already registered" } });
    }
    next(error);
  }
}

// POST /auth/login
export async function login(req, res, next) {
  const { email, password } = req.body ?? {};
  const normalizedEmail = normalizeEmail(email);
  if (!normalizedEmail || typeof password !== "string" || !password || bcrypt.truncates(password)) {
    return res.status(401).json({ error: { message: INVALID_LOGIN } });
  }

  try {
    const user = await User.findOne({ email: normalizedEmail }).select("+passwordHash");
    if (!user || !await bcrypt.compare(password, user.passwordHash)) {
      return res.status(401).json({ error: { message: INVALID_LOGIN } });
    }
    const token = jwt.sign({ sub: user._id.toString() }, process.env.JWT_SECRET, {
      algorithm: "HS256",
      expiresIn: process.env.JWT_EXPIRES_IN,
    });
    res.json({ token, user });
  } catch (error) {
    next(error);
  }
}

// GET /auth/me
export async function me(req, res, next) {
  try {
    const user = await User.findById(req.user.id);
    if (!user) return res.status(401).json({ error: { message: "Unauthorized" } });
    res.json(user);
  } catch (error) {
    next(error);
  }
}
