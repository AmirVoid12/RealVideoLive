/**
 * Runs fn at most once per `limit` ms.
 * Calls inside the window are not lost: the latest one runs when the window ends.
 * @param {(...args: any[]) => void} fn
 * @param {number} limit
 */
export function throttle(fn, limit) {
  let lastCall = 0;
  let timer = null;
  let pendingArgs = null;

  return function (...args) {
    const wait = limit - (Date.now() - lastCall);

    if (wait <= 0) {
      lastCall = Date.now();
      return fn.apply(this, args);
    }

    pendingArgs = args;
    if (timer) return;

    timer = setTimeout(() => {
      timer = null;
      lastCall = Date.now();
      const latest = pendingArgs;
      pendingArgs = null;
      fn.apply(this, latest);
    }, wait);
  };
}
