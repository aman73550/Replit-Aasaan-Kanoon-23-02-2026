import { useEffect, useRef, useState, useCallback } from "react";
import { useAppStore } from "@/lib/store";

let sharedSocket: any = null;
let sharedSocketUserId: string | null = null;
let refCount = 0;

export function useSocket() {
  const { user } = useAppStore();
  const socketRef = useRef<any>(null);
  const [connected, setConnected] = useState(false);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => { mountedRef.current = false; };
  }, []);

  useEffect(() => {
    if (!user?.isAdvocate) return;

    if (sharedSocket && sharedSocketUserId === user.id && sharedSocket.connected) {
      socketRef.current = sharedSocket;
      refCount++;
      if (mountedRef.current) setConnected(true);
      return () => {
        refCount--;
        if (refCount <= 0 && sharedSocket) {
          sharedSocket.disconnect();
          sharedSocket = null;
          sharedSocketUserId = null;
          refCount = 0;
        }
        socketRef.current = null;
        if (mountedRef.current) setConnected(false);
      };
    }

    if (sharedSocket && sharedSocketUserId !== user.id) {
      sharedSocket.disconnect();
      sharedSocket = null;
      sharedSocketUserId = null;
      refCount = 0;
    }

    let socket: any = null;
    let destroyed = false;

    const connect = async () => {
      try {
        const { io } = await import("socket.io-client");
        if (destroyed) return;

        socket = io({
          query: { userId: user.id, role: "advocate" },
          reconnection: true,
          reconnectionAttempts: 10,
          reconnectionDelay: 1000,
          reconnectionDelayMax: 30000,
          randomizationFactor: 0.5,
          timeout: 10000,
          transports: ["websocket", "polling"],
          forceNew: false,
        });

        sharedSocket = socket;
        sharedSocketUserId = user.id;
        refCount = 1;
        socketRef.current = socket;

        socket.on("connect", () => {
          if (mountedRef.current) setConnected(true);
        });

        socket.on("disconnect", () => {
          if (mountedRef.current) setConnected(false);
        });

        socket.on("reconnect", () => {
          if (mountedRef.current) setConnected(true);
        });

        socket.on("error_msg", (data: any) => {
          console.warn("[socket] Server error:", data.message);
        });

        socket.on("lead_alert", (data: any) => {
          window.dispatchEvent(new CustomEvent("lead_alert", { detail: data }));
        });

        socket.on("cancel_lead", (data: any) => {
          window.dispatchEvent(new CustomEvent("cancel_lead", { detail: data }));
        });

        socket.on("lead_won", (data: any) => {
          window.dispatchEvent(new CustomEvent("lead_won", { detail: data }));
        });

        socket.on("lead_accepted", (data: any) => {
          window.dispatchEvent(new CustomEvent("lead_accepted", { detail: data }));
        });

        socket.on("lead_expired", (data: any) => {
          window.dispatchEvent(new CustomEvent("lead_expired", { detail: data }));
        });

        socket.on("kts_penalty", (data: any) => {
          window.dispatchEvent(new CustomEvent("kts_penalty", { detail: data }));
        });

        socket.on("auto_offline", (data: any) => {
          window.dispatchEvent(new CustomEvent("auto_offline", { detail: data }));
        });

        socket.on("call_verification_prompt", (data: any) => {
          window.dispatchEvent(new CustomEvent("call_verification_prompt", { detail: data }));
        });

        socket.on("call_verified", (data: any) => {
          window.dispatchEvent(new CustomEvent("call_verified", { detail: data }));
        });

        socket.on("new_message", (data: any) => {
          window.dispatchEvent(new CustomEvent("new_message", { detail: data }));
        });
      } catch (err) {
        console.error("[socket] Connection failed:", err);
      }
    };

    connect();

    return () => {
      destroyed = true;
      refCount--;
      if (refCount <= 0 && sharedSocket) {
        sharedSocket.disconnect();
        sharedSocket = null;
        sharedSocketUserId = null;
        refCount = 0;
      }
      socketRef.current = null;
      if (mountedRef.current) setConnected(false);
    };
  }, [user?.id, user?.isAdvocate]);

  return { socketRef, connected };
}
