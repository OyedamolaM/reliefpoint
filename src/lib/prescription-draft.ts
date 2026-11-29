const DATABASE = "reliefpoint-checkout";
const STORE = "prescriptions";
const MAX_AGE = 7 * 24 * 60 * 60 * 1000;

type SavedPrescription = {
  owner: string;
  name: string;
  type: string;
  lastModified: number;
  blob: Blob;
  savedAt: number;
};

function openDatabase(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === "undefined") return Promise.resolve(null);
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE, 1);
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(STORE))
        request.result.createObjectStore(STORE, { keyPath: "owner" });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("Could not open local storage."));
  });
}

async function write(owner: string, value?: SavedPrescription) {
  const database = await openDatabase();
  if (!database) return;
  await new Promise<void>((resolve, reject) => {
    const transaction = database.transaction(STORE, "readwrite");
    const store = transaction.objectStore(STORE);
    if (value) store.put(value);
    else store.delete(owner);
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error ?? new Error("Could not save locally."));
    transaction.onabort = () => reject(transaction.error ?? new Error("Could not save locally."));
  }).finally(() => database.close());
}

export async function savePrescriptionDraft(owner: string, file: File) {
  await write(owner, {
    owner,
    name: file.name,
    type: file.type,
    lastModified: file.lastModified,
    blob: file,
    savedAt: Date.now(),
  });
}

export async function loadPrescriptionDraft(owner: string): Promise<File | null> {
  const database = await openDatabase();
  if (!database) return null;
  try {
    const saved = await new Promise<SavedPrescription | undefined>((resolve, reject) => {
      const request = database.transaction(STORE, "readonly").objectStore(STORE).get(owner);
      request.onsuccess = () => resolve(request.result as SavedPrescription | undefined);
      request.onerror = () => reject(request.error ?? new Error("Could not read local file."));
    });
    if (!saved) return null;
    if (Date.now() - saved.savedAt > MAX_AGE) {
      await write(owner);
      return null;
    }
    return new File([saved.blob], saved.name, {
      type: saved.type,
      lastModified: saved.lastModified,
    });
  } finally {
    database.close();
  }
}

export async function clearPrescriptionDraft(owner: string) {
  await write(owner).catch(() => undefined);
}
