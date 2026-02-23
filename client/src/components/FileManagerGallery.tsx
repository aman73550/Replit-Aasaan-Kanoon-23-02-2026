import { useState } from "react";
import { Trash2, Share2, X, Image, Video, Check, CheckSquare, Square } from "lucide-react";
import type { FileMetadata } from "@/hooks/use-file-manager-storage";

interface FileManagerGalleryProps {
  images: FileMetadata[];
  videos: FileMetadata[];
  onDelete: (ids: string[]) => void;
  onShare: (ids: string[]) => void;
}

export function FileManagerGallery({ images, videos, onDelete, onShare }: FileManagerGalleryProps) {
  const [activeTab, setActiveTab] = useState<"images" | "videos">("images");
  const [selectMode, setSelectMode] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [lightboxItem, setLightboxItem] = useState<FileMetadata | null>(null);

  const items = activeTab === "images" ? images : videos;

  const toggleSelect = (id: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleThumbnailClick = (item: FileMetadata) => {
    if (selectMode) {
      toggleSelect(item.id);
    } else {
      setLightboxItem(item);
    }
  };

  const exitSelectMode = () => {
    setSelectMode(false);
    setSelected(new Set());
  };

  const handleDelete = () => {
    onDelete(Array.from(selected));
    exitSelectMode();
  };

  const handleShare = () => {
    onShare(Array.from(selected));
    exitSelectMode();
  };

  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center justify-between mb-4">
        <div className="flex gap-1 rounded-xl border border-[#E9ECEF] overflow-hidden">
          <button
            onClick={() => { setActiveTab("images"); exitSelectMode(); }}
            className={`flex items-center gap-1.5 px-4 py-2 text-sm font-[Inter] transition-colors ${
              activeTab === "images"
                ? "bg-[#1A2B47] text-white"
                : "bg-white text-[#1A2B47]"
            }`}
          >
            <Image size={16} />
            Images
          </button>
          <button
            onClick={() => { setActiveTab("videos"); exitSelectMode(); }}
            className={`flex items-center gap-1.5 px-4 py-2 text-sm font-[Inter] transition-colors ${
              activeTab === "videos"
                ? "bg-[#1A2B47] text-white"
                : "bg-white text-[#1A2B47]"
            }`}
          >
            <Video size={16} />
            Videos
          </button>
        </div>

        <button
          onClick={() => selectMode ? exitSelectMode() : setSelectMode(true)}
          className="px-3 py-1.5 text-sm font-[Inter] font-medium rounded-xl border border-[#C5A059] text-[#C5A059] transition-colors hover:bg-[#C5A059] hover:text-white"
        >
          {selectMode ? "Cancel" : "Select"}
        </button>
      </div>

      {items.length === 0 ? (
        <div className="flex flex-col items-center justify-center flex-1 py-16 text-center">
          {activeTab === "images" ? (
            <Image size={48} className="text-[#E9ECEF] mb-3" />
          ) : (
            <Video size={48} className="text-[#E9ECEF] mb-3" />
          )}
          <p className="text-gray-400 font-[Inter] text-sm">
            No {activeTab === "images" ? "images" : "videos"} yet
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-3 gap-2">
          {items.map((item) => (
            <div
              key={item.id}
              className="relative aspect-square rounded-xl overflow-hidden border border-[#E9ECEF] cursor-pointer animate-fadeIn"
              onClick={() => handleThumbnailClick(item)}
            >
              {activeTab === "images" ? (
                <img
                  src={item.objectUrl}
                  alt={item.name}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full bg-[#1A2B47] flex items-center justify-center">
                  {item.objectUrl ? (
                    <video
                      src={item.objectUrl}
                      className="w-full h-full object-cover"
                      muted
                      preload="metadata"
                    />
                  ) : (
                    <Video size={28} className="text-white/40" />
                  )}
                </div>
              )}

              {selectMode && (
                <div className="absolute top-2 right-2">
                  {selected.has(item.id) ? (
                    <CheckSquare size={22} className="text-[#C5A059]" fill="#C5A059" stroke="white" />
                  ) : (
                    <Square size={22} className="text-white" />
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {selectMode && selected.size > 0 && (
        <div
          className="fixed bottom-0 left-0 right-0 z-[60] bg-white border-t border-[#E9ECEF] px-4 py-3 flex items-center justify-between animate-slideUp"
        >
          <span className="text-sm font-[Inter] text-[#1A2B47]">
            {selected.size} selected
          </span>
          <div className="flex gap-3">
            <button
              onClick={handleDelete}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-red-500 text-white text-sm font-[Inter] font-medium"
            >
              <Trash2 size={16} />
              Delete
            </button>
            <button
              onClick={handleShare}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#C5A059] text-white text-sm font-[Inter] font-medium"
            >
              <Share2 size={16} />
              Share
            </button>
          </div>
        </div>
      )}

      {lightboxItem && (
        <div
          className="fixed inset-0 z-[70] bg-black/90 flex items-center justify-center animate-fadeIn"
          onClick={() => setLightboxItem(null)}
        >
          <button
            onClick={(e) => { e.stopPropagation(); setLightboxItem(null); }}
            className="absolute top-4 right-4 text-white p-2"
          >
            <X size={28} />
          </button>

          <div
            className="max-w-full max-h-full p-4"
            onClick={(e) => e.stopPropagation()}
          >
            {lightboxItem.directory === "images" ? (
              <img
                src={lightboxItem.objectUrl}
                alt={lightboxItem.name}
                className="max-w-full max-h-[85vh] object-contain rounded-xl"
              />
            ) : (
              <video
                src={lightboxItem.objectUrl}
                controls
                autoPlay
                className="max-w-full max-h-[85vh] rounded-xl"
              />
            )}
          </div>
        </div>
      )}
    </div>
  );
}
