import { useState, useRef, useCallback } from "react";
import { Play, Pause, Trash2, Share2, Mic, CheckSquare, Square } from "lucide-react";
import type { FileMetadata } from "@/hooks/use-file-manager-storage";

interface FileManagerAudioListProps {
  audios: FileMetadata[];
  onDelete: (ids: string[]) => void;
  onShare: (ids: string[]) => void;
}

function formatDuration(seconds?: number): string {
  if (!seconds || seconds <= 0) return "00:00";
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

function formatTimestamp(iso: string): string {
  try {
    const d = new Date(iso);
    return d.toLocaleString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    });
  } catch {
    return iso;
  }
}

export function FileManagerAudioList({ audios, onDelete, onShare }: FileManagerAudioListProps) {
  const [selectMode, setSelectMode] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [playingId, setPlayingId] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const toggleSelect = (id: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const exitSelectMode = () => {
    setSelectMode(false);
    setSelected(new Set());
  };

  const handlePlayPause = useCallback((item: FileMetadata) => {
    if (playingId === item.id) {
      audioRef.current?.pause();
      setPlayingId(null);
      return;
    }

    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }

    if (item.objectUrl) {
      const audio = new Audio(item.objectUrl);
      audio.onended = () => setPlayingId(null);
      audio.play().catch(() => {});
      audioRef.current = audio;
      setPlayingId(item.id);
    }
  }, [playingId]);

  const handleItemClick = (item: FileMetadata) => {
    if (selectMode) {
      toggleSelect(item.id);
    } else {
      handlePlayPause(item);
    }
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
        <h3 className="text-base font-semibold font-[Poppins] text-[#1A2B47]">
          Recordings
        </h3>
        <button
          onClick={() => selectMode ? exitSelectMode() : setSelectMode(true)}
          className="px-3 py-1.5 text-sm font-[Inter] font-medium rounded-xl border border-[#C5A059] text-[#C5A059] transition-colors hover:bg-[#C5A059] hover:text-white"
        >
          {selectMode ? "Cancel" : "Select"}
        </button>
      </div>

      {audios.length === 0 ? (
        <div className="flex flex-col items-center justify-center flex-1 py-16 text-center">
          <Mic size={48} className="text-[#E9ECEF] mb-3" />
          <p className="text-gray-400 font-[Inter] text-sm">No recordings yet</p>
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          {audios.map((item, index) => (
            <div
              key={item.id}
              onClick={() => handleItemClick(item)}
              className="flex items-center gap-3 p-3 rounded-xl border border-[#E9ECEF] bg-white cursor-pointer animate-fadeIn"
            >
              {selectMode && (
                <div className="flex-shrink-0">
                  {selected.has(item.id) ? (
                    <CheckSquare size={22} className="text-[#C5A059]" />
                  ) : (
                    <Square size={22} className="text-gray-300" />
                  )}
                </div>
              )}

              <button
                onClick={(e) => { e.stopPropagation(); handlePlayPause(item); }}
                className="flex-shrink-0 w-10 h-10 rounded-full bg-[#C5A059] flex items-center justify-center text-white"
              >
                {playingId === item.id ? (
                  <Pause size={18} />
                ) : (
                  <Play size={18} className="ml-0.5" />
                )}
              </button>

              <div className="flex-1 min-w-0">
                <p className="text-sm font-bold font-[Inter] text-[#1A2B47] truncate">
                  Recording #{index + 1}
                </p>
                <div className="flex items-center gap-3 mt-0.5">
                  <span className="text-xs text-gray-400 font-[Inter]">
                    {formatDuration(item.duration)}
                  </span>
                  <span className="text-xs text-gray-400 font-[Inter]">
                    {formatTimestamp(item.createdAt)}
                  </span>
                </div>
              </div>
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
    </div>
  );
}
