import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import axios from "axios";
import {
  Activity,
  Bookmark,
  CreditCard,
  Download,
  Eye,
  Heart,
  IndianRupee,
  Laptop,
  Loader2,
  MousePointerClick,
  Pause,
  Play,
  RefreshCw,
  Search,
  Send,
  ShoppingBag,
  Smartphone,
  Sparkles,
  Tablet,
  TrendingUp,
  Users,
  AlertTriangle,
  CheckCircle2,
} from "lucide-react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { API_URL } from "@/config/api";
import { getAuthHeaders, getAuthToken, logoutUser } from "@/store/auth-slice";
import { useDispatch } from "react-redux";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/use-toast";

const RANGE_OPTIONS = [
  { id: "24h", label: "24 Hours" },
  { id: "7d", label: "7 Days" },
  { id: "30d", label: "30 Days" },
  { id: "all", label: "All Time" },
];

const FEED_FILTERS = [
  { id: "all", label: "All Events" },
  { id: "click", label: "Clicks" },
  { id: "page_view", label: "Page Views" },
  { id: "product_view", label: "Product Views" },
  { id: "add_to_cart", label: "Add to Cart" },
  { id: "wishlist_save", label: "Saved" },
  { id: "payment", label: "Payments & Checkout" },
  { id: "search", label: "Searches" },
];

const QUICK_AI_PROMPTS = [
  "Where are shoppers dropping off in our funnel?",
  "Which products get high views or saves but low orders?",
  "Summarize our revenue, payments, and top conversion opportunities.",
  "What UI elements get clicked most and how can we improve engagement?",
];

function formatNumber(n) {
  return new Intl.NumberFormat("en-IN").format(Number(n) || 0);
}

function formatCurrency(n) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(Number(n) || 0);
}

function formatRelativeTime(iso) {
  if (!iso) return "just now";
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (diffSec < 10) return "just now";
  if (diffSec < 60) return `${diffSec}s ago`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

function formatEventTypeLabel(type) {
  switch (type) {
    case "page_view":
      return "Page View";
    case "click":
      return "Click";
    case "product_view":
      return "Product View";
    case "add_to_cart":
      return "Add to Cart";
    case "remove_from_cart":
      return "Removed Cart";
    case "wishlist_save":
      return "Saved Item";
    case "wishlist_remove":
      return "Unsaved Item";
    case "search":
      return "Search";
    case "checkout_start":
      return "Checkout Start";
    case "payment_initiated":
      return "Payment Init";
    case "payment_success":
      return "Payment Paid";
    case "payment_failed":
      return "Payment Failed";
    case "order_completed":
      return "Order Completed";
    case "runway_view":
      return "Runway View";
    case "coupon_applied":
      return "Coupon Applied";
    default:
      return type || "Event";
  }
}

function getEventAccentClass(type) {
  switch (type) {
    case "payment_success":
    case "order_completed":
      return "text-emerald-700 dark:text-emerald-400";
    case "add_to_cart":
    case "checkout_start":
    case "payment_initiated":
      return "text-blue-700 dark:text-blue-400";
    case "wishlist_save":
      return "text-rose-700 dark:text-rose-400";
    case "payment_failed":
      return "text-red-700 dark:text-red-400";
    case "search":
    case "coupon_applied":
      return "text-amber-700 dark:text-amber-400";
    default:
      return "text-neutral-700 dark:text-neutral-300";
  }
}

function CustomChartTooltip({ active, payload, label }) {
  if (!active || !payload || !payload.length) return null;
  return (
    <div className="bg-white dark:bg-[#18181B] border border-neutral-200 dark:border-[#27272A] rounded-md px-3 py-2 shadow-md text-xs">
      <div className="font-medium text-neutral-900 dark:text-neutral-100 mb-1.5">{label}</div>
      <div className="space-y-1">
        {payload.map((entry) => (
          <div key={entry.dataKey} className="flex items-center justify-between gap-4">
            <span className="flex items-center gap-1.5 text-neutral-600 dark:text-neutral-300">
              <span
                className="w-2 h-2 rounded-xs shrink-0"
                style={{ backgroundColor: entry.color }}
              />
              {entry.name}
            </span>
            <span className="font-mono tabular-nums font-semibold text-neutral-950 dark:text-neutral-50">
              {entry.dataKey === "revenue"
                ? formatCurrency(entry.value)
                : formatNumber(entry.value)}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

function AdminAnalytics() {
  const { toast } = useToast();
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const [range, setRange] = useState("30d");
  const [overview, setOverview] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [requiresReauth, setRequiresReauth] = useState(false);

  // Real-time stream state
  const [liveEnabled, setLiveEnabled] = useState(true);
  const [streamConnected, setStreamConnected] = useState(false);
  const [liveEvents, setLiveEvents] = useState([]);
  const [feedFilter, setFeedFilter] = useState("all");
  const [feedQuery, setFeedQuery] = useState("");
  const [chartMode, setChartMode] = useState("engagement"); // "engagement" | "revenue"

  // AI Analyst state
  const [aiReport, setAiReport] = useState(null);
  const [isGeneratingAi, setIsGeneratingAi] = useState(false);
  const [aiError, setAiError] = useState("");
  const [aiQuestion, setAiQuestion] = useState("");
  const [aiAnswer, setAiAnswer] = useState(null);
  const [isAskingAi, setIsAskingAi] = useState(false);

  const eventSourceRef = useRef(null);

  const fetchOverview = useCallback(
    async (selectedRange = range, silent = false) => {
      if (silent) {
        setIsRefreshing(true);
      } else {
        setIsLoading(true);
      }
      setErrorMsg("");
      setRequiresReauth(false);
      try {
        const res = await axios.get(`${API_URL}/api/admin/analytics/overview`, {
          params: { range: selectedRange },
          withCredentials: true,
          headers: getAuthHeaders(),
        });
        if (res.data?.success && res.data.data) {
          setOverview(res.data.data);
          setLiveEvents(res.data.data.recentEvents || []);
        } else {
          setErrorMsg(res.data?.message || "Failed to load analytics data.");
        }
      } catch (err) {
        if (err?.response?.status === 401 || err?.response?.data?.requiresReauth) {
          setRequiresReauth(true);
        }
        const msg =
          err?.response?.data?.message ||
          err?.message ||
          "Unable to load analytics data.";
        setErrorMsg(msg);
      } finally {
        setIsLoading(false);
        setIsRefreshing(false);
      }
    },
    [range]
  );

  useEffect(() => {
    fetchOverview(range, false);
  }, [range, fetchOverview]);

  // Real-time Server-Sent Events subscription
  useEffect(() => {
    if (!liveEnabled) {
      if (eventSourceRef.current) {
        eventSourceRef.current.close();
        eventSourceRef.current = null;
      }
      setStreamConnected(false);
      return;
    }

    const authToken = getAuthToken();
    const streamUrl = authToken
      ? `${API_URL}/api/admin/analytics/stream?token=${encodeURIComponent(authToken)}`
      : `${API_URL}/api/admin/analytics/stream`;
    let es;
    try {
      es = new EventSource(streamUrl, { withCredentials: true });
      eventSourceRef.current = es;

      es.onopen = () => {
        setStreamConnected(true);
      };

      es.onmessage = (msg) => {
        try {
          const parsed = JSON.parse(msg.data);
          if (parsed.type === "connected") {
            setStreamConnected(true);
            return;
          }
          if (parsed.type === "event" && parsed.event) {
            const incoming = parsed.event;
            setLiveEvents((prev) => {
              if (prev.some((e) => e.id === incoming.id)) return prev;
              return [incoming, ...prev].slice(0, 60);
            });

            // Live increment matching KPI counters for immediate real-time feedback
            setOverview((prev) => {
              if (!prev || !prev.summary) return prev;
              const s = { ...prev.summary };
              s.totalEvents = (s.totalEvents || 0) + 1;
              if (incoming.eventType === "click") s.totalClicks = (s.totalClicks || 0) + 1;
              if (incoming.eventType === "page_view") s.pageViews = (s.pageViews || 0) + 1;
              if (incoming.eventType === "product_view") s.productViews = (s.productViews || 0) + 1;
              if (incoming.eventType === "add_to_cart") s.addToCart = (s.addToCart || 0) + 1;
              if (incoming.eventType === "wishlist_save") {
                s.wishlistSaves = (s.wishlistSaves || 0) + 1;
                s.effectiveSavedCount = Math.max(s.wishlistSaves, s.effectiveSavedCount || 0);
              }
              if (incoming.eventType === "search") s.searches = (s.searches || 0) + 1;
              if (incoming.eventType === "checkout_start" || incoming.eventType === "payment_initiated") {
                s.checkoutStarts = (s.checkoutStarts || 0) + 1;
              }
              if (incoming.eventType === "payment_success") {
                s.paymentsCompleted = (s.paymentsCompleted || 0) + 1;
                s.paidOrders = (s.paidOrders || 0) + 1;
                s.totalRevenue = Math.round(((s.totalRevenue || 0) + Number(incoming.value || 0)) * 100) / 100;
              }
              return { ...prev, summary: s, generatedAt: new Date().toISOString() };
            });
          }
        } catch (_) {}
      };

      es.onerror = () => {
        setStreamConnected(false);
      };
    } catch (_) {
      setStreamConnected(false);
    }

    // Periodic background full sync every 45s while Live mode is on
    const syncInterval = setInterval(() => {
      fetchOverview(range, true);
    }, 45000);

    return () => {
      clearInterval(syncInterval);
      if (es) es.close();
      eventSourceRef.current = null;
      setStreamConnected(false);
    };
  }, [liveEnabled, range, fetchOverview]);

  const handleGenerateAiReport = async () => {
    setIsGeneratingAi(true);
    setAiError("");
    try {
      const res = await axios.post(
        `${API_URL}/api/admin/analytics/ai-insights`,
        { range },
        { withCredentials: true, headers: getAuthHeaders() }
      );
      if (res.data?.success && res.data.data) {
        setAiReport(res.data.data);
        toast({
          title: "AI Performance Report Ready",
          description: "Analyzed live database telemetry and commerce metrics.",
        });
      } else {
        setAiError(res.data?.message || "Could not generate AI insights.");
      }
    } catch (err) {
      const msg =
        err?.response?.data?.message ||
        err?.message ||
        "Failed to generate AI performance insights.";
      setAiError(msg);
      toast({ title: "AI Report Failed", description: msg, variant: "destructive" });
    } finally {
      setIsGeneratingAi(false);
    }
  };

  const handleAskAi = async (customPrompt) => {
    const q = (typeof customPrompt === "string" ? customPrompt : aiQuestion).trim();
    if (!q) return;
    setAiQuestion(q);
    setIsAskingAi(true);
    setAiError("");
    try {
      const res = await axios.post(
        `${API_URL}/api/admin/analytics/ai-ask`,
        { range, question: q },
        { withCredentials: true, headers: getAuthHeaders() }
      );
      if (res.data?.success && res.data.data) {
        setAiAnswer(res.data.data);
      } else {
        setAiError(res.data?.message || "Failed to answer question.");
      }
    } catch (err) {
      const msg =
        err?.response?.data?.message ||
        err?.message ||
        "Unable to get an answer from the AI analyst.";
      setAiError(msg);
    } finally {
      setIsAskingAi(false);
    }
  };

  const handleExportCsv = () => {
    if (!overview) return;
    const rows = [
      ["Section", "Metric / Item", "Count / Value", "Extra"],
      ["Summary", "Timeframe", overview.range, overview.generatedAt],
      ["Summary", "Total Clicks", overview.summary?.totalClicks || 0, ""],
      ["Summary", "Page Views", overview.summary?.pageViews || 0, ""],
      ["Summary", "Product Views", overview.summary?.productViews || 0, ""],
      ["Summary", "Add to Cart", overview.summary?.addToCart || 0, ""],
      ["Summary", "Saved / Wishlist", overview.summary?.effectiveSavedCount || 0, ""],
      ["Summary", "Total Orders", overview.summary?.totalOrders || 0, ""],
      ["Summary", "Paid Orders", overview.summary?.paidOrders || 0, ""],
      ["Summary", "Total Revenue (INR)", overview.summary?.totalRevenue || 0, ""],
      ["Summary", "Average Order Value (INR)", overview.summary?.averageOrderValue || 0, ""],
      ["Summary", "Conversion Rate (%)", overview.summary?.conversionRate || 0, ""],
      ...(overview.topProducts || []).map((p) => [
        "Product",
        p.title,
        p.revenue,
        `Views:${p.views} | Cart:${p.addToCart} | Saved:${p.saved} | Orders:${p.orders}`,
      ]),
    ];

    const csv = rows
      .map((r) => r.map((cell) => `"${String(cell ?? "").replace(/"/g, '""')}"`).join(","))
      .join("\n");

    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `daylight-analytics-${overview.range}-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const filteredLiveEvents = useMemo(() => {
    const q = feedQuery.trim().toLowerCase();
    return liveEvents.filter((ev) => {
      if (feedFilter === "payment") {
        if (
          !["checkout_start", "payment_initiated", "payment_success", "payment_failed", "order_completed"].includes(
            ev.eventType
          )
        ) {
          return false;
        }
      } else if (feedFilter !== "all" && ev.eventType !== feedFilter) {
        return false;
      }
      if (!q) return true;
      const hay = `${ev.eventType} ${ev.label} ${ev.productTitle} ${ev.path} ${ev.paymentMethod} ${ev.deviceType}`.toLowerCase();
      return hay.includes(q);
    });
  }, [liveEvents, feedFilter, feedQuery]);

  const summary = overview?.summary || {};
  const timeSeries = overview?.timeSeries || [];
  const funnel = overview?.funnel || [];
  const topProducts = overview?.topProducts || [];
  const topPages = overview?.topPages || [];
  const topClicks = overview?.topClicks || [];
  const topSearches = overview?.topSearches || [];
  const paymentByMethod = overview?.paymentBreakdown?.byMethod || [];
  const paymentByStatus = overview?.paymentBreakdown?.byStatus || [];
  const deviceBreakdown = overview?.deviceBreakdown || [];

  const kpiCards = [
    {
      label: "Total Clicks",
      value: formatNumber(summary.totalClicks),
      meta: `${formatNumber(summary.pageViews)} views · ${formatNumber(summary.uniqueSessions)} sessions`,
      icon: MousePointerClick,
    },
    {
      label: "Add to Cart",
      value: formatNumber(summary.addToCart),
      meta: `${summary.cartToOrderRate ?? 0}% to order · ${formatNumber(summary.activeCartsCount)} active bags`,
      icon: ShoppingBag,
    },
    {
      label: "Saved / Wishlist",
      value: formatNumber(summary.effectiveSavedCount),
      meta: `${formatNumber(summary.wishlistSaves)} saves in range · ${formatNumber(summary.wishlistCurrentTotal)} stored`,
      icon: Heart,
    },
    {
      label: "Payments & Orders",
      value: formatNumber(summary.paymentsCompleted),
      meta: `${formatNumber(summary.paidOrders)} paid · ${formatNumber(summary.pendingOrders)} pending`,
      icon: CreditCard,
    },
    {
      label: "Net Revenue",
      value: formatCurrency(summary.totalRevenue),
      meta: `AOV ${formatCurrency(summary.averageOrderValue)} · ${formatNumber(summary.couponsApplied)} coupons`,
      icon: IndianRupee,
    },
    {
      label: "Active Visitors",
      value: formatNumber(summary.activeVisitorsNow),
      meta: `${summary.conversionRate ?? 0}% conv · ${formatNumber(summary.totalRegisteredUsers)} accounts`,
      icon: Users,
    },
  ];

  return (
    <div className="space-y-6 text-neutral-950 dark:text-neutral-100 pb-10">
      {/* Header & Controls */}
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between border-b border-neutral-200 dark:border-[#27272A] pb-5">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-bold tracking-tight text-neutral-950 dark:text-white">
              Site Analytics
            </h1>
            {liveEnabled && streamConnected ? (
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-400">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                Real-Time Connected
              </span>
            ) : (
              <span className="text-xs text-neutral-500 dark:text-neutral-400">
                {liveEnabled ? "Connecting stream..." : "Stream paused"}
              </span>
            )}
          </div>
          <p className="text-sm text-neutral-600 dark:text-neutral-400 mt-1">
            Permanent database telemetry across clicks, product views, carts, saved pieces, and payments
            {overview?.databaseMode === "mongodb" ? " · Persisted in MongoDB" : ""}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-md border border-neutral-200 dark:border-[#27272A] bg-white dark:bg-[#121214] p-0.5">
            {RANGE_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setRange(opt.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-sm transition-colors cursor-pointer ${
                  range === opt.id
                    ? "bg-neutral-950 dark:bg-neutral-100 text-white dark:text-neutral-950"
                    : "text-neutral-600 dark:text-neutral-300 hover:text-neutral-950 dark:hover:text-white"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setLiveEnabled((prev) => !prev)}
            className="h-8 gap-1.5 bg-white dark:bg-[#121214] border-neutral-200 dark:border-[#27272A] text-neutral-800 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-[#1F1F24]"
          >
            {liveEnabled ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            {liveEnabled ? "Pause Live" : "Resume Live"}
          </Button>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => fetchOverview(range, true)}
            disabled={isRefreshing}
            className="h-8 gap-1.5 bg-white dark:bg-[#121214] border-neutral-200 dark:border-[#27272A] text-neutral-800 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-[#1F1F24]"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? "animate-spin" : ""}`} />
            Refresh
          </Button>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleExportCsv}
            disabled={!overview}
            className="h-8 gap-1.5 bg-white dark:bg-[#121214] border-neutral-200 dark:border-[#27272A] text-neutral-800 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-[#1F1F24]"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </Button>
        </div>
      </div>

      {errorMsg ? (
        <div className="rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/30 p-4 text-sm text-red-800 dark:text-red-300 flex flex-wrap items-center justify-between gap-4">
          <span>{errorMsg}</span>
          <div className="flex items-center gap-2">
            {requiresReauth ? (
              <Button
                type="button"
                size="sm"
                onClick={async () => {
                  await dispatch(logoutUser());
                  navigate("/auth/login");
                }}
                className="bg-neutral-950 text-white hover:bg-neutral-800 dark:bg-white dark:text-neutral-950"
              >
                Sign In Again
              </Button>
            ) : null}
            <Button type="button" size="sm" variant="outline" onClick={() => fetchOverview(range, false)}>
              Retry
            </Button>
          </div>
        </div>
      ) : null}

      {/* Primary KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
        {isLoading && !overview
          ? Array.from({ length: 6 }).map((_, idx) => (
              <div
                key={idx}
                className="h-28 rounded-lg border border-neutral-200 dark:border-[#27272A] bg-white dark:bg-[#121214] p-4 animate-pulse"
              />
            ))
          : kpiCards.map((card) => {
              const Icon = card.icon;
              return (
                <div
                  key={card.label}
                  className="rounded-lg border border-neutral-200 dark:border-[#27272A] bg-white dark:bg-[#121214] p-4 flex flex-col justify-between"
                >
                  <div className="flex items-center justify-between text-neutral-500 dark:text-neutral-400">
                    <span className="text-xs font-medium">{card.label}</span>
                    <Icon className="w-4 h-4 shrink-0" />
                  </div>
                  <div className="mt-2 font-mono tabular-nums text-2xl font-bold tracking-tight text-neutral-950 dark:text-white">
                    {card.value}
                  </div>
                  <div className="mt-1.5 text-xs text-neutral-500 dark:text-neutral-400 truncate">
                    {card.meta}
                  </div>
                </div>
              );
            })}
      </div>

      {/* AI Performance Intelligence Section */}
      <section className="rounded-lg border border-neutral-200 dark:border-[#27272A] bg-white dark:bg-[#121214] p-5 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-neutral-200 dark:border-[#27272A] pb-4">
          <div className="flex items-start gap-3">
            <div className="p-2 rounded-md bg-neutral-100 dark:bg-[#1F1F24] text-neutral-900 dark:text-neutral-100 shrink-0">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-neutral-950 dark:text-white">
                AI Store Performance Analyst
              </h2>
              <p className="text-xs text-neutral-600 dark:text-neutral-400 mt-0.5">
                Diagnoses funnel drop-offs, click patterns, saved-to-purchase gaps, and revenue levers directly from your live database records.
              </p>
            </div>
          </div>

          <Button
            type="button"
            onClick={handleGenerateAiReport}
            disabled={isGeneratingAi || isLoading}
            className="bg-neutral-950 hover:bg-neutral-800 dark:bg-white dark:hover:bg-neutral-200 text-white dark:text-neutral-950 gap-2 shrink-0"
          >
            {isGeneratingAi ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Sparkles className="w-4 h-4" />
            )}
            {aiReport ? "Refresh AI Report" : "Generate AI Report"}
          </Button>
        </div>

        {aiError ? (
          <div className="rounded-md border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/30 px-3.5 py-2.5 text-xs text-red-800 dark:text-red-300">
            {aiError}
          </div>
        ) : null}

        {aiReport ? (
          <div className="space-y-5">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2 text-xs text-neutral-500 dark:text-neutral-400">
                <span className="font-semibold uppercase tracking-wider text-neutral-900 dark:text-neutral-100">
                  Executive Summary
                </span>
                <span>·</span>
                <span className="capitalize">
                  Status: {String(aiReport.healthStatus || "steady").replace(/_/g, " ")}
                </span>
                <span>·</span>
                <span className="font-mono tabular-nums">
                  Range: {aiReport.range} · Updated {formatRelativeTime(aiReport.generatedAt)}
                </span>
              </div>
              <p className="text-sm leading-relaxed text-neutral-800 dark:text-neutral-200">
                {aiReport.executiveSummary}
              </p>
            </div>

            {Array.isArray(aiReport.keyFindings) && aiReport.keyFindings.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2 border-t border-neutral-100 dark:border-[#1F1F24]">
                {aiReport.keyFindings.map((item, i) => (
                  <div key={i} className="space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-neutral-900 dark:text-neutral-100">
                        {item.title}
                      </span>
                      <span
                        className={`font-mono tabular-nums text-xs font-semibold ${
                          item.sentiment === "positive"
                            ? "text-emerald-700 dark:text-emerald-400"
                            : item.sentiment === "warning"
                              ? "text-amber-700 dark:text-amber-400"
                              : "text-neutral-600 dark:text-neutral-400"
                        }`}
                      >
                        {item.metric}
                      </span>
                    </div>
                    <p className="text-xs leading-relaxed text-neutral-600 dark:text-neutral-400">
                      {item.detail}
                    </p>
                  </div>
                ))}
              </div>
            ) : null}

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 pt-3 border-t border-neutral-100 dark:border-[#1F1F24]">
              {/* Funnel Bottlenecks */}
              <div className="space-y-2.5">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-neutral-500 dark:text-neutral-400 flex items-center gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                  Funnel Bottlenecks
                </h3>
                <div className="divide-y divide-neutral-100 dark:divide-[#1F1F24]">
                  {(aiReport.funnelBottlenecks || []).map((b, idx) => (
                    <div key={idx} className="py-2.5 first:pt-0 space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-neutral-900 dark:text-neutral-100">
                          {b.stage}
                        </span>
                        <span className="font-mono tabular-nums text-amber-700 dark:text-amber-400">
                          {b.dropOffNote}
                        </span>
                      </div>
                      <p className="text-xs text-neutral-600 dark:text-neutral-400">{b.diagnosis}</p>
                      <p className="text-xs text-neutral-800 dark:text-neutral-200">
                        <span className="font-medium">Action:</span> {b.fix}
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Prioritized Recommendations */}
              <div className="space-y-2.5">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-neutral-500 dark:text-neutral-400 flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                  Prioritized Recommendations
                </h3>
                <div className="divide-y divide-neutral-100 dark:divide-[#1F1F24]">
                  {(aiReport.recommendations || []).map((rec, idx) => (
                    <div key={idx} className="py-2.5 first:pt-0 space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-neutral-900 dark:text-neutral-100">
                          {rec.area}
                        </span>
                        <span
                          className={`uppercase font-mono text-[11px] font-semibold ${
                            rec.priority === "high"
                              ? "text-rose-700 dark:text-rose-400"
                              : rec.priority === "medium"
                                ? "text-amber-700 dark:text-amber-400"
                                : "text-neutral-500 dark:text-neutral-400"
                          }`}
                        >
                          {rec.priority} priority
                        </span>
                      </div>
                      <p className="text-xs text-neutral-700 dark:text-neutral-300">{rec.action}</p>
                      <p className="text-xs text-neutral-500 dark:text-neutral-400">
                        Expected impact: {rec.expectedImpact}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        ) : (
          <p className="text-xs text-neutral-500 dark:text-neutral-400">
            Click <span className="font-medium text-neutral-800 dark:text-neutral-200">Generate AI Report</span> for a structured diagnostic audit, or ask any specific question about your live site metrics below.
          </p>
        )}

        {/* Interactive Ask AI Analyst Bar */}
        <div className="pt-4 border-t border-neutral-200 dark:border-[#27272A] space-y-3">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleAskAi();
            }}
            className="flex flex-col sm:flex-row gap-2"
          >
            <Input
              value={aiQuestion}
              onChange={(e) => setAiQuestion(e.target.value)}
              placeholder="Ask AI about clicks, cart abandonment, saved pieces, payment methods, or revenue..."
              className="flex-1 bg-neutral-50 dark:bg-[#0D0D0F] border-neutral-200 dark:border-[#27272A] text-neutral-950 dark:text-neutral-100"
            />
            <Button
              type="submit"
              disabled={isAskingAi || !aiQuestion.trim()}
              variant="outline"
              className="gap-1.5 border-neutral-300 dark:border-[#3F3F46] bg-white dark:bg-[#18181B] text-neutral-900 dark:text-neutral-100 hover:bg-neutral-100 dark:hover:bg-[#27272A] shrink-0"
            >
              {isAskingAi ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Send className="w-4 h-4" />
              )}
              Ask Analyst
            </Button>
          </form>

          <div className="flex flex-wrap gap-x-4 gap-y-1.5">
            {QUICK_AI_PROMPTS.map((prompt) => (
              <button
                key={prompt}
                type="button"
                onClick={() => handleAskAi(prompt)}
                disabled={isAskingAi}
                className="text-xs text-neutral-600 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-white underline underline-offset-4 decoration-neutral-300 dark:decoration-neutral-700 transition-colors cursor-pointer text-left"
              >
                {prompt}
              </button>
            ))}
          </div>

          {aiAnswer ? (
            <div className="pt-3 border-t border-neutral-100 dark:border-[#1F1F24] space-y-2">
              <div className="text-xs font-medium text-neutral-500 dark:text-neutral-400">
                Answer to: “{aiAnswer.question}”
              </div>
              <p className="text-sm text-neutral-900 dark:text-neutral-100 leading-relaxed">
                {aiAnswer.answer}
              </p>
              {Array.isArray(aiAnswer.highlights) && aiAnswer.highlights.length > 0 ? (
                <ul className="space-y-1 text-xs text-neutral-700 dark:text-neutral-300 list-disc pl-4">
                  {aiAnswer.highlights.map((h, i) => (
                    <li key={i}>{h}</li>
                  ))}
                </ul>
              ) : null}
              {Array.isArray(aiAnswer.suggestedFollowUps) &&
              aiAnswer.suggestedFollowUps.length > 0 ? (
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-1">
                  <span className="text-[11px] text-neutral-500 dark:text-neutral-400">
                    Follow-ups:
                  </span>
                  {aiAnswer.suggestedFollowUps.map((f, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() => handleAskAi(f)}
                      className="text-xs text-blue-700 dark:text-blue-400 hover:underline cursor-pointer"
                    >
                      {f}
                    </button>
                  ))}
                </div>
              ) : null}
            </div>
          ) : null}
        </div>
      </section>

      {/* Main Charts Row: Trend Chart + Conversion Funnel */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Time-Series Chart */}
        <div className="lg:col-span-2 rounded-lg border border-neutral-200 dark:border-[#27272A] bg-white dark:bg-[#121214] p-5">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4">
            <div>
              <h2 className="text-base font-semibold text-neutral-950 dark:text-white">
                {chartMode === "engagement"
                  ? "Traffic, Clicks & Shopping Actions"
                  : "Orders & Paid Revenue Trend"}
              </h2>
              <p className="text-xs text-neutral-500 dark:text-neutral-400">
                {range === "24h" ? "Hourly breakdown over the last 24 hours" : `Daily activity (${range})`}
              </p>
            </div>
            <div className="inline-flex rounded-md border border-neutral-200 dark:border-[#27272A] p-0.5 self-start">
              <button
                type="button"
                onClick={() => setChartMode("engagement")}
                className={`px-2.5 py-1 text-xs font-medium rounded-sm cursor-pointer ${
                  chartMode === "engagement"
                    ? "bg-neutral-950 dark:bg-neutral-100 text-white dark:text-neutral-950"
                    : "text-neutral-600 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-white"
                }`}
              >
                Engagement
              </button>
              <button
                type="button"
                onClick={() => setChartMode("revenue")}
                className={`px-2.5 py-1 text-xs font-medium rounded-sm cursor-pointer ${
                  chartMode === "revenue"
                    ? "bg-neutral-950 dark:bg-neutral-100 text-white dark:text-neutral-950"
                    : "text-neutral-600 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-white"
                }`}
              >
                Revenue & Orders
              </button>
            </div>
          </div>

          <div className="h-72 w-full">
            {timeSeries.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                {chartMode === "engagement" ? (
                  <AreaChart data={timeSeries} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                    <defs>
                      <linearGradient id="fillViews" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#2563EB" stopOpacity={0.25} />
                        <stop offset="95%" stopColor="#2563EB" stopOpacity={0} />
                      </linearGradient>
                      <linearGradient id="fillClicks" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#10B981" stopOpacity={0.22} />
                        <stop offset="95%" stopColor="#10B981" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.18} vertical={false} />
                    <XAxis
                      dataKey="label"
                      tick={{ fontSize: 11, fill: "#71717A" }}
                      axisLine={false}
                      tickLine={false}
                      minTickGap={22}
                    />
                    <YAxis
                      tick={{ fontSize: 11, fill: "#71717A" }}
                      axisLine={false}
                      tickLine={false}
                      allowDecimals={false}
                    />
                    <Tooltip content={<CustomChartTooltip />} />
                    <Area
                      type="monotone"
                      dataKey="pageViews"
                      name="Page Views"
                      stroke="#2563EB"
                      strokeWidth={2}
                      fill="url(#fillViews)"
                    />
                    <Area
                      type="monotone"
                      dataKey="clicks"
                      name="Clicks"
                      stroke="#10B981"
                      strokeWidth={2}
                      fill="url(#fillClicks)"
                    />
                    <Area
                      type="monotone"
                      dataKey="addToCart"
                      name="Add to Cart"
                      stroke="#F59E0B"
                      strokeWidth={2}
                      fillOpacity={0}
                    />
                    <Area
                      type="monotone"
                      dataKey="saved"
                      name="Saved"
                      stroke="#E11D48"
                      strokeWidth={1.75}
                      fillOpacity={0}
                    />
                  </AreaChart>
                ) : (
                  <BarChart data={timeSeries} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.18} vertical={false} />
                    <XAxis
                      dataKey="label"
                      tick={{ fontSize: 11, fill: "#71717A" }}
                      axisLine={false}
                      tickLine={false}
                      minTickGap={22}
                    />
                    <YAxis
                      tick={{ fontSize: 11, fill: "#71717A" }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip content={<CustomChartTooltip />} />
                    <Bar dataKey="revenue" name="Revenue (₹)" fill="#10B981" radius={[3, 3, 0, 0]} />
                    <Bar dataKey="orders" name="Orders" fill="#2563EB" radius={[3, 3, 0, 0]} />
                  </BarChart>
                )}
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-sm text-neutral-500">
                No time-series data recorded in this timeframe yet.
              </div>
            )}
          </div>
        </div>

        {/* E-Commerce Conversion Funnel */}
        <div className="rounded-lg border border-neutral-200 dark:border-[#27272A] bg-white dark:bg-[#121214] p-5 flex flex-col justify-between">
          <div>
            <h2 className="text-base font-semibold text-neutral-950 dark:text-white">
              Conversion Funnel
            </h2>
            <p className="text-xs text-neutral-500 dark:text-neutral-400 mb-5">
              Journey from storefront visit to paid order
            </p>

            <div className="space-y-3.5">
              {funnel.map((step, idx) => (
                <div key={step.stage} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-neutral-800 dark:text-neutral-200">
                      {idx + 1}. {step.stage}
                    </span>
                    <div className="flex items-center gap-2 font-mono tabular-nums">
                      <span className="font-semibold text-neutral-950 dark:text-white">
                        {formatNumber(step.count)}
                      </span>
                      <span className="text-[11px] text-neutral-500 dark:text-neutral-400 w-12 text-right">
                        {step.shareOfTop}%
                      </span>
                    </div>
                  </div>
                  <div className="h-2 w-full rounded-sm bg-neutral-100 dark:bg-[#1F1F24] overflow-hidden">
                    <div
                      className="h-full rounded-sm bg-neutral-900 dark:bg-neutral-100 transition-all duration-500"
                      style={{ width: `${Math.max(step.count > 0 ? 4 : 0, step.shareOfTop)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-5 pt-4 border-t border-neutral-200 dark:border-[#27272A] grid grid-cols-2 gap-3 text-xs">
            <div>
              <div className="text-neutral-500 dark:text-neutral-400">Runway / QR Views</div>
              <div className="font-mono tabular-nums font-semibold text-base text-neutral-950 dark:text-white mt-0.5">
                {formatNumber(summary.runwayViews)}
              </div>
            </div>
            <div>
              <div className="text-neutral-500 dark:text-neutral-400">Searches Logged</div>
              <div className="font-mono tabular-nums font-semibold text-base text-neutral-950 dark:text-white mt-0.5">
                {formatNumber(summary.searches)}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Payments, Devices, Top Clicks & Top Searches Row */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-6">
        {/* Payment Breakdown */}
        <div className="rounded-lg border border-neutral-200 dark:border-[#27272A] bg-white dark:bg-[#121214] p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-neutral-950 dark:text-white">
              Payments Breakdown
            </h3>
            <CreditCard className="w-4 h-4 text-neutral-400" />
          </div>

          <div className="space-y-3">
            <div>
              <div className="text-[11px] uppercase tracking-wider text-neutral-500 dark:text-neutral-400 mb-2">
                By Method
              </div>
              {paymentByMethod.length > 0 ? (
                <div className="space-y-2">
                  {paymentByMethod.map((m) => (
                    <div key={m.name} className="flex items-center justify-between text-xs">
                      <span className="text-neutral-800 dark:text-neutral-200 font-medium truncate">
                        {m.name}
                      </span>
                      <span className="font-mono tabular-nums text-neutral-600 dark:text-neutral-300 shrink-0">
                        {m.count} · {formatCurrency(m.revenue)}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-neutral-500">No payments in this period.</p>
              )}
            </div>

            <div className="pt-3 border-t border-neutral-100 dark:border-[#1F1F24]">
              <div className="text-[11px] uppercase tracking-wider text-neutral-500 dark:text-neutral-400 mb-2">
                By Status
              </div>
              {paymentByStatus.length > 0 ? (
                <div className="space-y-2">
                  {paymentByStatus.map((s) => (
                    <div key={s.name} className="flex items-center justify-between text-xs">
                      <span className="text-neutral-700 dark:text-neutral-300 capitalize truncate">
                        {s.name}
                      </span>
                      <span className="font-mono tabular-nums font-medium text-neutral-950 dark:text-white">
                        {formatNumber(s.count)}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-neutral-500">No status records yet.</p>
              )}
            </div>
          </div>
        </div>

        {/* Device Breakdown */}
        <div className="rounded-lg border border-neutral-200 dark:border-[#27272A] bg-white dark:bg-[#121214] p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-neutral-950 dark:text-white">
              Device Split
            </h3>
            <TrendingUp className="w-4 h-4 text-neutral-400" />
          </div>

          <div className="space-y-3.5">
            {deviceBreakdown.map((item) => {
              const Icon =
                item.device === "mobile"
                  ? Smartphone
                  : item.device === "tablet"
                    ? Tablet
                    : Laptop;
              return (
                <div key={item.device} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="flex items-center gap-2 capitalize text-neutral-800 dark:text-neutral-200 font-medium">
                      <Icon className="w-3.5 h-3.5 text-neutral-500" />
                      {item.device}
                    </span>
                    <span className="font-mono tabular-nums text-neutral-600 dark:text-neutral-300">
                      {formatNumber(item.count)} ({item.percentage}%)
                    </span>
                  </div>
                  <div className="h-1.5 w-full rounded-sm bg-neutral-100 dark:bg-[#1F1F24] overflow-hidden">
                    <div
                      className="h-full bg-blue-600 dark:bg-blue-400 rounded-sm"
                      style={{ width: `${item.percentage}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          <div className="pt-3 border-t border-neutral-100 dark:border-[#1F1F24] text-xs space-y-1.5">
            <div className="text-[11px] uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
              Top Pages
            </div>
            {topPages.length > 0 ? (
              topPages.slice(0, 4).map((p) => (
                <div key={p.path} className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[11px] text-neutral-700 dark:text-neutral-300 truncate">
                    {p.path}
                  </span>
                  <span className="font-mono tabular-nums text-[11px] text-neutral-500 dark:text-neutral-400 shrink-0">
                    {p.views}v · {p.clicks}c
                  </span>
                </div>
              ))
            ) : (
              <p className="text-neutral-500">Browsing activity will appear here.</p>
            )}
          </div>
        </div>

        {/* Most Clicked Elements */}
        <div className="rounded-lg border border-neutral-200 dark:border-[#27272A] bg-white dark:bg-[#121214] p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-neutral-950 dark:text-white">
              Most Clicked Actions
            </h3>
            <MousePointerClick className="w-4 h-4 text-neutral-400" />
          </div>

          {topClicks.length > 0 ? (
            <div className="divide-y divide-neutral-100 dark:divide-[#1F1F24]">
              {topClicks.slice(0, 6).map((c, i) => (
                <div key={`${c.label}-${i}`} className="py-2 first:pt-0 flex items-center justify-between gap-3 text-xs">
                  <div className="min-w-0">
                    <div className="font-medium text-neutral-900 dark:text-neutral-100 truncate">
                      {c.label}
                    </div>
                    <div className="font-mono text-[11px] text-neutral-500 dark:text-neutral-400 truncate">
                      {c.path}
                    </div>
                  </div>
                  <span className="font-mono tabular-nums font-semibold text-neutral-950 dark:text-white shrink-0">
                    {formatNumber(c.count)}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-neutral-500 pt-2">
              Storefront button, link, and product card clicks are logged permanently here.
            </p>
          )}
        </div>

        {/* Top Search Terms & Inventory Health */}
        <div className="rounded-lg border border-neutral-200 dark:border-[#27272A] bg-white dark:bg-[#121214] p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-neutral-950 dark:text-white">
              Top Search Queries
            </h3>
            <Search className="w-4 h-4 text-neutral-400" />
          </div>

          {topSearches.length > 0 ? (
            <div className="space-y-2">
              {topSearches.slice(0, 6).map((s) => (
                <div key={s.term} className="flex items-center justify-between text-xs">
                  <span className="text-neutral-800 dark:text-neutral-200 truncate">“{s.term}”</span>
                  <span className="font-mono tabular-nums font-semibold text-neutral-950 dark:text-white">
                    {formatNumber(s.count)}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-neutral-500">
              Customer search keywords will populate automatically.
            </p>
          )}

          <div className="pt-3 border-t border-neutral-100 dark:border-[#1F1F24] grid grid-cols-2 gap-3 text-xs">
            <div>
              <div className="text-neutral-500 dark:text-neutral-400">Catalog Pieces</div>
              <div className="font-mono tabular-nums text-base font-semibold text-neutral-950 dark:text-white mt-0.5">
                {formatNumber(summary.totalProducts)}
              </div>
            </div>
            <div>
              <div className="text-neutral-500 dark:text-neutral-400">Low Stock (≤5)</div>
              <div className="font-mono tabular-nums text-base font-semibold text-amber-700 dark:text-amber-400 mt-0.5">
                {formatNumber(summary.lowStockProducts)}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Product Performance Table */}
      <section className="rounded-lg border border-neutral-200 dark:border-[#27272A] bg-white dark:bg-[#121214] overflow-hidden">
        <div className="px-5 py-4 border-b border-neutral-200 dark:border-[#27272A] flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-neutral-950 dark:text-white">
              Product Engagement & Sales Performance
            </h2>
            <p className="text-xs text-neutral-500 dark:text-neutral-400">
              Views, add-to-cart actions, saved counts, and paid revenue per catalog piece
            </p>
          </div>
          <span className="text-xs font-mono tabular-nums text-neutral-500 dark:text-neutral-400">
            Top {topProducts.length} pieces
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-neutral-200 dark:border-[#27272A] text-[11px] uppercase tracking-wider text-neutral-500 dark:text-neutral-400 bg-neutral-50 dark:bg-[#0F0F11]">
                <th className="py-3 px-5 font-medium">Product</th>
                <th className="py-3 px-4 font-medium text-right">Views</th>
                <th className="py-3 px-4 font-medium text-right">Add to Cart</th>
                <th className="py-3 px-4 font-medium text-right">Saved</th>
                <th className="py-3 px-4 font-medium text-right">Orders</th>
                <th className="py-3 px-4 font-medium text-right">Revenue</th>
                <th className="py-3 px-5 font-medium text-right">Stock</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100 dark:divide-[#1F1F24] text-xs">
              {topProducts.length > 0 ? (
                topProducts.map((p) => (
                  <tr
                    key={p.productId}
                    className="hover:bg-neutral-50 dark:hover:bg-[#18181B] transition-colors"
                  >
                    <td className="py-3 px-5">
                      <div className="flex items-center gap-3 min-w-[200px]">
                        {p.image ? (
                          <img
                            src={p.image}
                            alt={p.title}
                            className="w-9 h-9 rounded-sm object-cover border border-neutral-200 dark:border-[#27272A] shrink-0"
                          />
                        ) : (
                          <div className="w-9 h-9 rounded-sm bg-neutral-100 dark:bg-[#1F1F24] flex items-center justify-center shrink-0">
                            <Bookmark className="w-4 h-4 text-neutral-400" />
                          </div>
                        )}
                        <div className="min-w-0">
                          <div className="font-medium text-neutral-950 dark:text-neutral-100 truncate max-w-[260px]">
                            {p.title}
                          </div>
                          <div className="text-[11px] text-neutral-500 dark:text-neutral-400">
                            {p.category} · {formatCurrency(p.price)}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-neutral-700 dark:text-neutral-300">
                      {formatNumber(p.views)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-neutral-700 dark:text-neutral-300">
                      {formatNumber(p.addToCart)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-neutral-700 dark:text-neutral-300">
                      {formatNumber(p.saved)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums font-medium text-neutral-950 dark:text-white">
                      {formatNumber(p.orders)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-neutral-950 dark:text-white">
                      {formatCurrency(p.revenue)}
                    </td>
                    <td
                      className={`py-3 px-5 text-right font-mono tabular-nums ${
                        p.stock <= 5
                          ? "text-amber-700 dark:text-amber-400 font-semibold"
                          : "text-neutral-600 dark:text-neutral-400"
                      }`}
                    >
                      {formatNumber(p.stock)}
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-neutral-500">
                    No product telemetry recorded yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Real-Time Live Activity Stream */}
      <section className="rounded-lg border border-neutral-200 dark:border-[#27272A] bg-white dark:bg-[#121214] overflow-hidden">
        <div className="px-5 py-4 border-b border-neutral-200 dark:border-[#27272A] flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <Activity className="w-4 h-4 text-neutral-600 dark:text-neutral-400" />
              <h2 className="text-base font-semibold text-neutral-950 dark:text-white">
                Real-Time Storefront Event Feed
              </h2>
            </div>
            <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
              Every click, view, cart addition, saved piece, search, and payment recorded permanently in the database
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Input
              value={feedQuery}
              onChange={(e) => setFeedQuery(e.target.value)}
              placeholder="Filter events, paths, products..."
              className="h-8 w-52 text-xs bg-neutral-50 dark:bg-[#0D0D0F] border-neutral-200 dark:border-[#27272A]"
            />
            <div className="flex flex-wrap gap-1">
              {FEED_FILTERS.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setFeedFilter(f.id)}
                  className={`px-2.5 py-1 text-xs rounded-sm transition-colors cursor-pointer ${
                    feedFilter === f.id
                      ? "bg-neutral-950 dark:bg-neutral-100 text-white dark:text-neutral-950 font-medium"
                      : "text-neutral-600 dark:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-[#1F1F24]"
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="overflow-x-auto max-h-[420px] overflow-y-auto">
          <table className="w-full text-left border-collapse">
            <thead className="sticky top-0 bg-neutral-50 dark:bg-[#0F0F11] border-b border-neutral-200 dark:border-[#27272A] text-[11px] uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
              <tr>
                <th className="py-2.5 px-5 font-medium">Event</th>
                <th className="py-2.5 px-4 font-medium">Details / Product</th>
                <th className="py-2.5 px-4 font-medium">Path</th>
                <th className="py-2.5 px-4 font-medium">Device</th>
                <th className="py-2.5 px-4 font-medium text-right">Value</th>
                <th className="py-2.5 px-5 font-medium text-right">Time</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100 dark:divide-[#1F1F24] text-xs">
              {filteredLiveEvents.length > 0 ? (
                filteredLiveEvents.map((ev) => (
                  <tr
                    key={ev.id}
                    className="hover:bg-neutral-50 dark:hover:bg-[#18181B] transition-colors"
                  >
                    <td className="py-2.5 px-5 whitespace-nowrap">
                      <span className={`font-semibold ${getEventAccentClass(ev.eventType)}`}>
                        {formatEventTypeLabel(ev.eventType)}
                      </span>
                    </td>
                    <td className="py-2.5 px-4 max-w-[280px] truncate text-neutral-900 dark:text-neutral-100">
                      {ev.productTitle || ev.label || ev.paymentMethod || "—"}
                    </td>
                    <td className="py-2.5 px-4 font-mono text-[11px] text-neutral-500 dark:text-neutral-400 max-w-[180px] truncate">
                      {ev.path || "/"}
                    </td>
                    <td className="py-2.5 px-4 capitalize text-neutral-600 dark:text-neutral-400">
                      {ev.deviceType || "desktop"}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums text-neutral-900 dark:text-neutral-100">
                      {ev.value > 0 ? formatCurrency(ev.value) : "—"}
                    </td>
                    <td className="py-2.5 px-5 text-right font-mono tabular-nums text-neutral-500 dark:text-neutral-400 whitespace-nowrap">
                      {formatRelativeTime(ev.createdAt)}
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-neutral-500">
                    <div className="flex flex-col items-center gap-1.5">
                      <Eye className="w-5 h-5 text-neutral-400" />
                      <span>
                        No matching storefront events yet. Browse the shop, click items, save to wishlist, or add to cart to watch events stream live here.
                      </span>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

export default AdminAnalytics;
