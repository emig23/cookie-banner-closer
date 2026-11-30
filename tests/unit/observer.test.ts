import { afterEach, describe, expect, it } from 'vitest';

import { watchForBanner } from '../../src/observer';
import { resetDocument } from '../helpers';

afterEach(resetDocument);

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const fast = { debounceMs: 10, timeoutMs: 500 };

describe('watchForBanner', () => {
  it('checks right away', async () => {
    let calls = 0;
    const stop = watchForBanner(() => {
      calls++;
      return false;
    }, fast);

    await sleep(0);
    expect(calls).toBe(1);
    stop();
  });

  it('checks again when the page changes', async () => {
    let calls = 0;
    const stop = watchForBanner(() => {
      calls++;
      return false;
    }, fast);

    await sleep(0);
    document.body.append(document.createElement('div'));
    await sleep(50);

    expect(calls).toBe(2);
    stop();
  });

  it('groups a burst of changes into one check', async () => {
    let calls = 0;
    const stop = watchForBanner(
      () => {
        calls++;
        return false;
      },
      { debounceMs: 30, timeoutMs: 500 },
    );

    await sleep(0);
    for (let i = 0; i < 10; i++) {
      document.body.append(document.createElement('div'));
      await sleep(5);
    }
    await sleep(80);

    expect(calls).toBe(2);
    stop();
  });

  it('stops after the check returns true', async () => {
    let calls = 0;
    watchForBanner(() => {
      calls++;
      return true;
    }, fast);

    await sleep(0);
    document.body.append(document.createElement('div'));
    await sleep(50);

    expect(calls).toBe(1);
  });

  it('stops after the time limit', async () => {
    let calls = 0;
    watchForBanner(
      () => {
        calls++;
        return false;
      },
      { debounceMs: 10, timeoutMs: 30 },
    );

    await sleep(60);
    document.body.append(document.createElement('div'));
    await sleep(50);

    expect(calls).toBe(1);
  });

  it('waits for an async check before starting another', async () => {
    let running = 0;
    let maxRunning = 0;
    const stop = watchForBanner(async () => {
      running++;
      maxRunning = Math.max(maxRunning, running);
      await sleep(40);
      running--;
      return false;
    }, fast);

    await sleep(0);
    document.body.append(document.createElement('div'));
    await sleep(15);
    document.body.append(document.createElement('div'));
    await sleep(150);

    expect(maxRunning).toBe(1);
    stop();
  });
});
