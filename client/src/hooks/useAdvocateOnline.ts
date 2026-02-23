import { useState, useEffect, useRef, useCallback } from "react";

const INACTIVITY_TIMEOUT = 15 * 60 * 1000;
const WARNING_TIME = 14 * 60 * 1000;
const THROTTLE_INTERVAL = 5000;

export function useAdvocateOnline(userId: string | undefined, initialOnline: boolean = false) {
  const [isOnline, setIsOnline] = useState(initialOnline);
  const [showWarning, setShowWarning] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const warningRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastResetRef = useRef<number>(0);

  const clearTimers = useCallback(() => {
    if (timerRef.current) clearTimeout(timerRef.current);
    if (warningRef.current) clearTimeout(warningRef.current);
    timerRef.current = null;
    warningRef.current = null;
    setShowWarning(false);
  }, []);

  const goOffline = useCallback(async () => {
    clearTimers();
    setIsOnline(false);
    setShowWarning(false);
    if (userId) {
      try {
        await fetch("/api/advocate/toggle-online", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ userId, isOnline: false }),
        });
      } catch {}
    }
  }, [userId, clearTimers]);

  const startTimers = useCallback(() => {
    clearTimers();
    warningRef.current = setTimeout(() => {
      setShowWarning(true);
    }, WARNING_TIME);
    timerRef.current = setTimeout(() => {
      goOffline();
    }, INACTIVITY_TIMEOUT);
  }, [clearTimers, goOffline]);

  const resetTimer = useCallback(() => {
    const now = Date.now();
    if (now - lastResetRef.current < THROTTLE_INTERVAL) return;
    lastResetRef.current = now;
    setShowWarning(false);
    startTimers();
  }, [startTimers]);

  const toggleOnline = useCallback(async (newState: boolean) => {
    setIsOnline(newState);
    if (userId) {
      try {
        await fetch("/api/advocate/toggle-online", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ userId, isOnline: newState }),
        });
      } catch {}
    }
    if (newState) {
      startTimers();
    } else {
      clearTimers();
    }
  }, [userId, startTimers, clearTimers]);

  const stayActive = useCallback(() => {
    setShowWarning(false);
    resetTimer();
  }, [resetTimer]);

  useEffect(() => {
    if (!isOnline || !userId) return;
    const events = ["touchstart", "scroll", "mousedown", "keydown"];
    const handler = () => resetTimer();
    events.forEach(ev => window.addEventListener(ev, handler, { passive: true }));
    startTimers();
    return () => {
      events.forEach(ev => window.removeEventListener(ev, handler));
      clearTimers();
    };
  }, [isOnline, userId, resetTimer, startTimers, clearTimers]);

  return { isOnline, showWarning, toggleOnline, stayActive };
}
