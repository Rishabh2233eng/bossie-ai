import crypto from "node:crypto";

export const ROOM_HOURS = 4;
export const newToken = () => crypto.randomBytes(32).toString("hex");
export const hashToken = (t: string) => crypto.createHash("sha256").update(t).digest("hex");
