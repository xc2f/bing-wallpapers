import { defineCloudflareConfig } from "@opennextjs/cloudflare";
import staticAssetsIncrementalCache from "@opennextjs/cloudflare/overrides/incremental-cache/static-assets-incremental-cache";

export default defineCloudflareConfig({
  incrementalCache: {
    name: staticAssetsIncrementalCache.name,
    get: staticAssetsIncrementalCache.get.bind(staticAssetsIncrementalCache),
    // Prebuilt static assets serve recent pages; on-demand historical renders skip read-only write errors.
    async set() {},
    async delete() {},
  },
  // Serve prerendered detail pages before loading NextServer or the archive DB.
  enableCacheInterception: true,
});
