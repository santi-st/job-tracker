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
};

export default nextConfig;
