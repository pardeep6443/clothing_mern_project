import { API_URL } from "@/config/api";

const SESSION_KEY = "daylight_analytics_sid";
const IMMEDIATE_EVENTS = new Set([
  "page_view",
  "product_view",
  "add_to_cart",
  "remove_from_cart",
  "wishlist_save",
  "wishlist_remove",
  "search",
  "checkout_start",
  "payment_initiated",
  "payment_success",
  "payment_failed",
  "runway_view",
  "coupon_applied",
]);

let eventQueue = [];
let flushTimer = null;

export function getAnalyticsSessionId() {
  if (typeof window === "undefined") return "ssr_session";
  try {
    let sid = sessionStorage.getItem(SESSION_KEY) || localStorage.getItem(SESSION_KEY);
    if (!sid) {
      sid = `sid_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
    }
    sessionStorage.setItem(SESSION_KEY, sid);
    localStorage.setItem(SESSION_KEY, sid);
    return sid;
  } catch (_) {
    return `sid_${Date.now().toString(36)}`;
  }
}

export function detectClientDeviceType() {
  if (typeof window === "undefined") return "desktop";
  const w = window.innerWidth || 1280;
  if (w < 768) return "mobile";
  if (w < 1024) return "tablet";
  return "desktop";
}

function isAdminPath(pathname) {
  const p = String(pathname || (typeof window !== "undefined" ? window.location.pathname : ""));
  return p.startsWith("/admin");
}

function sendPayload(events, useBeacon = false) {
  if (!events || events.length === 0) return;
  const endpoint = `${API_URL}/api/analytics/track`;
  const payload = JSON.stringify(events.length === 1 ? events[0] : { events });

  if (useBeacon && typeof navigator !== "undefined" && typeof navigator.sendBeacon === "function") {
    try {
      const blob = new Blob([payload], { type: "text/plain;charset=UTF-8" });
      navigator.sendBeacon(endpoint, blob);
      return;
    } catch (_) {
      // Fallback to fetch below
    }
  }

  try {
    fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      keepalive: true,
      body: payload,
    }).catch(() => {});
  } catch (_) {}
}

export function flushAnalyticsQueue(useBeacon = false) {
  if (flushTimer) {
    clearTimeout(flushTimer);
    flushTimer = null;
  }
  if (!eventQueue.length) return;
  const batch = eventQueue.splice(0, 25);
  sendPayload(batch, useBeacon);
}

export function trackEvent(event) {
  if (typeof window === "undefined" || !event || !event.eventType) return;
  const path = event.path || window.location.pathname || "/";
  if (isAdminPath(path) || isAdminPath(window.location.pathname)) return;

  const enriched = {
    ...event,
    path,
    sessionId: event.sessionId || getAnalyticsSessionId(),
    deviceType: event.deviceType || detectClientDeviceType(),
    referrer: event.referrer ?? (document.referrer || ""),
  };

  if (IMMEDIATE_EVENTS.has(enriched.eventType)) {
    sendPayload([enriched], false);
    return;
  }

  eventQueue.push(enriched);
  if (eventQueue.length >= 6) {
    flushAnalyticsQueue(false);
    return;
  }

  if (!flushTimer) {
    flushTimer = setTimeout(() => {
      flushAnalyticsQueue(false);
    }, 1200);
  }
}

if (typeof window !== "undefined") {
  window.addEventListener("pagehide", () => flushAnalyticsQueue(true));
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") {
      flushAnalyticsQueue(true);
    }
  });
}
