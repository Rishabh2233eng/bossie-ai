import { describe, it, expect } from "vitest";
import { shouldInitiate, cleanName, parseSignal, isTokenShape, channelName } from "./signal";
import { newToken, hashToken } from "./room";

const A = "aaaaaaaa-1111";
const B = "bbbbbbbb-2222";

describe("shouldInitiate", () => {
  it("is true for exactly one side", () => {
    expect(shouldInitiate(A, B)).toBe(true);
    expect(shouldInitiate(B, A)).toBe(false);
    expect(shouldInitiate(A, A)).toBe(false);
  });
});

describe("cleanName", () => {
  it("removes markup and line breaks and limits length", () => {
    expect(cleanName("  Asha <b>\nRao  ")).toBe("Asha b Rao");
    expect(cleanName("x".repeat(100)).length).toBe(40);
    expect(cleanName(5)).toBe("");
  });
});

describe("parseSignal", () => {
  it("accepts a hello and defaults the name", () => {
    const s = parseSignal({ t: "hello", from: A, name: "", host: true });
    expect(s).toMatchObject({ t: "hello", name: "Guest", host: true, reply: false });
  });
  it("rejects bad senders, unknown types and non-objects", () => {
    expect(parseSignal({ t: "hello", from: "x" })).toBeNull();
    expect(parseSignal({ t: "hack", from: A })).toBeNull();
    expect(parseSignal("nope")).toBeNull();
    expect(parseSignal(null)).toBeNull();
    expect(parseSignal({ t: "bye", from: A, to: "bad id!" })).toBeNull();
  });
  it("needs a target and a sane sdp for offers and answers", () => {
    const sdp = "v=0\r\no=- 1 1 IN IP4 0.0.0.0\r\n";
    expect(parseSignal({ t: "offer", from: A, to: B, sdp })).toMatchObject({ t: "offer", to: B });
    expect(parseSignal({ t: "offer", from: A, sdp })).toBeNull();
    expect(parseSignal({ t: "answer", from: A, to: B, sdp: "x" })).toBeNull();
    expect(parseSignal({ t: "offer", from: A, to: B, sdp: "v".repeat(20001) })).toBeNull();
  });
  it("checks ice candidates", () => {
    expect(parseSignal({ t: "ice", from: A, to: B, cand: { candidate: "candidate:1 1 udp 1 1.2.3.4 5 typ host", sdpMid: "0", sdpMLineIndex: 0 } })).not.toBeNull();
    expect(parseSignal({ t: "ice", from: A, to: B, cand: { candidate: 5 } })).toBeNull();
    expect(parseSignal({ t: "ice", from: A, to: B, cand: { candidate: "c".repeat(601) } })).toBeNull();
  });
  it("trims questions and checks recording flags", () => {
    expect(parseSignal({ t: "question", from: A, text: "  Who is your customer?  " })).toMatchObject({ text: "Who is your customer?" });
    expect(parseSignal({ t: "question", from: A, text: "   " })).toBeNull();
    expect(parseSignal({ t: "rec", from: A, on: true })).toMatchObject({ on: true });
    expect(parseSignal({ t: "rec", from: A, on: "yes" })).toBeNull();
  });
});

describe("room tokens", () => {
  it("are long, unique and stored only as a hash", () => {
    const t = newToken();
    expect(isTokenShape(t)).toBe(true);
    expect(newToken()).not.toBe(t);
    expect(hashToken(t)).toBe(hashToken(t));
    expect(hashToken(t)).not.toBe(t);
    expect(isTokenShape(hashToken(t))).toBe(true);
    expect(channelName(t)).toBe("call-" + t);
  });
  it("rejects malformed tokens", () => {
    for (const bad of ["", "abc", "A".repeat(64), "g".repeat(64), 5, null]) expect(isTokenShape(bad)).toBe(false);
  });
});
