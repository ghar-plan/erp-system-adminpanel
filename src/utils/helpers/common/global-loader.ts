let pendingLoaderRequests = 0;
let hideLoaderTimer: ReturnType<typeof setTimeout> | null = null;

export const beginGlobalLoader = (setLoading: (value: boolean) => void) => {
  pendingLoaderRequests += 1;
  if (hideLoaderTimer) {
    clearTimeout(hideLoaderTimer);
    hideLoaderTimer = null;
  }
  setLoading(true);
};

export const endGlobalLoader = (setLoading: (value: boolean) => void) => {
  pendingLoaderRequests = Math.max(0, pendingLoaderRequests - 1);
  if (pendingLoaderRequests > 0) return;

  if (hideLoaderTimer) clearTimeout(hideLoaderTimer);
  // One overlay across back-to-back calls, instead of a flash per request.
  hideLoaderTimer = setTimeout(() => {
    hideLoaderTimer = null;
    if (pendingLoaderRequests === 0) setLoading(false);
  }, 200);
};

export const resetGlobalLoader = () => {
  pendingLoaderRequests = 0;
  if (hideLoaderTimer) {
    clearTimeout(hideLoaderTimer);
    hideLoaderTimer = null;
  }
};

export const hasPendingGlobalLoader = () => pendingLoaderRequests > 0;
