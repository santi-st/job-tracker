import type { NextConfig } from "next";

// Set only by compose: on Docker Desktop for Windows, file changes in the bind mount don't
// reach the container as events, so Fast Refresh needs polling (the same problem as the
// notifier's nodemon). Running `npm run dev` on the host doesn't need it.
const pollIntervalMs = Number(process.env.WATCH_POLL_INTERVAL_MS) || undefined;

const nextConfig: NextConfig = {
  // Next 16 defaults from create-next-app: opt-in caching (`"use cache"`) and partial
  // prefetching. Nothing is cached unless a component asks for it.
  cacheComponents: true,
  partialPrefetching: true,
  ...(pollIntervalMs && { watchOptions: { pollIntervalMs } }),
  // The tracker's home is the list. A config redirect answers before any rendering, so "/"
  // needs no page of its own. Not permanent: browsers would cache a 308 for good.
  redirects: async () => [{ source: "/", destination: "/applications", permanent: false }],
};

export default nextConfig;
