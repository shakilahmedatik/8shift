import mongoose, { Schema, Model } from "mongoose";

export interface IBlockedEmail {
  email: string;
  reason?: string;
  blockedBy?: string;
  createdAt?: Date;
}

const BlockedEmailSchema = new Schema<IBlockedEmail>(
  {
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    reason: { type: String, maxlength: 240 },
    blockedBy: { type: String },
  },
  { timestamps: true, versionKey: false }
);

export const BlockedEmail: Model<IBlockedEmail> =
  mongoose.models.BlockedEmail ||
  mongoose.model<IBlockedEmail>("BlockedEmail", BlockedEmailSchema);
