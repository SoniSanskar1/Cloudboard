import { describe,expect,it } from "vitest";import { ClipboardLoopGuard } from "./loop-guard.js";describe("sync loop prevention",()=>{it("suppresses remotely applied content",()=>{const g=new ClipboardLoopGuard();g.markRemote("item-1","hash-a");expect(g.shouldUpload("hash-a")).toBe(false);expect(g.lastAppliedId).toBe("item-1")});it("uploads genuinely new local content once",()=>{const g=new ClipboardLoopGuard();expect(g.shouldUpload("hash-b")).toBe(true);expect(g.shouldUpload("hash-b")).toBe(false)})});

describe("copying an earlier item again", () => {
  it("uploads every change in A → B → A", () => {
    const guard = new ClipboardLoopGuard();
    expect(["a", "b", "a"].map(value => guard.shouldUpload(value))).toEqual([true, true, true]);
  });

  it("suppresses an incoming copy once and lets it be sent after another item", () => {
    const guard = new ClipboardLoopGuard();
    guard.markRemote("item-a", "a");
    expect(guard.shouldUpload("a")).toBe(false);
    expect(guard.shouldUpload("b")).toBe(true);
    expect(guard.shouldUpload("a")).toBe(true);
  });

  it("detects a new copy after the clipboard is cleared", () => {
    const guard = new ClipboardLoopGuard();
    expect(guard.shouldUpload("a")).toBe(true);
    expect(guard.shouldUpload("")).toBe(false);
    expect(guard.shouldUpload("a")).toBe(true);
  });
});
