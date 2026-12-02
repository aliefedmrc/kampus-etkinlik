import mongoose from "mongoose";

const userSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  passwordHash: { type: String, required: true, select: false },
}, {
  timestamps: true,
  id: false,
  toJSON: {
    transform(doc, user) {
      return { _id: user._id, name: user.name, email: user.email };
    },
  },
});

export const User = mongoose.model("User", userSchema);
