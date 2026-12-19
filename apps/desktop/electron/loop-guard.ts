export class ClipboardLoopGuard {
  private lastLocalHash = "";
  private lastSequence: number | undefined;
  private remoteId = "";

  markRemote(id: string, hash: string, sequence?: number) {
    this.remoteId = id;
    this.lastLocalHash = hash;
    this.lastSequence = sequence;
  }

  shouldUpload(hash: string, sequence?: number) {
    const newCopy = sequence !== undefined && this.lastSequence !== undefined && sequence !== this.lastSequence;
    const newContent = hash !== this.lastLocalHash;
    this.lastLocalHash = hash;
    this.lastSequence = sequence;
    return Boolean(hash) && (newCopy || newContent);
  }

  get lastAppliedId() { return this.remoteId; }
}
