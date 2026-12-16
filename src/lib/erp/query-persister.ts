import { createAsyncStoragePersister } from "@tanstack/query-async-storage-persister";
import { del, get, set } from "idb-keyval";

// Last loaded screens' data, kept in this device's private IndexedDB (not in the
// shared service-worker cache) so the app can show it offline. Cleared on sign-out.
export const queryPersister =
  typeof window !== "undefined" && "indexedDB" in window
    ? createAsyncStoragePersister({
        key: "erp-query-cache-v1",
        throttleTime: 1000,
        storage: {
          getItem: (k) => get<string>(k).then((v) => v ?? null).catch(() => null),
          setItem: (k, v: string) => set(k, v).catch(() => {}),
          removeItem: (k) => del(k).catch(() => {}),
        },
      })
    : null;
