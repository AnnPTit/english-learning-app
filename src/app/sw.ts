/// <reference lib="webworker" />
import { defaultCache } from "@serwist/turbopack/worker";
import { NetworkOnly, Serwist } from "serwist";
import type { PrecacheEntry, SerwistGlobalConfig } from "serwist";
import { isFundPath } from "@/lib/app-links";

declare global {
  interface WorkerGlobalScope extends SerwistGlobalConfig {
    __SW_MANIFEST: (PrecacheEntry | string)[] | undefined;
  }
}

declare const self: ServiceWorkerGlobalScope;

const serwist = new Serwist({
  precacheEntries: self.__SW_MANIFEST,
  skipWaiting: true,
  clientsClaim: true,
  navigationPreload: true,
  runtimeCaching: [
    {
      // App thu chi là một app khác, có service worker riêng với phạm vi riêng.
      // Service worker của app học nhận phạm vi "/" nên vẫn bắt được request
      // sang đó, vì vậy phải khai báo rõ là luôn đi thẳng ra mạng: không phục
      // vụ từ cache, không dùng trang dự phòng của app học. Quy tắc này đứng
      // đầu mảng vì Serwist chọn quy tắc khớp đầu tiên.
      matcher: ({ url, sameOrigin }) => sameOrigin && isFundPath(url.pathname),
      handler: new NetworkOnly(),
    },
    ...defaultCache,
  ],
});

serwist.addEventListeners();
