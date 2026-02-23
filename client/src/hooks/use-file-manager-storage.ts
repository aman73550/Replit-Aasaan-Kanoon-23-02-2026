import { useState, useEffect, useCallback } from "react";

const DB_NAME = "aasaan_kanoon_files";
const DB_VERSION = 1;
const STORE_NAME = "files";

export interface FileEntry {
  id: string;
  directory: "images" | "videos" | "audios";
  name: string;
  blob: Blob;
  mimeType: string;
  size: number;
  duration?: number;
  latitude?: number;
  longitude?: number;
  createdAt: string;
}

export type FileMetadata = Omit<FileEntry, "blob"> & { objectUrl?: string };

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const store = db.createObjectStore(STORE_NAME, { keyPath: "id" });
        store.createIndex("directory", "directory", { unique: false });
        store.createIndex("createdAt", "createdAt", { unique: false });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export function useFileManagerStorage() {
  const [images, setImages] = useState<FileMetadata[]>([]);
  const [videos, setVideos] = useState<FileMetadata[]>([]);
  const [audios, setAudios] = useState<FileMetadata[]>([]);
  const [loading, setLoading] = useState(true);

  const loadFiles = useCallback(async () => {
    try {
      const db = await openDB();
      const tx = db.transaction(STORE_NAME, "readonly");
      const store = tx.objectStore(STORE_NAME);
      const all: FileEntry[] = await new Promise((resolve, reject) => {
        const req = store.getAll();
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      });

      const imgList: FileMetadata[] = [];
      const vidList: FileMetadata[] = [];
      const audList: FileMetadata[] = [];

      for (const entry of all) {
        const meta: FileMetadata = {
          id: entry.id,
          directory: entry.directory,
          name: entry.name,
          mimeType: entry.mimeType,
          size: entry.size,
          duration: entry.duration,
          latitude: entry.latitude,
          longitude: entry.longitude,
          createdAt: entry.createdAt,
          objectUrl: URL.createObjectURL(entry.blob),
        };
        if (entry.directory === "images") imgList.push(meta);
        else if (entry.directory === "videos") vidList.push(meta);
        else if (entry.directory === "audios") audList.push(meta);
      }

      imgList.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      vidList.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      audList.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

      setImages(imgList);
      setVideos(vidList);
      setAudios(audList);
    } catch (e) {
      console.error("[FileManager] Failed to load files:", e);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadFiles();
  }, [loadFiles]);

  const addFile = useCallback(async (entry: FileEntry) => {
    const db = await openDB();
    const tx = db.transaction(STORE_NAME, "readwrite");
    const store = tx.objectStore(STORE_NAME);
    await new Promise<void>((resolve, reject) => {
      const req = store.put(entry);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
    await loadFiles();
  }, [loadFiles]);

  const deleteFiles = useCallback(async (ids: string[]) => {
    const db = await openDB();
    const tx = db.transaction(STORE_NAME, "readwrite");
    const store = tx.objectStore(STORE_NAME);
    for (const id of ids) {
      store.delete(id);
    }
    await new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    await loadFiles();
  }, [loadFiles]);

  const getFileBlob = useCallback(async (id: string): Promise<Blob | null> => {
    const db = await openDB();
    const tx = db.transaction(STORE_NAME, "readonly");
    const store = tx.objectStore(STORE_NAME);
    const entry: FileEntry | undefined = await new Promise((resolve, reject) => {
      const req = store.get(id);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    return entry?.blob ?? null;
  }, []);

  const shareFiles = useCallback(async (ids: string[]) => {
    try {
      const db = await openDB();
      const tx = db.transaction(STORE_NAME, "readonly");
      const store = tx.objectStore(STORE_NAME);
      const files: File[] = [];

      for (const id of ids) {
        const entry: FileEntry | undefined = await new Promise((resolve, reject) => {
          const req = store.get(id);
          req.onsuccess = () => resolve(req.result);
          req.onerror = () => reject(req.error);
        });
        if (entry) {
          const ext = entry.mimeType.includes("audio") ? "webm"
            : entry.mimeType.includes("video") ? "mp4"
            : "jpg";
          files.push(new File([entry.blob], `${entry.name}.${ext}`, { type: entry.mimeType }));
        }
      }

      if (files.length > 0 && navigator.share && navigator.canShare?.({ files })) {
        await navigator.share({
          title: "Aasaan Kanoon - Files",
          text: `${files.length} file(s) shared from File Manager`,
          files,
        });
        return true;
      } else if (files.length > 0) {
        for (const file of files) {
          const url = URL.createObjectURL(file);
          const a = document.createElement("a");
          a.href = url;
          a.download = file.name;
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
          URL.revokeObjectURL(url);
        }
        return true;
      }
      return false;
    } catch {
      return false;
    }
  }, []);

  return {
    images,
    videos,
    audios,
    loading,
    addFile,
    deleteFiles,
    getFileBlob,
    shareFiles,
    refresh: loadFiles,
  };
}
