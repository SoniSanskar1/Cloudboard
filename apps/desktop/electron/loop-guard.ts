export class ClipboardLoopGuard {
  private lastLocalHash = "";
  private remoteId = "";

  markRemote(id: string, hash: string) {
    this.remoteId = id;
    this.lastLocalHash = hash;
  }

  shouldUpload(hash: string) {
    if (hash === this.lastLocalHash) return false;
    this.lastLocalHash = hash;
    return Boolean(hash);
  }

  get lastAppliedId() { return this.remoteId; }
}
