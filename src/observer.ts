export interface WatchOptions {
  timeoutMs?: number;
  debounceMs?: number;
  target?: Node;
}

// runs check now and after page changes until it returns true or time runs out
export function watchForBanner(
  check: () => boolean | Promise<boolean>,
  { timeoutMs = 15000, debounceMs = 250, target = document }: WatchOptions = {},
): () => void {
  let stopped = false;
  let running = false;
  let pending = false;
  let debounceTimer: ReturnType<typeof setTimeout> | undefined;

  const observer = new MutationObserver(() => schedule());
  const timeoutTimer = setTimeout(stop, timeoutMs);

  function stop(): void {
    stopped = true;
    observer.disconnect();
    clearTimeout(debounceTimer);
    clearTimeout(timeoutTimer);
  }

  // many changes in a row only trigger one check
  function schedule(): void {
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(run, debounceMs);
  }

  async function run(): Promise<void> {
    if (stopped) {
      return;
    }
    // never run two checks at once
    if (running) {
      pending = true;
      return;
    }
    running = true;
    try {
      if (await check()) {
        stop();
      }
    } finally {
      running = false;
    }
    if (pending && !stopped) {
      pending = false;
      schedule();
    }
  }

  observer.observe(target, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ['style', 'class', 'hidden'],
  });
  void run();

  return stop;
}
