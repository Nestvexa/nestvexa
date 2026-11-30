import { Injectable } from '@nestjs/common';
import {
  createOfflineReplayGuard,
  offlineActionAllowlist,
} from '@nestvexa/offline/server';
import { z } from 'zod';

/**
 * The only operation the browser may queue while offline. Saving a note is
 * safe to send later because its route runs through `noteReplay`, so a
 * repeated request ID saves the note once. Tickets aren't listed: their
 * submits are never queued.
 */
export const offlineActions = offlineActionAllowlist([
  { id: 'notes.save', path: '/notes', label: 'Save note', idempotent: true },
]);

/** Per process: with several replicas, pass a shared `OfflineReplayStore`. */
export const noteReplay = createOfflineReplayGuard({
  allowlist: offlineActions,
});

export const noteInput = z.object({
  text: z.string().trim().min(1).max(200),
});

export interface Note {
  readonly id: number;
  readonly text: string;
}

/** Demonstration store: per guest session, in process memory, bounded. */
@Injectable()
export class NoteRepository {
  readonly #notes = new Map<string, Note[]>();
  #next = 1;
  list(owner: string): readonly Note[] {
    return this.#notes.get(owner) ?? [];
  }
  add(owner: string, text: string): Note {
    if (!this.#notes.has(owner) && this.#notes.size >= 1000)
      this.#notes.clear();
    const note: Note = { id: this.#next++, text };
    this.#notes.set(owner, [note, ...this.list(owner)].slice(0, 20));
    return note;
  }
  clear(owner: string): void {
    this.#notes.delete(owner);
  }
}
