import mongoose from "mongoose";
import jwt from "jsonwebtoken";
import { User } from "../models/user-model.js";

export async function auth(req, res, next) {
  const authorization = req.headers.authorization;
  if (typeof authorization !== "string" || !/^Bearer \S+$/.test(authorization)) {
    return res.status(401).json({ error: { message: "Unauthorized" } });
  }

  let payload;
  try {
    payload = jwt.verify(authorization.slice(7), process.env.JWT_SECRET, { algorithms: ["HS256"] });
  } catch {
    return res.status(401).json({ error: { message: "Unauthorized" } });
  }
  if (typeof payload !== "object" || !mongoose.isObjectIdOrHexString(payload.sub) ||
      !Number.isFinite(payload.exp)) {
    return res.status(401).json({ error: { message: "Unauthorized" } });
  }

  try {
    if (!await User.exists({ _id: payload.sub })) {
      return res.status(401).json({ error: { message: "Unauthorized" } });
    }
    req.user = { id: payload.sub };
    next();
  } catch (error) {
    next(error);
  }
}
