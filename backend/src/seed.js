import "dotenv/config";
import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import { randomBytes } from "node:crypto";
import { connectDatabase } from "./config/database.js";
import { Event } from "./models/event-model.js";
import { User } from "./models/user-model.js";
import { seedEvents } from "./data/seed-events.js";

try {
  await connectDatabase();
  const seedUser = new User({
    name: "Örnek Kullanıcı",
    email: "seed@kampus.example",
    passwordHash: await bcrypt.hash(randomBytes(32).toString("hex"), 10),
  });
  const events = seedEvents.map((event) => ({ ...event, owner: seedUser._id }));
  await seedUser.validate();
  await Promise.all(events.map((event) => new Event(event).validate()));
  await Promise.all([Event.deleteMany({}), User.deleteMany({})]);
  await seedUser.save();
  const inserted = await Event.insertMany(events);
  console.log(`${inserted.length} etkinlik eklendi`);
} catch (error) {
  console.error(`Seed tamamlanamadı (${error.name}).`);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
