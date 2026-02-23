import { useState, useEffect } from "react";
import { Camera, Mic, HardDrive, Shield, ChevronRight, AlertCircle } from "lucide-react";

interface PermissionStatus {
  storage: "granted" | "denied" | "pending";
  camera: "granted" | "denied" | "pending";
  microphone: "granted" | "denied" | "pending";
}

export function PermissionGate({ children }: { children: React.ReactNode }) {
  const [permissions, setPermissions] = useState<PermissionStatus>({
    storage: "pending",
    camera: "pending",
    microphone: "pending",
  });
  const [checking, setChecking] = useState(true);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    const alreadyChecked = sessionStorage.getItem("ak_permissions_checked");
    if (alreadyChecked === "true") {
      setChecking(false);
      setDismissed(true);
      return;
    }
    checkPermissions();
  }, []);

  const checkPermissions = async () => {
    setChecking(true);
    const status: PermissionStatus = {
      storage: "pending",
      camera: "pending",
      microphone: "pending",
    };

    try {
      localStorage.setItem("ak_storage_test", "1");
      localStorage.removeItem("ak_storage_test");
      const testDB = indexedDB.open("ak_test_db");
      testDB.onsuccess = () => {
        testDB.result.close();
        indexedDB.deleteDatabase("ak_test_db");
      };
      status.storage = "granted";
    } catch {
      status.storage = "denied";
    }

    try {
      const camPerm = await navigator.permissions.query({ name: "camera" as PermissionName });
      status.camera = camPerm.state === "granted" ? "granted" : camPerm.state === "denied" ? "denied" : "pending";
    } catch {
      status.camera = "pending";
    }

    try {
      const micPerm = await navigator.permissions.query({ name: "microphone" as PermissionName });
      status.microphone = micPerm.state === "granted" ? "granted" : micPerm.state === "denied" ? "denied" : "pending";
    } catch {
      status.microphone = "pending";
    }

    setPermissions(status);
    setChecking(false);

    if (status.storage === "granted" && status.camera === "granted" && status.microphone === "granted") {
      sessionStorage.setItem("ak_permissions_checked", "true");
      setDismissed(true);
    }
  };

  const requestAllPermissions = async () => {
    const newStatus = { ...permissions };

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
      stream.getTracks().forEach((t) => t.stop());
      newStatus.camera = "granted";
      newStatus.microphone = "granted";
    } catch {
      try {
        const camStream = await navigator.mediaDevices.getUserMedia({ video: true });
        camStream.getTracks().forEach((t) => t.stop());
        newStatus.camera = "granted";
      } catch {
        newStatus.camera = "denied";
      }
      try {
        const micStream = await navigator.mediaDevices.getUserMedia({ audio: true });
        micStream.getTracks().forEach((t) => t.stop());
        newStatus.microphone = "granted";
      } catch {
        newStatus.microphone = "denied";
      }
    }

    try {
      localStorage.setItem("ak_storage_test", "1");
      localStorage.removeItem("ak_storage_test");
      newStatus.storage = "granted";
    } catch {
      newStatus.storage = "denied";
    }

    setPermissions(newStatus);
    sessionStorage.setItem("ak_permissions_checked", "true");

    if (newStatus.storage === "granted" && newStatus.camera === "granted" && newStatus.microphone === "granted") {
      setDismissed(true);
    }
  };

  const handleContinue = () => {
    sessionStorage.setItem("ak_permissions_checked", "true");
    setDismissed(true);
  };

  if (dismissed || checking) return <>{children}</>;

  const allGranted = permissions.storage === "granted" && permissions.camera === "granted" && permissions.microphone === "granted";
  if (allGranted) {
    sessionStorage.setItem("ak_permissions_checked", "true");
    return <>{children}</>;
  }

  const permItems = [
    { key: "storage", label: "Local Storage", desc: "Save files on your device", icon: HardDrive, status: permissions.storage },
    { key: "camera", label: "Camera", desc: "Capture photos and videos", icon: Camera, status: permissions.camera },
    { key: "microphone", label: "Microphone", desc: "Record audio", icon: Mic, status: permissions.microphone },
  ] as const;

  return (
    <>
      {children}
      <div
        className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center animate-fadeIn"
        style={{ background: "rgba(0,0,0,0.6)" }}
      >
        <div
          className="w-full max-w-md mx-4 mb-0 sm:mb-0 rounded-t-2xl sm:rounded-2xl overflow-hidden bg-white dark:bg-[#121212] border border-gray-200 dark:border-[#2A3F5F] animate-slideUp"
        >
          <div className="px-6 pt-6 pb-4 bg-[#1A2B47]">
            <div className="flex items-center gap-3 mb-2">
              <div className="w-10 h-10 rounded-xl flex items-center justify-center bg-[#C5A059]/20">
                <Shield size={22} className="text-[#C5A059]" />
              </div>
              <div>
                <h2 className="text-lg font-bold text-white" style={{ fontFamily: "Poppins, sans-serif" }}>
                  Permissions Required
                </h2>
                <p className="text-xs text-white/60">For File Manager to work properly</p>
              </div>
            </div>
          </div>

          <div className="px-6 py-4 space-y-3">
            {permItems.map((item) => (
              <div
                key={item.key}
                className="flex items-center gap-3 p-3 rounded-xl bg-gray-50 dark:bg-[#1A2B47] border border-gray-200 dark:border-[#2A3F5F]"
              >
                <div
                  className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${item.status === "granted" ? "bg-green-500/10" : "bg-[#1A2B47]/8 dark:bg-[#C5A059]/10"}`}
                >
                  <item.icon
                    size={20}
                    className={item.status === "granted" ? "text-green-500" : "text-[#1A2B47] dark:text-[#C5A059]"}
                  />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-[#1A2B47] dark:text-[#F2F2F2]">{item.label}</p>
                  <p className="text-xs text-gray-500 dark:text-gray-400">{item.desc}</p>
                </div>
                {item.status === "granted" ? (
                  <div className="w-6 h-6 rounded-full flex items-center justify-center bg-green-500">
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                      <polyline points="20 6 9 17 4 12" />
                    </svg>
                  </div>
                ) : item.status === "denied" ? (
                  <AlertCircle size={20} className="text-red-500" />
                ) : (
                  <div className="w-6 h-6 rounded-full bg-gray-200 dark:bg-[#2A3F5F]" />
                )}
              </div>
            ))}
          </div>

          <div className="px-6 pb-6 space-y-2">
            <button
              onClick={requestAllPermissions}
              className="w-full py-3.5 rounded-xl text-[#121212] text-sm font-bold flex items-center justify-center gap-2 active:scale-[0.98] transition-transform bg-[#C5A059] hover:bg-[#B08A3E]"
            >
              Allow Permissions
              <ChevronRight size={16} />
            </button>
            <button
              onClick={handleContinue}
              className="w-full py-3 rounded-xl text-sm font-medium active:scale-[0.98] transition-transform text-gray-500 dark:text-gray-400"
            >
              Skip for now
            </button>
          </div>
        </div>
      </div>
    </>
  );
}
