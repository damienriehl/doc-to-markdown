import { vi } from "vitest";

// Queue a failing fake IndexedDB request so earlier puts can execute normally.
export function failBlobWrite(name) {
  const put = IDBObjectStore.prototype.put;
  return vi.spyOn(IDBObjectStore.prototype, "put").mockImplementation(function (record) {
    if (this.name === "files" && record.name === name) {
      return this.transaction._execRequestAsync({
        source: this,
        operation() {
          throw new DOMException("Injected blob write failure", "QuotaExceededError");
        },
      });
    }
    return put.call(this, record);
  });
}
