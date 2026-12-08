import { GoogleGenAI, Type } from "@google/genai";

const MODEL_NAME = "gemini-4-hydrogen";

function getAiClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || !String(apiKey).trim()) {
    const err = new Error(
      "GEMINI_API_KEY is not configured on the server. Configure it in environment secrets to enable AI analytics."
    );
    err.statusCode = 503;
    throw err;
  }

  return new GoogleGenAI({
    apiKey: String(apiKey).trim(),
    httpOptions: {
      headers: { "User-Agent": "aistudio-build" },
    },
  });
}

function buildCompactMetricsContext(overview) {
  return {
    range: overview?.range || "30d",
    generatedAt: overview?.generatedAt,
    summary: overview?.summary || {},
    funnel: overview?.funnel || [],
    paymentBreakdown: overview?.paymentBreakdown || {},
    orderStatusBreakdown: overview?.orderStatusBreakdown || [],
    deviceBreakdown: overview?.deviceBreakdown || [],
    topProducts: (overview?.topProducts || []).slice(0, 8).map((p) => ({
      title: p.title,
      category: p.category,
      views: p.views,
      addToCart: p.addToCart,
      saved: p.saved,
      orders: p.orders,
      revenue: p.revenue,
      stock: p.stock,
    })),
    topPages: (overview?.topPages || []).slice(0, 6),
    topClicks: (overview?.topClicks || []).slice(0, 8),
    topSearches: (overview?.topSearches || []).slice(0, 8),
    recentTrend: (overview?.timeSeries || []).slice(-14),
  };
}

export async function generateAnalyticsInsights(overview) {
  const ai = getAiClient();
  const compact = buildCompactMetricsContext(overview);

  const prompt = [
    "You are a senior e-commerce growth and conversion analyst auditing live database telemetry for DAYLIGHT Atelier, a fashion e-commerce storefront.",
    "Analyze ONLY the real metrics provided in the JSON payload below. Never invent numbers, products, or trends that are not present in the data.",
    "If traffic or order volume is still early-stage or low, explicitly note that and give concrete, practical actions tailored to the observed baseline.",
    "Currency values are in INR (₹) unless noted otherwise.",
    "",
    "REAL STOREFRONT TELEMETRY & COMMERCE DATA:",
    JSON.stringify(compact, null, 2),
  ].join("\n");

  const response = await ai.models.generateContent({
    model: MODEL_NAME,
    contents: prompt,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          executiveSummary: {
            type: Type.STRING,
            description: "2-3 concise sentences summarizing overall store performance using exact numbers from the data.",
          },
          healthStatus: {
            type: Type.STRING,
            enum: ["strong", "steady", "needs_attention", "early_stage"],
            description: "Overall performance health classification based strictly on observed metrics.",
          },
          keyFindings: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                title: { type: Type.STRING },
                metric: { type: Type.STRING },
                detail: { type: Type.STRING },
                sentiment: {
                  type: Type.STRING,
                  enum: ["positive", "neutral", "warning"],
                },
              },
              required: ["title", "metric", "detail", "sentiment"],
            },
          },
          funnelBottlenecks: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                stage: { type: Type.STRING },
                dropOffNote: { type: Type.STRING },
                diagnosis: { type: Type.STRING },
                fix: { type: Type.STRING },
              },
              required: ["stage", "dropOffNote", "diagnosis", "fix"],
            },
          },
          recommendations: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                priority: {
                  type: Type.STRING,
                  enum: ["high", "medium", "low"],
                },
                area: { type: Type.STRING },
                action: { type: Type.STRING },
                expectedImpact: { type: Type.STRING },
              },
              required: ["priority", "area", "action", "expectedImpact"],
            },
          },
        },
        required: [
          "executiveSummary",
          "healthStatus",
          "keyFindings",
          "funnelBottlenecks",
          "recommendations",
        ],
      },
    },
  });

  const text = response?.text;
  if (!text) {
    throw new Error("AI model returned an empty analytics response.");
  }

  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch (parseErr) {
    throw new Error("Failed to parse structured AI analytics output.");
  }

  return {
    ...parsed,
    model: MODEL_NAME,
    range: compact.range,
    generatedAt: new Date().toISOString(),
  };
}

export async function askAnalyticsAssistant(overview, question) {
  const cleanQuestion = String(question || "").trim().slice(0, 600);
  if (!cleanQuestion) {
    const err = new Error("Please enter a question about your site performance.");
    err.statusCode = 400;
    throw err;
  }

  const ai = getAiClient();
  const compact = buildCompactMetricsContext(overview);

  const prompt = [
    "You are an embedded e-commerce analytics specialist for DAYLIGHT Atelier.",
    "Answer the store administrator's question directly and concisely using ONLY the real database metrics provided below.",
    "Cite specific numbers, product names, payment statuses, or funnel counts from the payload whenever relevant. Never fabricate figures.",
    "",
    "ADMIN QUESTION:",
    cleanQuestion,
    "",
    "LIVE DATABASE METRICS:",
    JSON.stringify(compact, null, 2),
  ].join("\n");

  const response = await ai.models.generateContent({
    model: MODEL_NAME,
    contents: prompt,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          answer: {
            type: Type.STRING,
            description: "Direct, actionable answer grounded strictly in the store's real metrics (3-6 sentences).",
          },
          highlights: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: "2-4 short data-backed bullet takeaways.",
          },
          suggestedFollowUps: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: "2-3 concise follow-up questions the admin can ask next.",
          },
        },
        required: ["answer", "highlights", "suggestedFollowUps"],
      },
    },
  });

  const text = response?.text;
  if (!text) {
    throw new Error("AI analyst returned an empty response.");
  }

  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch (_) {
    parsed = {
      answer: text,
      highlights: [],
      suggestedFollowUps: [],
    };
  }

  return {
    question: cleanQuestion,
    answer: parsed.answer || "",
    highlights: Array.isArray(parsed.highlights) ? parsed.highlights : [],
    suggestedFollowUps: Array.isArray(parsed.suggestedFollowUps)
      ? parsed.suggestedFollowUps
      : [],
    model: MODEL_NAME,
    range: compact.range,
    generatedAt: new Date().toISOString(),
  };
}
