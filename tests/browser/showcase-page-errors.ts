import type { Page } from '@playwright/test';

/**
 * WebKit reports the realtime EventSource that a navigation (a form post, a
 * `page.goto`, a reload) tears down as a page error "... due to access control
 * checks". The stream is always open on the showcase's signed-in pages, so
 * whether the report reaches the old document before it unloads is a race
 * inside the engine, not something a test can wait out. Only that exact
 * message is ignored, and only in WebKit; every other page error is kept.
 */
const webkitAbortedStream =
  /\/_nestvexa\/realtime\/sse\?t=[\w.-]+ due to access control checks\.$/;

/** Collects the page's uncaught errors for an `expect(errors).toEqual([])`. */
export function collectPageErrors(page: Page): string[] {
  const webkit = page.context().browser()?.browserType().name() === 'webkit';
  const errors: string[] = [];
  page.on('pageerror', (error) => {
    if (webkit && webkitAbortedStream.test(error.message)) return;
    errors.push(error.message);
  });
  return errors;
}
