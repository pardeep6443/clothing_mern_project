import dotenv from "dotenv";
import fs from "fs";

// Load .env without overwriting platform environment secrets (Settings -> Secrets take precedence)
dotenv.config();

import express from "express";
import mongoose from "mongoose";
import cookieParser from "cookie-parser";
import cors from "cors";
import path from "path";
import { fileURLToPath } from "url";
import jwt from "jsonwebtoken";
import bcrypt from "bcryptjs";
import { v2 as cloudinary } from "cloudinary";
import multer from "multer";
import Razorpay from "razorpay";
import crypto from "crypto";
import {
  sendOrderConfirmationEmail,
  getSentEmailsList,
  generateOrderConfirmationHtml,
  getClientInbox,
  getSmtpConfig,
  updateSmtpConfig,
  verifySmtpConnection,
  sendTestEmail,
} from "./server/helpers/email-service.mjs";
import {
  generateAnalyticsInsights,
  askAnalyticsAssistant,
} from "./server/helpers/analytics-ai.mjs";

const __filename = fileURLToPath(import.meta.url);

const __dirname = path.dirname(__filename);

// Ensure variables from .env.example are loaded if not in process.env
if (fs.existsSync(path.resolve(__dirname, ".env.example"))) {
  try {
    const exampleConfig = dotenv.parse(fs.readFileSync(path.resolve(__dirname, ".env.example")));
    for (const key in exampleConfig) {
      if (!process.env[key]) {
        process.env[key] = exampleConfig[key];
      }
    }
  } catch (e) {
    console.error("Error reading .env.example:", e);
  }
}

const app = express();
app.set("trust proxy", 1);
// Port 3000 is required by the infrastructure
const portArgIndex = process.argv.indexOf("--port");
const argPort = portArgIndex !== -1 && process.argv[portArgIndex + 1] ? parseInt(process.argv[portArgIndex + 1], 10) : null;
const PORT = argPort || (process.env.PORT ? parseInt(process.env.PORT, 10) : 3000);
const JWT_SECRET = process.env.JWT_SECRET || "CLIENT_SECRET_KEY";

// Cloudinary Configuration
if (process.env.CLOUDINARY_CLOUD_NAME && process.env.CLOUDINARY_API_KEY && process.env.CLOUDINARY_API_SECRET) {
  cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
  });
  console.log("Cloudinary configured with cloud name:", process.env.CLOUDINARY_CLOUD_NAME);
}

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 50 * 1024 * 1024 }, // 50MB for model videos / audio beats
});

// --- MONGOOSE SCHEMAS & MODELS ---
const CategorySchema = new mongoose.Schema(
  {
    name: { type: String, required: true, unique: true, trim: true },
    slug: { type: String, trim: true },
  },
  { timestamps: true }
);

const ProductSchema = new mongoose.Schema(
  {
    productCode: {
      type: String,
      unique: true,
      sparse: true,
      trim: true,
      uppercase: true,
    },
    qrSerial: {
      type: String,
      default: "",
      trim: true,
    },
    image: mongoose.Schema.Types.Mixed,
    images: {
      type: [String],
      default: [],
    },
    title: { type: String, required: true },
    description: String,
    category: mongoose.Schema.Types.Mixed,
    categories: {
      type: [String],
      default: [],
    },
    brand: String,
    price: Number,
    salePrice: Number,
    totalStock: Number,
    averageReview: Number,
    sizes: {
      type: [String],
      default: ["XS", "S", "M", "L", "XL", "XXL"],
    },
    isPreOrder: {
      type: Boolean,
      default: false,
    },
    preOrderReleaseDate: {
      type: String,
      default: "",
    },
    // Persistent Runway Model Video & Background Beat Experience fields
    runwayVideoUrl: {
      type: String,
      default: "",
      trim: true,
    },
    runwayBeatStyle: {
      type: String,
      enum: ["none", "paris", "noir", "ambient", "lofi"],
      default: "none",
    },
    runwayBeatBpm: {
      type: Number,
      default: 120,
    },
    runwayAudioUrl: {
      type: String,
      default: "",
      trim: true,
    },
    modelHeight: {
      type: String,
      default: '182 cm (5\'11.5")',
      trim: true,
    },
    modelWearingSize: {
      type: String,
      default: "M",
      trim: true,
    },
    fabricNotes: {
      type: String,
      default: "100% GOTS Pure Cotton • 380 GSM",
      trim: true,
    },
  },
  { timestamps: true }
);

const UserSchema = new mongoose.Schema(
  {
    userName: { type: String, required: true },
    email: { type: String, required: true, unique: true },
    password: { type: String, required: true },
    role: { type: String, default: "user" },
  },
  { timestamps: true }
);

const AddressSchema = new mongoose.Schema(
  {
    userId: String,
    address: String,
    city: String,
    pincode: String,
    phone: String,
    notes: String,
  },
  { timestamps: true }
);

const CartSchema = new mongoose.Schema(
  {
    userId: { type: String, required: true },
    items: [
      {
        productId: { type: mongoose.Schema.Types.Mixed, ref: "Product", required: true },
        size: { type: String, default: "M" },
        quantity: { type: Number, required: true, min: 1 },
      },
    ],
  },
  { timestamps: true }
);

const OrderSchema = new mongoose.Schema(
  {
    userId: String,
    cartId: String,
    cartItems: [
      {
        productId: String,
        productCode: {
          type: String,
          default: "",
        },
        title: String,
        image: mongoose.Schema.Types.Mixed,
        price: mongoose.Schema.Types.Mixed,
        quantity: Number,
        size: {
          type: String,
          default: "M",
        },
        isPreOrder: {
          type: Boolean,
          default: false,
        },
        preOrderReleaseDate: {
          type: String,
          default: "",
        },
      },
    ],
    addressInfo: {
      addressId: String,
      address: String,
      city: String,
      pincode: String,
      phone: String,
      notes: String,
    },
    orderStatus: { type: String, default: "pending" },
    payment_mode: { type: String, default: "Razorpay" },
    paymentMethod: { type: String, default: "Razorpay" },
    payment_status: { type: String, default: "pending" },
    paymentStatus: { type: String, default: "pending" },
    totalAmount: Number,
    subtotalAmount: Number,
    discountAmount: { type: Number, default: 0 },
    couponCode: { type: String, default: "" },
    couponApplied: { type: Boolean, default: false },
    orderDate: { type: Date, default: Date.now },
    orderUpdateDate: { type: Date, default: Date.now },
    paymentId: String,
    payerId: String,
    razorpay_order_id: String,
    razorpay_payment_id: String,
    razorpay_signature: String,
    customerEmail: { type: String, default: "" },
    customerName: { type: String, default: "" },
    emailSent: { type: Boolean, default: false },
    emailSentAt: { type: Date, default: null },
  },
  { timestamps: true }
);

const CouponSchema = new mongoose.Schema(
  {
    code: { type: String, required: true, unique: true, trim: true, uppercase: true },
    title: { type: String, default: "", trim: true },
    discountType: { type: String, enum: ["percentage", "fixed"], default: "percentage" },
    discountValue: { type: Number, required: true, min: 0 },
    minOrderAmount: { type: Number, default: 0, min: 0 },
    maxDiscountAmount: { type: Number, default: 0, min: 0 },
    usageLimit: { type: Number, default: 0, min: 0 },
    usedCount: { type: Number, default: 0 },
    expiryDate: { type: Date, default: null },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

const ReviewSchema = new mongoose.Schema(
  {
    productId: String,
    userId: String,
    userName: String,
    reviewMessage: String,
    reviewValue: Number,
  },
  { timestamps: true }
);

const FeatureSchema = new mongoose.Schema(
  {
    image: { type: String, required: true },
    theme: { type: String, enum: ["light", "dark"], default: undefined },
    device: { type: String, enum: ["desktop", "mobile"], default: "desktop" },
    focalPoint: { type: String, enum: ["top", "center", "bottom"], default: "top" },
    isActive: { type: Boolean, default: true },
    label: { type: String, default: "" },
  },
  { timestamps: true }
);

const WishlistSchema = new mongoose.Schema(
  {
    userId: { type: String, required: true, index: true },
    items: [
      {
        productId: { type: mongoose.Schema.Types.Mixed, ref: "Product", required: true },
        name: String,
        price: Number,
        salePrice: Number,
        image: mongoose.Schema.Types.Mixed,
        category: String,
        brand: String,
        totalStock: Number,
      },
    ],
  },
  { timestamps: true }
);

const AnalyticsEventSchema = new mongoose.Schema(
  {
    eventType: {
      type: String,
      required: true,
      index: true,
      enum: [
        "page_view",
        "click",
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
        "order_completed",
        "runway_view",
        "coupon_applied",
      ],
    },
    path: { type: String, default: "", trim: true },
    label: { type: String, default: "", trim: true },
    elementTag: { type: String, default: "", trim: true },
    productId: { type: String, default: "", index: true, trim: true },
    productTitle: { type: String, default: "", trim: true },
    category: { type: String, default: "", trim: true },
    value: { type: Number, default: 0 },
    quantity: { type: Number, default: 1 },
    currency: { type: String, default: "INR", trim: true },
    paymentMethod: { type: String, default: "", trim: true },
    orderId: { type: String, default: "", trim: true },
    userId: { type: String, default: "", trim: true },
    userEmail: { type: String, default: "", trim: true },
    sessionId: { type: String, default: "", index: true, trim: true },
    deviceType: {
      type: String,
      enum: ["desktop", "mobile", "tablet"],
      default: "desktop",
    },
    referrer: { type: String, default: "", trim: true },
    source: { type: String, enum: ["client", "server"], default: "client" },
    meta: { type: mongoose.Schema.Types.Mixed, default: {} },
  },
  { timestamps: true }
);
AnalyticsEventSchema.index({ createdAt: -1, eventType: 1 });

const Category = mongoose.models.Category || mongoose.model("Category", CategorySchema);
const Product = mongoose.models.Product || mongoose.model("Product", ProductSchema);
const User = mongoose.models.User || mongoose.model("User", UserSchema);
const Address = mongoose.models.Address || mongoose.model("Address", AddressSchema);
const Cart = mongoose.models.Cart || mongoose.model("Cart", CartSchema);
const Order = mongoose.models.Order || mongoose.model("Order", OrderSchema);
const Review = mongoose.models.ProductReview || mongoose.model("ProductReview", ReviewSchema);
const Feature = mongoose.models.Feature || mongoose.model("Feature", FeatureSchema);
const Wishlist = mongoose.models.Wishlist || mongoose.model("Wishlist", WishlistSchema);
const Coupon = mongoose.models.Coupon || mongoose.model("Coupon", CouponSchema);
const AnalyticsEvent =
  mongoose.models.AnalyticsEvent || mongoose.model("AnalyticsEvent", AnalyticsEventSchema);

// In-Memory Backup Data Store
let isMongoConnected = false;

const initialProducts = [
  {
    _id: "prod_1",
    image: "https://images.unsplash.com/photo-1551028719-00167b16eac5?auto=format&fit=crop&w=800&q=80",
    images: [
      "https://images.unsplash.com/photo-1551028719-00167b16eac5?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1520975916090-3105956dac38?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1521223890158-f9f7c3d5d504?auto=format&fit=crop&w=800&q=80",
    ],
    title: "Urban Minimalist Leather Jacket",
    description: "Premium handcrafted faux-leather biker jacket with matte black hardware and tailored modern fit.",
    category: "men",
    brand: "zara",
    price: 189,
    salePrice: 149,
    totalStock: 25,
    averageReview: 4.8,
    sizes: ["XS", "S", "M", "L", "XL", "XXL"],
    createdAt: new Date(),
  },
  {
    _id: "prod_2",
    image: "https://images.unsplash.com/photo-1509631179647-0177331693ae?auto=format&fit=crop&w=800&q=80",
    images: [
      "https://images.unsplash.com/photo-1509631179647-0177331693ae?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1539109136881-3be0616acf4b?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1490481651871-ab68de25d43d?auto=format&fit=crop&w=800&q=80",
    ],
    title: "Silk Blend Tailored Trench Coat",
    description: "Flowing double-breasted trench silhouette featuring relaxed shoulders and water-resistant finish.",
    category: "women",
    brand: "h&m",
    price: 220,
    salePrice: 175,
    totalStock: 18,
    averageReview: 4.9,
    sizes: ["XS", "S", "M", "L", "XL"],
    isPreOrder: true,
    preOrderReleaseDate: "November 15, 2026",
    createdAt: new Date(),
  },
  {
    _id: "prod_3",
    image: "https://images.unsplash.com/photo-1556905055-8f358a7a47b2?auto=format&fit=crop&w=800&q=80",
    images: [
      "https://images.unsplash.com/photo-1556905055-8f358a7a47b2?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1595950653106-6c9ebd614d3a?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1600185365926-3a2ce3cdb9eb?auto=format&fit=crop&w=800&q=80",
    ],
    title: "Retro Street Runner Sneakers",
    description: "Sculpted lightweight performance sole with vintage suede overlays and padded collar support.",
    category: "footwear",
    brand: "nike",
    price: 145,
    salePrice: 120,
    totalStock: 30,
    averageReview: 4.7,
    sizes: ["EU 39", "EU 40", "EU 41", "EU 42", "EU 43", "EU 44"],
    createdAt: new Date(),
  },
  {
    _id: "prod_4",
    image: "https://images.unsplash.com/photo-1576995853123-5a10305d93c0?auto=format&fit=crop&w=800&q=80",
    images: [
      "https://images.unsplash.com/photo-1576995853123-5a10305d93c0?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1544441893-675973e31985?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1601924994987-69e26d50dc26?auto=format&fit=crop&w=800&q=80",
    ],
    title: "Vintage Washed Denim Jacket",
    description: "Classic rugged denim silhouette with subtle stonewash fading, copper buttons, and relaxed fit.",
    category: "men",
    brand: "levi",
    price: 129,
    salePrice: 99,
    totalStock: 40,
    averageReview: 4.6,
    sizes: ["S", "M", "L", "XL", "XXL"],
    createdAt: new Date(),
  },
  {
    _id: "prod_5",
    image: "https://images.unsplash.com/photo-1515886657613-9f3515b0c78f?auto=format&fit=crop&w=800&q=80",
    images: [
      "https://images.unsplash.com/photo-1515886657613-9f3515b0c78f?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1583743814966-8936f5b7be1a?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1434389677669-e08b4cac3105?auto=format&fit=crop&w=800&q=80",
    ],
    title: "Oversized Knit Ribbed Sweater",
    description: "Ultra-soft alpaca blend chunky knit sweater with dropped shoulders and ribbed crew neck.",
    category: "women",
    brand: "zara",
    price: 89,
    salePrice: 69,
    totalStock: 22,
    averageReview: 4.9,
    sizes: ["XS", "S", "M", "L"],
    createdAt: new Date(),
  },
  {
    _id: "prod_6",
    image: "https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&w=800&q=80",
    images: [
      "https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1514989940723-e8e51635b782?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1584735935682-2f2b69dff9d2?auto=format&fit=crop&w=800&q=80",
    ],
    title: "Air Velocity Athletics Red",
    description: "High-traction cushioned running shoes engineered with responsive air cushioning.",
    category: "footwear",
    brand: "nike",
    price: 160,
    salePrice: 135,
    totalStock: 15,
    averageReview: 4.8,
    sizes: ["EU 40", "EU 41", "EU 42", "EU 43", "EU 44"],
    createdAt: new Date(),
  },
  {
    _id: "prod_7",
    image: "https://images.unsplash.com/photo-1553062407-98eeb64c6a62?auto=format&fit=crop&w=800&q=80",
    images: [
      "https://images.unsplash.com/photo-1553062407-98eeb64c6a62?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1622560480605-d83c853bc5c3?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1546938576-6e6a64f317cc?auto=format&fit=crop&w=800&q=80",
    ],
    title: "Canvas Everyday Explorer Backpack",
    description: "Durable waterproof canvas travel pack with padded 16-inch laptop compartment and leather accents.",
    category: "accessories",
    brand: "puma",
    price: 75,
    salePrice: 59,
    totalStock: 50,
    averageReview: 4.7,
    sizes: ["ONE SIZE"],
    createdAt: new Date(),
  },
  {
    _id: "prod_8",
    image: "https://images.unsplash.com/photo-1519722417352-7d6959729417?auto=format&fit=crop&w=800&q=80",
    images: [
      "https://images.unsplash.com/photo-1519722417352-7d6959729417?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1503342217505-b0a15ec3261c?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1521572267360-ee0c2909d518?auto=format&fit=crop&w=800&q=80",
    ],
    title: "Classic Graphic Crewneck Tee",
    description: "100% organic heavyweight cotton tee with minimal chest branding and relaxed unisex drape.",
    category: "men",
    brand: "adidas",
    price: 45,
    salePrice: 35,
    totalStock: 60,
    averageReview: 4.5,
    sizes: ["XS", "S", "M", "L", "XL", "XXL"],
    createdAt: new Date(),
  },
  {
    _id: "prod_9",
    image: "https://images.unsplash.com/photo-1622290291468-a28f7a7dc6a8?auto=format&fit=crop&w=800&q=80",
    images: [
      "https://images.unsplash.com/photo-1622290291468-a28f7a7dc6a8?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1519238263530-99bdd11df2ea?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1508873696983-2df5293cb32f?auto=format&fit=crop&w=800&q=80",
    ],
    title: "Kids Cozy Fleece Pullover",
    description: "Warm, durable, and super comfortable fleece sweater designed for active all-day wear.",
    category: "kids",
    brand: "h&m",
    price: 39,
    salePrice: 29,
    totalStock: 35,
    averageReview: 4.9,
    sizes: ["XS", "S", "M", "L"],
    createdAt: new Date(),
  },
];

const initialFeatures = [
  {
    _id: "feat_1",
    image: "https://images.unsplash.com/photo-1483985988355-763728e1935b?auto=format&fit=crop&w=1600&q=80",
  },
  {
    _id: "feat_2",
    image: "https://images.unsplash.com/photo-1490481651871-ab68de25d43d?auto=format&fit=crop&w=1600&q=80",
  },
  {
    _id: "feat_3",
    image: "https://images.unsplash.com/photo-1445205170230-053b83016050?auto=format&fit=crop&w=1600&q=80",
  },
];

const initialCoupons = [
  {
    _id: "coup_1",
    code: "WELCOME10",
    title: "Welcome New Shopper Discount",
    discountType: "percentage",
    discountValue: 10,
    minOrderAmount: 50,
    maxDiscountAmount: 30,
    usageLimit: 500,
    usedCount: 0,
    expiryDate: new Date(Date.now() + 86400000 * 90),
    isActive: true,
  },
  {
    _id: "coup_2",
    code: "SAVE20",
    title: "Seasonal Celebration 20% Off",
    discountType: "percentage",
    discountValue: 20,
    minOrderAmount: 100,
    maxDiscountAmount: 50,
    usageLimit: 250,
    usedCount: 0,
    expiryDate: new Date(Date.now() + 86400000 * 60),
    isActive: true,
  },
  {
    _id: "coup_3",
    code: "FLAT15",
    title: "Flat ₹15 Instant Rebate",
    discountType: "fixed",
    discountValue: 15,
    minOrderAmount: 75,
    maxDiscountAmount: 15,
    usageLimit: 100,
    usedCount: 0,
    expiryDate: new Date(Date.now() + 86400000 * 45),
    isActive: true,
  },
];

const db = {
  users: [
    {
      _id: "user_admin",
      userName: "admin",
      email: "admin@store.com",
      password: bcrypt.hashSync("admin123", 10),
      role: "admin",
    },
    {
      _id: "user_shopper",
      userName: "shopper",
      email: "user@store.com",
      password: bcrypt.hashSync("user123", 10),
      role: "user",
    },
  ],
  products: [...initialProducts],
  categories: [
    { _id: "cat_1", id: "cat_1", name: "Couture", slug: "couture" },
    { _id: "cat_2", id: "cat_2", name: "Ready-To-Wear", slug: "ready-to-wear" },
    { _id: "cat_3", id: "cat_3", name: "Outerwear", slug: "outerwear" },
    { _id: "cat_4", id: "cat_4", name: "Accessories", slug: "accessories" },
    { _id: "cat_5", id: "cat_5", name: "Footwear", slug: "footwear" },
  ],
  cart: {},
  wishlist: {},
  analyticsEvents: [],
  addresses: [
    {
      _id: "addr_1",
      userId: "user_shopper",
      address: "742 Evergreen Terrace",
      city: "Springfield",
      pincode: "97477",
      phone: "+1 555-0199",
      notes: "Leave by the front porch",
    },
  ],
  orders: [
    {
      _id: "ord_1001",
      userId: "user_shopper",
      cartItems: [
        {
          productId: "prod_1",
          title: "Urban Minimalist Leather Jacket",
          image: "https://images.unsplash.com/photo-1551028719-00167b16eac5?auto=format&fit=crop&w=800&q=80",
          price: 149,
          quantity: 1,
          size: "L",
        },
      ],
      addressInfo: {
        addressId: "addr_1",
        address: "742 Evergreen Terrace",
        city: "Springfield",
        pincode: "97477",
        phone: "+1 555-0199",
        notes: "Leave by the front porch",
      },
      orderStatus: "delivered",
      payment_mode: "Razorpay",
      paymentMethod: "Razorpay",
      payment_status: "Paid via Razorpay",
      paymentStatus: "Paid via Razorpay",
      totalAmount: 149,
      orderDate: new Date(Date.now() - 86400000 * 2),
      orderUpdateDate: new Date(),
      paymentId: "PAYID-DEMO-12345",
      payerId: "PAYER-DEMO-67890",
    },
  ],
  reviews: [
    {
      _id: "rev_1",
      productId: "prod_1",
      userId: "user_shopper",
      userName: "shopper",
      reviewMessage: "Incredible quality! The leather looks and feels authentic, and the tailoring is sharp.",
      reviewValue: 5,
      createdAt: new Date(),
    },
  ],
  features: [...initialFeatures],
  coupons: [...initialCoupons],
};

// Connect to MongoDB
async function connectMongoDB() {
  const mongoURI = process.env.MONGO_URL;
  if (!mongoURI) {
    console.log("No MONGO_URL configured. Running with in-memory database store.");
    return;
  }

  try {
    console.log("Connecting to MongoDB Atlas...");
    await mongoose.connect(mongoURI, {
      serverSelectionTimeoutMS: 8000,
    });
    isMongoConnected = true;
    console.log("Successfully connected to MongoDB!");

    // Log product count
    const productCount = await Product.countDocuments();
    console.log(`MongoDB connected! Total products in database: ${productCount}`);

    // If MongoDB is completely fresh and empty, seed initial sample data
    if (productCount === 0) {
      console.log("Seeding initial products into MongoDB database...");
      await Product.insertMany(
        initialProducts.map((p) => {
          const { _id, ...rest } = p;
          return rest;
        })
      );
      console.log("Initial products seeded successfully.");
    }

    // Ensure all existing products contain XXL in their sizes array
    try {
      await Product.updateMany(
        { sizes: { $exists: true, $nin: ["XXL"] } },
        { $push: { sizes: "XXL" } }
      );
      console.log("Verified all products include size XXL.");
    } catch (sizeMigrateErr) {
      console.warn("Product sizes XXL migration notice:", sizeMigrateErr.message);
    }

    // Seed initial coupons if none exist in MongoDB
    try {
      const couponCount = await Coupon.countDocuments();
      if (couponCount === 0) {
        console.log("Seeding initial active coupons into MongoDB database...");
        await Coupon.insertMany(
          initialCoupons.map((c) => {
            const { _id, ...rest } = c;
            return rest;
          })
        );
        console.log("Initial active coupons seeded successfully into MongoDB.");
      }
    } catch (couponSeedErr) {
      console.warn("Coupon initial seeding notice:", couponSeedErr.message);
    }

    // Execute schema migration in MongoDB: Ensure all products have sizes array and images array
    try {
      console.log("Executing MongoDB database update for sizes and images schema...");
      const missingSizesRes = await Product.updateMany(
        {
          $or: [
            { sizes: { $exists: false } },
            { sizes: { $size: 0 } },
            { sizes: null },
            { sizes: [] },
          ],
        },
        {
          $set: { sizes: ["XS", "S", "M", "L", "XL"] },
        }
      );
      if (missingSizesRes?.modifiedCount > 0) {
        console.log(`MongoDB updated ${missingSizesRes.modifiedCount} existing products with default sizes.`);
      }

      // Upgrade products with missing images, fixed productCode, and qrSerial
      const allDbProducts = await Product.find({}).sort({ createdAt: 1 });
      const usedCodes = new Set(
        allDbProducts
          .map((p) => (p.productCode ? String(p.productCode).trim().toUpperCase() : ""))
          .filter(Boolean)
      );
      let nextSeq = 1001;
      for (const p of allDbProducts) {
        let changed = false;
        if (!p.images || !Array.isArray(p.images) || p.images.length === 0) {
          const foundInitial = initialProducts.find(ip => ip.title === p.title);
          if (foundInitial && foundInitial.images && foundInitial.images.length > 0) {
            p.images = foundInitial.images;
            p.image = foundInitial.images[0];
            changed = true;
          } else if (p.image) {
            p.images = Array.isArray(p.image) ? p.image : [p.image];
            changed = true;
          }
        }
        if (!p.productCode || !String(p.productCode).trim()) {
          while (usedCodes.has(`DL-${nextSeq}`)) {
            nextSeq++;
          }
          p.productCode = `DL-${nextSeq}`;
          usedCodes.add(p.productCode);
          nextSeq++;
          changed = true;
        }
        if (!p.qrSerial || !String(p.qrSerial).trim()) {
          p.qrSerial = buildQrSerial(p.productCode, p._id?.toString());
          changed = true;
        }
        if (!p.runwayBeatStyle) {
          p.runwayBeatStyle = "none";
          changed = true;
        }
        if (!p.runwayBeatBpm) {
          p.runwayBeatBpm = 120;
          changed = true;
        }
        if (changed) {
          p.markModified("images");
          await p.save();
        }
      }

      // Build map of productId -> productCode for backfilling orders
      const productCodeById = new Map();
      for (const p of allDbProducts) {
        if (p._id && p.productCode) {
          productCodeById.set(p._id.toString(), p.productCode);
        }
      }

      // Ensure orders have default size "M" and fixed productCode on every cartItem
      const ordersToSync = await Order.find({
        $or: [
          { "cartItems.size": { $exists: false } },
          { "cartItems.productCode": { $exists: false } },
          { "cartItems.productCode": "" },
        ],
      });
      for (const ord of ordersToSync) {
        let changed = false;
        if (Array.isArray(ord.cartItems)) {
          ord.cartItems.forEach((ci) => {
            if (!ci.size) {
              ci.size = "M";
              changed = true;
            }
            if (!ci.productCode && ci.productId) {
              const matchedCode = productCodeById.get(String(ci.productId));
              if (matchedCode) {
                ci.productCode = matchedCode;
                changed = true;
              }
            }
          });
        }
        if (changed) {
          ord.markModified("cartItems");
          await ord.save();
        }
      }
      console.log("MongoDB fixed product IDs, sizes, and images synchronization complete!");
    } catch (migErr) {
      console.error("Migration error updating MongoDB:", migErr);
    }
  } catch (err) {
    console.warn("MongoDB connection failed, operating in memory-fallback mode:", err.message);
    isMongoConnected = false;
  }
}

// --- FIXED PRODUCT ID & EXPERIENCE HELPERS ---
const VALID_BEAT_STYLES = ["none", "paris", "noir", "ambient", "lofi"];

function sanitizeProductCode(raw) {
  if (!raw || typeof raw !== "string") return "";
  return raw
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9-_]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 32);
}

function buildQrSerial(productCode, fallbackId = "") {
  const cleanCode = sanitizeProductCode(productCode) || String(fallbackId || "0000").slice(-6).toUpperCase();
  return `DAYLIGHT-ATELIER-${cleanCode}`;
}

async function generateUniqueProductCode(preferredCode = "") {
  const cleaned = sanitizeProductCode(preferredCode);
  if (cleaned) {
    if (isMongoConnected) {
      const exists = await Product.findOne({ productCode: cleaned });
      if (exists) {
        const err = new Error(`Fixed Product ID "${cleaned}" is already assigned to another product.`);
        err.statusCode = 409;
        throw err;
      }
    } else {
      const exists = db.products.find(
        (p) => sanitizeProductCode(p.productCode) === cleaned
      );
      if (exists) {
        const err = new Error(`Fixed Product ID "${cleaned}" is already assigned to another product.`);
        err.statusCode = 409;
        throw err;
      }
    }
    return cleaned;
  }

  // Auto-generate next sequential DL-XXXX fixed product ID
  let usedCodes = new Set();
  if (isMongoConnected) {
    const existing = await Product.find({}, { productCode: 1 }).lean();
    existing.forEach((p) => {
      if (p.productCode) usedCodes.add(String(p.productCode).toUpperCase());
    });
  } else {
    db.products.forEach((p) => {
      if (p.productCode) usedCodes.add(String(p.productCode).toUpperCase());
    });
  }

  let seq = 1001;
  while (usedCodes.has(`DL-${seq}`)) {
    seq++;
  }
  return `DL-${seq}`;
}

async function findProductByIdentifier(identifier) {
  if (!identifier) return null;
  const raw = String(identifier).trim();
  if (!raw) return null;
  const upperCode = sanitizeProductCode(raw);

  if (isMongoConnected) {
    // 1. Try exact fixed productCode match (case-insensitive via uppercase)
    if (upperCode) {
      const byCode = await Product.findOne({ productCode: upperCode });
      if (byCode) return byCode;
    }
    // 2. Try MongoDB ObjectId match
    if (mongoose.Types.ObjectId.isValid(raw)) {
      const byObjectId = await Product.findById(raw);
      if (byObjectId) return byObjectId;
    }
    // 3. Try raw _id string fallback
    try {
      const byRawId = await Product.findOne({ _id: raw });
      if (byRawId) return byRawId;
    } catch (_) {}
    return null;
  }

  return (
    db.products.find(
      (p) =>
        (upperCode && sanitizeProductCode(p.productCode) === upperCode) ||
        String(p._id) === raw ||
        String(p.id) === raw
    ) || null
  );
}

// Seed deterministic fixed productCode onto in-memory fallback products too
db.products.forEach((p, idx) => {
  if (!p.productCode) {
    p.productCode = `DL-${1001 + idx}`;
  }
  if (!p.qrSerial) {
    p.qrSerial = buildQrSerial(p.productCode, p._id);
  }
  if (!p.runwayBeatStyle) p.runwayBeatStyle = "none";
  if (!p.runwayBeatBpm) p.runwayBeatBpm = 120;
});

connectMongoDB();

// Product Helper: Formatter to ensure uniform output for client
function normalizeProduct(p) {
  if (!p) return null;
  const obj = p.toObject ? p.toObject() : { ...p };
  const rawId = obj._id ? obj._id.toString() : obj.id;
  const fixedCode =
    sanitizeProductCode(obj.productCode) ||
    `DL-${String(rawId || "0000").slice(-6).toUpperCase()}`;
  const fixedSerial =
    (obj.qrSerial && String(obj.qrSerial).trim()) || buildQrSerial(fixedCode, rawId);

  let imageList = [];
  if (Array.isArray(obj.images) && obj.images.length > 0) {
    imageList = obj.images.map(img => (typeof img === "string" ? img : img?.url)).filter(Boolean);
  } else if (Array.isArray(obj.image) && obj.image.length > 0) {
    imageList = obj.image.map(img => (typeof img === "string" ? img : img?.url)).filter(Boolean);
  } else if (typeof obj.image === "string" && obj.image) {
    imageList = [obj.image];
  } else if (obj.image && typeof obj.image === "object" && obj.image.url) {
    imageList = [obj.image.url];
  }

  const mainImage = imageList[0] || (typeof obj.image === "string" ? obj.image : "") || "https://images.unsplash.com/photo-1551028719-00167b16eac5?auto=format&fit=crop&w=800&q=80";
  if (imageList.length === 0) {
    imageList = [mainImage];
  }

  let formattedSizes = ["XS", "S", "M", "L", "XL"];
  if (Array.isArray(obj.sizes) && obj.sizes.length > 0) {
    formattedSizes = obj.sizes.map((s) => String(s).trim()).filter(Boolean);
  } else if (typeof obj.sizes === "string" && obj.sizes.trim()) {
    formattedSizes = obj.sizes.split(",").map((s) => s.trim()).filter(Boolean);
  }

  let formattedCategories = [];
  if (Array.isArray(obj.categories) && obj.categories.length > 0) {
    formattedCategories = obj.categories.map((c) => String(c).trim()).filter(Boolean);
  } else if (Array.isArray(obj.category) && obj.category.length > 0) {
    formattedCategories = obj.category.map((c) => String(c).trim()).filter(Boolean);
  } else if (typeof obj.category === "string" && obj.category.trim()) {
    formattedCategories = obj.category.split(",").map((c) => c.trim()).filter(Boolean);
  }

  const beatStyle = VALID_BEAT_STYLES.includes(obj.runwayBeatStyle)
    ? obj.runwayBeatStyle
    : "none";
  const beatBpm = Number(obj.runwayBeatBpm) >= 60 && Number(obj.runwayBeatBpm) <= 160
    ? Number(obj.runwayBeatBpm)
    : 120;

  return {
    ...obj,
    _id: rawId,
    id: rawId,
    productCode: fixedCode,
    fixedProductId: fixedCode,
    qrSerial: fixedSerial,
    experiencePath: `/experience/${fixedCode}`,
    image: mainImage,
    images: imageList,
    sizes: formattedSizes.length > 0 ? formattedSizes : ["XS", "S", "M", "L", "XL"],
    categories: formattedCategories,
    category: formattedCategories.join(", ") || (typeof obj.category === "string" ? obj.category : ""),
    isPreOrder: Boolean(obj.isPreOrder),
    preOrderReleaseDate: obj.preOrderReleaseDate || "",
    runwayVideoUrl: obj.runwayVideoUrl ? String(obj.runwayVideoUrl).trim() : "",
    runwayBeatStyle: beatStyle,
    runwayBeatBpm: beatBpm,
    runwayAudioUrl: obj.runwayAudioUrl ? String(obj.runwayAudioUrl).trim() : "",
    modelHeight: obj.modelHeight ? String(obj.modelHeight).trim() : '182 cm (5\'11.5")',
    modelWearingSize: obj.modelWearingSize ? String(obj.modelWearingSize).trim() : "M",
    fabricNotes: obj.fabricNotes ? String(obj.fabricNotes).trim() : "100% GOTS Pure Cotton • 380 GSM",
  };
}

// Middleware
app.use(
  cors({
    origin: true,
    methods: ["GET", "POST", "DELETE", "PUT"],
    allowedHeaders: ["Content-Type", "Authorization", "Cache-Control", "Expires", "Pragma", "x-analytics-session"],
    credentials: true,
  })
);
app.use(cookieParser());
app.use(express.json({ limit: "50mb" }));
app.use(express.urlencoded({ extended: true, limit: "50mb" }));

// Serve locally saved media uploads (model videos / audio tracks) if Cloudinary fallback is used
const localUploadsDir = path.resolve(__dirname, "client/public/uploads");
if (!fs.existsSync(localUploadsDir)) {
  try {
    fs.mkdirSync(localUploadsDir, { recursive: true });
  } catch (_) {}
}
app.use("/uploads", express.static(localUploadsDir));

// Helper: Extract JWT from HTTP-only cookie, Authorization Bearer header, or SSE query token
function extractAuthToken(req) {
  if (req.cookies?.token) return req.cookies.token;
  const authHeader = String(req.headers?.authorization || "");
  if (authHeader.toLowerCase().startsWith("bearer ")) {
    const bearer = authHeader.slice(7).trim();
    if (bearer) return bearer;
  }
  if (typeof req.query?.token === "string" && req.query.token.trim()) {
    return req.query.token.trim();
  }
  return null;
}

function getAuthCookieOptions(req) {
  const forwardedProto = String(req.headers?.["x-forwarded-proto"] || "").toLowerCase();
  const isHttps = Boolean(req.secure || forwardedProto.includes("https"));
  return {
    httpOnly: true,
    secure: isHttps,
    sameSite: isHttps ? "none" : "lax",
    path: "/",
    maxAge: 7 * 24 * 60 * 60 * 1000,
  };
}

// Helper: Verify Auth
const authenticateToken = (req, res, next) => {
  const token = extractAuthToken(req);
  if (!token) {
    return res.status(401).json({
      success: false,
      message: "Unauthorized user!",
    });
  }
  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    req.user = decoded;
    next();
  } catch (error) {
    return res.status(401).json({
      success: false,
      message: "Unauthorized user!",
    });
  }
};

// --- AUTH ROUTES ---
app.post("/api/auth/register", async (req, res) => {
  const { userName, email, password } = req.body;
  try {
    const cleanEmail = (email || "").toLowerCase().trim();

    if (isMongoConnected) {
      const checkUser = await User.findOne({ email: cleanEmail });
      if (checkUser) {
        return res.json({
          success: false,
          message: "User already exists with this email! Please try again",
        });
      }

      const hashPassword = await bcrypt.hash(password, 10);
      const newUser = new User({
        userName,
        email: cleanEmail,
        password: hashPassword,
        role: cleanEmail.includes("admin") ? "admin" : "user",
      });
      await newUser.save();

      return res.status(200).json({
        success: true,
        message: "Registration successful",
      });
    }

    const checkUser = db.users.find((u) => u.email.toLowerCase() === cleanEmail);
    if (checkUser) {
      return res.json({
        success: false,
        message: "User already exists with this email! Please try again",
      });
    }

    const hashPassword = await bcrypt.hash(password, 10);
    const newUser = {
      _id: "user_" + Date.now(),
      userName,
      email: cleanEmail,
      password: hashPassword,
      role: cleanEmail.includes("admin") ? "admin" : "user",
    };
    db.users.push(newUser);

    res.status(200).json({
      success: true,
      message: "Registration successful",
    });
  } catch (e) {
    res.status(500).json({ success: false, message: e.message });
  }
});

app.post("/api/auth/login", async (req, res) => {
  const { email, password } = req.body;
  try {
    const cleanEmail = (email || "").toLowerCase().trim();
    let checkUser = null;

    if (isMongoConnected) {
      checkUser = await User.findOne({ email: cleanEmail });
    } else {
      checkUser = db.users.find((u) => u.email.toLowerCase() === cleanEmail);
    }

    if (!checkUser) {
      return res.json({
        success: false,
        message: "User doesn't exist! Please register first",
      });
    }

    const checkPasswordMatch = await bcrypt.compare(password, checkUser.password);
    if (!checkPasswordMatch) {
      return res.json({
        success: false,
        message: "Incorrect password! Please try again",
      });
    }

    const userId = checkUser._id ? checkUser._id.toString() : checkUser.id;
    const token = jwt.sign(
      {
        id: userId,
        role: checkUser.role,
        email: checkUser.email,
        userName: checkUser.userName,
      },
      JWT_SECRET,
      { expiresIn: "7d" }
    );

    res.cookie("token", token, getAuthCookieOptions(req)).json({
      success: true,
      message: "Logged in successfully",
      token,
      user: {
        email: checkUser.email,
        role: checkUser.role,
        id: userId,
        userName: checkUser.userName,
      },
    });
  } catch (e) {
    res.status(500).json({ success: false, message: e.message });
  }
});

app.post("/api/auth/logout", (req, res) => {
  const opts = getAuthCookieOptions(req);
  res.clearCookie("token", {
    httpOnly: opts.httpOnly,
    secure: opts.secure,
    sameSite: opts.sameSite,
    path: opts.path,
  }).json({
    success: true,
    message: "Logged out successfully!",
  });
});

app.get("/api/auth/check-auth", authenticateToken, (req, res) => {
  const user = req.user;
  res.status(200).json({
    success: true,
    message: "Authenticated user!",
    user,
  });
});

function slugify(text) {
  return String(text || "")
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, "")
    .replace(/[\s_-]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

// Helper to ensure category is registered in categories collection
async function ensureCategoryRegistered(catInput) {
  if (!catInput) return;
  let list = [];
  if (Array.isArray(catInput)) {
    list = catInput;
  } else if (typeof catInput === "string") {
    list = catInput.split(",");
  }
  for (const item of list) {
    const trimmed = String(item || "").trim();
    if (!trimmed) continue;
    const slug = slugify(trimmed);
    try {
      if (isMongoConnected) {
        const exists = await Category.findOne({
          name: { $regex: new RegExp(`^${trimmed}$`, "i") },
        });
        if (!exists) {
          const newCat = new Category({ name: trimmed, slug });
          await newCat.save();
        }
      } else {
        const exists = db.categories.find(
          (c) => c.name.toLowerCase() === trimmed.toLowerCase()
        );
        if (!exists) {
          db.categories.push({
            _id: "cat_" + Date.now() + "_" + Math.random().toString(36).substring(2, 6),
            id: "cat_" + Date.now() + "_" + Math.random().toString(36).substring(2, 6),
            name: trimmed,
            slug,
          });
        }
      }
    } catch (err) {
      console.error("Failed to auto-register category:", err);
    }
  }
}

// --- CATEGORY ROUTES (Custom Categories) ---
const handleGetCategories = async (req, res) => {
  try {
    if (isMongoConnected) {
      let categories = await Category.find({}).sort({ createdAt: 1 });
      
      // Auto-merge any distinct categories from products
      const productCategories = await Product.distinct("category");
      const existingNames = new Set(categories.map((c) => (c.name || "").toLowerCase()));
      
      for (const catName of productCategories) {
        if (catName && !existingNames.has(catName.toLowerCase())) {
          try {
            const newCat = new Category({
              name: catName.trim(),
              slug: slugify(catName.trim()),
            });
            await newCat.save();
            categories.push(newCat);
            existingNames.add(catName.toLowerCase());
          } catch (e) {}
        }
      }

      return res.status(200).json({
        success: true,
        data: categories.map((c) => ({
          _id: c._id ? c._id.toString() : c.id,
          id: c._id ? c._id.toString() : c.id,
          name: c.name,
          slug: c.slug,
        })),
      });
    }

    // In-memory fallback
    const names = new Set(db.categories.map((c) => (c.name || "").toLowerCase()));
    for (const p of db.products) {
      if (p.category && !names.has(p.category.toLowerCase())) {
        const newCat = {
          _id: "cat_" + Date.now() + "_" + Math.random().toString(36).substring(2, 6),
          id: "cat_" + Date.now() + "_" + Math.random().toString(36).substring(2, 6),
          name: p.category.trim(),
          slug: slugify(p.category.trim()),
        };
        db.categories.push(newCat);
        names.add(p.category.toLowerCase());
      }
    }

    return res.status(200).json({
      success: true,
      data: db.categories.map((c) => ({
        _id: c._id || c.id,
        id: c._id || c.id,
        name: c.name,
        slug: c.slug,
      })),
    });
  } catch (e) {
    console.error("Get categories error:", e);
    res.status(500).json({ success: false, message: e.message });
  }
};

app.get("/api/admin/categories/get", handleGetCategories);
app.get("/api/shop/categories/get", handleGetCategories);

app.post("/api/admin/categories/add", async (req, res) => {
  try {
    const { name } = req.body;
    if (!name || !String(name).trim()) {
      return res.status(400).json({
        success: false,
        message: "Category name cannot be empty",
      });
    }

    const trimmedName = String(name).trim();
    const slug = slugify(trimmedName);

    if (isMongoConnected) {
      let existing = await Category.findOne({
        name: { $regex: new RegExp(`^${trimmedName}$`, "i") },
      });
      if (existing) {
        return res.status(200).json({
          success: true,
          data: {
            _id: existing._id.toString(),
            id: existing._id.toString(),
            name: existing.name,
            slug: existing.slug,
          },
          message: "Category already exists",
        });
      }

      const newCat = new Category({
        name: trimmedName,
        slug,
      });
      await newCat.save();

      return res.status(201).json({
        success: true,
        data: {
          _id: newCat._id.toString(),
          id: newCat._id.toString(),
          name: newCat.name,
          slug: newCat.slug,
        },
        message: "Custom category created successfully",
      });
    }

    // In-memory
    let existing = db.categories.find(
      (c) => (c.name || "").toLowerCase() === trimmedName.toLowerCase()
    );
    if (existing) {
      return res.status(200).json({
        success: true,
        data: existing,
        message: "Category already exists",
      });
    }

    const newCat = {
      _id: "cat_" + Date.now(),
      id: "cat_" + Date.now(),
      name: trimmedName,
      slug,
    };
    db.categories.push(newCat);

    return res.status(201).json({
      success: true,
      data: newCat,
      message: "Custom category created successfully",
    });
  } catch (e) {
    console.error("Add category error:", e);
    res.status(500).json({ success: false, message: e.message });
  }
});

app.delete("/api/admin/categories/delete/:id", async (req, res) => {
  try {
    const { id } = req.params;
    if (!id) {
      return res.status(400).json({ success: false, message: "Category ID is required" });
    }

    if (isMongoConnected) {
      await Category.deleteMany({
        $or: [
          mongoose.Types.ObjectId.isValid(id) ? { _id: id } : null,
          { name: { $regex: new RegExp(`^${id}$`, "i") } },
          { slug: id.toLowerCase() },
        ].filter(Boolean),
      });

      return res.status(200).json({
        success: true,
        message: "Category removed successfully",
      });
    }

    // In-memory
    db.categories = db.categories.filter(
      (c) =>
        c._id !== id &&
        c.id !== id &&
        (c.name || "").toLowerCase() !== id.toLowerCase() &&
        (c.slug || "").toLowerCase() !== id.toLowerCase()
    );

    return res.status(200).json({
      success: true,
      message: "Category removed successfully",
    });
  } catch (e) {
    console.error("Delete category error:", e);
    res.status(500).json({ success: false, message: e.message });
  }
});

// --- ADMIN PRODUCT ROUTES ---
app.get("/api/admin/products/next-code", async (req, res) => {
  try {
    const nextCode = await generateUniqueProductCode("");
    res.status(200).json({ success: true, productCode: nextCode });
  } catch (e) {
    res.status(500).json({ success: false, message: e.message });
  }
});

app.post("/api/admin/products/add", async (req, res) => {
  try {
    const {
      productCode,
      image,
      images,
      title,
      description,
      category,
      brand,
      price,
      salePrice,
      totalStock,
      averageReview,
      sizes,
      isPreOrder,
      preOrderReleaseDate,
      runwayVideoUrl,
      runwayBeatStyle,
      runwayBeatBpm,
      runwayAudioUrl,
      modelHeight,
      modelWearingSize,
      fabricNotes,
    } = req.body;

    // Assign permanent, unique fixed Product ID (custom or auto-generated DL-XXXX)
    const assignedProductCode = await generateUniqueProductCode(productCode || "");
    const assignedQrSerial = buildQrSerial(assignedProductCode);

    const isPreOrderBool = isPreOrder === true || isPreOrder === "true";
    const preOrderDateStr = preOrderReleaseDate ? String(preOrderReleaseDate).trim() : "";

    const safeBeatStyle = VALID_BEAT_STYLES.includes(runwayBeatStyle)
      ? runwayBeatStyle
      : "none";
    const parsedBpm = Number(runwayBeatBpm);
    const safeBeatBpm = !Number.isNaN(parsedBpm) && parsedBpm >= 60 && parsedBpm <= 160 ? parsedBpm : 120;

    let formattedSizes = ["XS", "S", "M", "L", "XL"];
    if (Array.isArray(sizes) && sizes.length > 0) {
      formattedSizes = sizes.map((s) => String(s).trim()).filter(Boolean);
    } else if (typeof sizes === "string" && sizes.trim()) {
      formattedSizes = sizes.split(",").map((s) => s.trim()).filter(Boolean);
    }

    let formattedImages = [];
    if (Array.isArray(images) && images.length > 0) {
      formattedImages = images.map((img) => (typeof img === "string" ? img : img?.url)).filter(Boolean);
    } else if (Array.isArray(image) && image.length > 0) {
      formattedImages = image.map((img) => (typeof img === "string" ? img : img?.url)).filter(Boolean);
    } else if (typeof image === "string" && image.trim()) {
      formattedImages = [image.trim()];
    }

    const mainImage = formattedImages[0] || (typeof image === "string" ? image : "") || "https://images.unsplash.com/photo-1551028719-00167b16eac5?auto=format&fit=crop&w=800&q=80";
    if (formattedImages.length === 0) formattedImages = [mainImage];

    let formattedCategories = [];
    if (Array.isArray(req.body.categories) && req.body.categories.length > 0) {
      formattedCategories = req.body.categories.map((c) => String(c).trim()).filter(Boolean);
    } else if (Array.isArray(category) && category.length > 0) {
      formattedCategories = category.map((c) => String(c).trim()).filter(Boolean);
    } else if (typeof category === "string" && category.trim()) {
      formattedCategories = category.split(",").map((c) => c.trim()).filter(Boolean);
    }

    if (formattedCategories.length > 0) {
      await ensureCategoryRegistered(formattedCategories);
    }

    const categoryString = formattedCategories.join(", ") || (typeof category === "string" ? category : "");

    const runwayFields = {
      productCode: assignedProductCode,
      qrSerial: assignedQrSerial,
      runwayVideoUrl: runwayVideoUrl ? String(runwayVideoUrl).trim() : "",
      runwayBeatStyle: safeBeatStyle,
      runwayBeatBpm: safeBeatBpm,
      runwayAudioUrl: runwayAudioUrl ? String(runwayAudioUrl).trim() : "",
      modelHeight: modelHeight ? String(modelHeight).trim() : '182 cm (5\'11.5")',
      modelWearingSize: modelWearingSize ? String(modelWearingSize).trim() : "M",
      fabricNotes: fabricNotes ? String(fabricNotes).trim() : "100% GOTS Pure Cotton • 380 GSM",
    };

    if (isMongoConnected) {
      const newlyCreatedProduct = new Product({
        ...runwayFields,
        image: mainImage,
        images: formattedImages,
        title,
        description,
        category: categoryString,
        categories: formattedCategories,
        brand,
        price: Number(price) || 0,
        salePrice: salePrice ? Number(salePrice) : 0,
        totalStock: Number(totalStock) || 0,
        averageReview: Number(averageReview) || 0,
        sizes: formattedSizes.length > 0 ? formattedSizes : ["XS", "S", "M", "L", "XL"],
        isPreOrder: isPreOrderBool,
        preOrderReleaseDate: preOrderDateStr,
      });

      await newlyCreatedProduct.save();
      return res.status(201).json({
        success: true,
        data: normalizeProduct(newlyCreatedProduct),
      });
    }

    const newProduct = {
      _id: "prod_" + Date.now(),
      ...runwayFields,
      image: mainImage,
      images: formattedImages,
      title,
      description,
      category: categoryString,
      categories: formattedCategories,
      brand,
      price: Number(price) || 0,
      salePrice: salePrice ? Number(salePrice) : 0,
      totalStock: Number(totalStock) || 0,
      averageReview: Number(averageReview) || 0,
      sizes: formattedSizes.length > 0 ? formattedSizes : ["XS", "S", "M", "L", "XL"],
      isPreOrder: isPreOrderBool,
      preOrderReleaseDate: preOrderDateStr,
      createdAt: new Date(),
    };
    db.products.unshift(newProduct);
    res.status(201).json({
      success: true,
      data: normalizeProduct(newProduct),
    });
  } catch (e) {
    console.error("Add product error:", e);
    res.status(e.statusCode || 500).json({ success: false, message: e.message });
  }
});

app.get("/api/admin/products/get", async (req, res) => {
  try {
    if (isMongoConnected) {
      const products = await Product.find({}).sort({ createdAt: -1 });
      return res.status(200).json({
        success: true,
        data: products.map(normalizeProduct),
      });
    }

    res.status(200).json({
      success: true,
      data: db.products.map(normalizeProduct),
    });
  } catch (e) {
    console.error("Admin products fetch error:", e);
    res.status(500).json({ success: false, message: e.message });
  }
});

app.put("/api/admin/products/edit/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const {
      image,
      images,
      title,
      description,
      category,
      brand,
      price,
      salePrice,
      totalStock,
      averageReview,
      sizes,
      isPreOrder,
      preOrderReleaseDate,
      runwayVideoUrl,
      runwayBeatStyle,
      runwayBeatBpm,
      runwayAudioUrl,
      modelHeight,
      modelWearingSize,
      fabricNotes,
    } = req.body;

    let formattedSizes = undefined;
    if (sizes !== undefined) {
      if (Array.isArray(sizes)) {
        formattedSizes = sizes.map((s) => String(s).trim()).filter(Boolean);
      } else if (typeof sizes === "string" && sizes.trim()) {
        formattedSizes = sizes.split(",").map((s) => s.trim()).filter(Boolean);
      }
    }

    let formattedImages = undefined;
    if (images !== undefined && Array.isArray(images)) {
      formattedImages = images.map((img) => (typeof img === "string" ? img : img?.url)).filter(Boolean);
    } else if (image !== undefined) {
      if (Array.isArray(image)) {
        formattedImages = image.map((img) => (typeof img === "string" ? img : img?.url)).filter(Boolean);
      } else if (typeof image === "string" && image.trim()) {
        formattedImages = [image.trim()];
      }
    }

    let formattedCategories = undefined;
    if (req.body.categories !== undefined) {
      if (Array.isArray(req.body.categories)) {
        formattedCategories = req.body.categories.map((c) => String(c).trim()).filter(Boolean);
      } else if (typeof req.body.categories === "string" && req.body.categories.trim()) {
        formattedCategories = req.body.categories.split(",").map((c) => c.trim()).filter(Boolean);
      } else {
        formattedCategories = [];
      }
    } else if (category !== undefined) {
      if (Array.isArray(category)) {
        formattedCategories = category.map((c) => String(c).trim()).filter(Boolean);
      } else if (typeof category === "string" && category.trim()) {
        formattedCategories = category.split(",").map((c) => c.trim()).filter(Boolean);
      } else {
        formattedCategories = [];
      }
    }

    if (formattedCategories && formattedCategories.length > 0) {
      await ensureCategoryRegistered(formattedCategories);
    }

    if (isMongoConnected) {
      const findProduct = await findProductByIdentifier(id);

      if (!findProduct) {
        return res.status(404).json({ success: false, message: "Product not found" });
      }

      // Preserve fixed productCode & qrSerial — never overwrite an existing fixed ID
      if (!findProduct.productCode) {
        findProduct.productCode = await generateUniqueProductCode("");
      }
      if (!findProduct.qrSerial) {
        findProduct.qrSerial = buildQrSerial(findProduct.productCode, findProduct._id?.toString());
      }

      if (title !== undefined) findProduct.title = title;
      if (description !== undefined) findProduct.description = description;
      if (formattedCategories !== undefined) {
        findProduct.categories = formattedCategories;
        findProduct.category = formattedCategories.join(", ");
        findProduct.markModified("categories");
        findProduct.markModified("category");
      } else if (category !== undefined) {
        findProduct.category = category;
      }
      if (brand !== undefined) findProduct.brand = brand;
      if (price !== undefined) findProduct.price = price === "" ? 0 : Number(price);
      if (salePrice !== undefined) findProduct.salePrice = salePrice === "" ? 0 : Number(salePrice);
      if (totalStock !== undefined) findProduct.totalStock = totalStock === "" ? 0 : Number(totalStock);
      if (formattedImages !== undefined && formattedImages.length > 0) {
        findProduct.images = formattedImages;
        findProduct.image = formattedImages[0];
        findProduct.markModified("images");
      } else if (image !== undefined) {
        findProduct.image = image;
      }
      if (averageReview !== undefined) findProduct.averageReview = Number(averageReview);
      if (formattedSizes !== undefined) {
        findProduct.sizes = formattedSizes.length > 0 ? formattedSizes : ["XS", "S", "M", "L", "XL"];
        findProduct.markModified("sizes");
      }
      if (isPreOrder !== undefined) {
        findProduct.isPreOrder = isPreOrder === true || isPreOrder === "true";
      }
      if (preOrderReleaseDate !== undefined) {
        findProduct.preOrderReleaseDate = String(preOrderReleaseDate).trim();
      }
      if (runwayVideoUrl !== undefined) {
        findProduct.runwayVideoUrl = String(runwayVideoUrl || "").trim();
      }
      if (runwayBeatStyle !== undefined && VALID_BEAT_STYLES.includes(runwayBeatStyle)) {
        findProduct.runwayBeatStyle = runwayBeatStyle;
      }
      if (runwayBeatBpm !== undefined && runwayBeatBpm !== "") {
        const parsedBpm = Number(runwayBeatBpm);
        if (!Number.isNaN(parsedBpm) && parsedBpm >= 60 && parsedBpm <= 160) {
          findProduct.runwayBeatBpm = parsedBpm;
        }
      }
      if (runwayAudioUrl !== undefined) {
        findProduct.runwayAudioUrl = String(runwayAudioUrl || "").trim();
      }
      if (modelHeight !== undefined) {
        findProduct.modelHeight = String(modelHeight || "").trim() || '182 cm (5\'11.5")';
      }
      if (modelWearingSize !== undefined) {
        findProduct.modelWearingSize = String(modelWearingSize || "").trim() || "M";
      }
      if (fabricNotes !== undefined) {
        findProduct.fabricNotes = String(fabricNotes || "").trim() || "100% GOTS Pure Cotton • 380 GSM";
      }

      await findProduct.save();
      return res.status(200).json({
        success: true,
        data: normalizeProduct(findProduct),
      });
    }

    const upperCode = sanitizeProductCode(id);
    const index = db.products.findIndex(
      (p) => p._id === id || (upperCode && sanitizeProductCode(p.productCode) === upperCode)
    );
    if (index === -1) {
      return res.status(404).json({ success: false, message: "Product not found" });
    }
    const currentProd = db.products[index];
    const newImages = formattedImages !== undefined ? formattedImages : (currentProd.images || [currentProd.image]);
    const newImage = newImages[0] || image || currentProd.image;

    const updatedCategoryString = formattedCategories !== undefined ? formattedCategories.join(", ") : currentProd.category;
    const updatedCategoriesArray = formattedCategories !== undefined ? formattedCategories : (currentProd.categories || []);

    const { productCode: _ignoredCode, qrSerial: _ignoredSerial, ...safeBody } = req.body;
    db.products[index] = {
      ...currentProd,
      ...safeBody,
      productCode: currentProd.productCode,
      qrSerial: currentProd.qrSerial || buildQrSerial(currentProd.productCode, currentProd._id),
      category: updatedCategoryString,
      categories: updatedCategoriesArray,
      image: newImage,
      images: newImages,
      price: req.body.price !== undefined ? Number(req.body.price) : currentProd.price,
      salePrice: req.body.salePrice !== undefined ? Number(req.body.salePrice) : currentProd.salePrice,
      totalStock: req.body.totalStock !== undefined ? Number(req.body.totalStock) : currentProd.totalStock,
      sizes: formattedSizes !== undefined ? formattedSizes : (currentProd.sizes || ["XS", "S", "M", "L", "XL"]),
      isPreOrder: isPreOrder !== undefined ? (isPreOrder === true || isPreOrder === "true") : currentProd.isPreOrder,
      preOrderReleaseDate: preOrderReleaseDate !== undefined ? String(preOrderReleaseDate).trim() : currentProd.preOrderReleaseDate,
      runwayVideoUrl: runwayVideoUrl !== undefined ? String(runwayVideoUrl || "").trim() : currentProd.runwayVideoUrl,
      runwayBeatStyle: runwayBeatStyle !== undefined && VALID_BEAT_STYLES.includes(runwayBeatStyle) ? runwayBeatStyle : currentProd.runwayBeatStyle,
      runwayBeatBpm: runwayBeatBpm !== undefined && Number(runwayBeatBpm) >= 60 ? Number(runwayBeatBpm) : currentProd.runwayBeatBpm,
      runwayAudioUrl: runwayAudioUrl !== undefined ? String(runwayAudioUrl || "").trim() : currentProd.runwayAudioUrl,
      modelHeight: modelHeight !== undefined ? String(modelHeight || "").trim() : currentProd.modelHeight,
      modelWearingSize: modelWearingSize !== undefined ? String(modelWearingSize || "").trim() : currentProd.modelWearingSize,
      fabricNotes: fabricNotes !== undefined ? String(fabricNotes || "").trim() : currentProd.fabricNotes,
    };
    res.status(200).json({
      success: true,
      data: normalizeProduct(db.products[index]),
    });
  } catch (e) {
    console.error("Edit product error:", e);
    res.status(500).json({ success: false, message: e.message });
  }
});

app.delete("/api/admin/products/delete/:id", async (req, res) => {
  try {
    const { id } = req.params;
    if (isMongoConnected) {
      const target = await findProductByIdentifier(id);
      if (!target) {
        return res.status(404).json({ success: false, message: "Product not found" });
      }
      await Product.findByIdAndDelete(target._id);
      return res.status(200).json({
        success: true,
        message: "Product deleted successfully",
      });
    }

    const upperCode = sanitizeProductCode(id);
    db.products = db.products.filter(
      (p) => p._id !== id && (!upperCode || sanitizeProductCode(p.productCode) !== upperCode)
    );
    res.status(200).json({
      success: true,
      message: "Product deleted successfully",
    });
  } catch (e) {
    console.error("Delete product error:", e);
    res.status(500).json({ success: false, message: e.message });
  }
});

// Single Image Upload
app.post("/api/admin/products/upload-image", upload.single("my_file"), async (req, res) => {
  try {
    if (req.file) {
      const b64 = Buffer.from(req.file.buffer).toString("base64");
      const dataURI = "data:" + req.file.mimetype + ";base64," + b64;

      if (process.env.CLOUDINARY_CLOUD_NAME && process.env.CLOUDINARY_API_KEY && process.env.CLOUDINARY_API_SECRET) {
        try {
          const uploadPromise = cloudinary.uploader.upload(dataURI, { resource_type: "auto" });
          const timeoutPromise = new Promise((_, reject) =>
            setTimeout(() => reject(new Error("Cloudinary request timeout")), 8000)
          );
          const uploadRes = await Promise.race([uploadPromise, timeoutPromise]);
          return res.json({
            success: true,
            result: {
              url: uploadRes.secure_url || uploadRes.url,
            },
          });
        } catch (cloudErr) {
          console.warn("Cloudinary upload failed or timed out, falling back to data URI:", cloudErr.message);
          return res.json({
            success: true,
            result: {
              url: dataURI,
            },
          });
        }
      } else {
        return res.json({
          success: true,
          result: {
            url: dataURI,
          },
        });
      }
    }
    res.json({
      success: true,
      result: {
        url: req.body.url || "https://images.unsplash.com/photo-1521572267360-ee0c2909d518?auto=format&fit=crop&w=800&q=80",
      },
    });
  } catch (err) {
    console.error("Image upload error:", err);
    res.status(500).json({ success: false, message: err.message });
  }
});

// Multiple Images Upload
app.post("/api/admin/products/upload-images", upload.array("my_files", 10), async (req, res) => {
  try {
    const urls = [];
    if (req.files && req.files.length > 0) {
      for (const file of req.files) {
        const b64 = Buffer.from(file.buffer).toString("base64");
        const dataURI = "data:" + file.mimetype + ";base64," + b64;

        if (process.env.CLOUDINARY_CLOUD_NAME && process.env.CLOUDINARY_API_KEY && process.env.CLOUDINARY_API_SECRET) {
          try {
            const uploadPromise = cloudinary.uploader.upload(dataURI, { resource_type: "auto" });
            const timeoutPromise = new Promise((_, reject) =>
              setTimeout(() => reject(new Error("Cloudinary request timeout")), 8000)
            );
            const uploadRes = await Promise.race([uploadPromise, timeoutPromise]);
            urls.push(uploadRes.secure_url || uploadRes.url);
          } catch (cloudErr) {
            console.warn("Cloudinary multi-upload failed, using data URI fallback:", cloudErr.message);
            urls.push(dataURI);
          }
        } else {
          urls.push(dataURI);
        }
      }
      return res.json({
        success: true,
        results: urls.map((url) => ({ url })),
        urls,
      });
    }
    res.json({
      success: true,
      results: [],
      urls: [],
    });
  } catch (err) {
    console.error("Multi image upload error:", err);
    res.status(500).json({ success: false, message: err.message });
  }
});

// Upload Model Video or Custom Background Audio Beat for Runway QR Experience
app.post("/api/admin/products/upload-media", upload.single("media_file"), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, message: "No media file uploaded" });
    }

    const mime = req.file.mimetype || "";
    const isMedia = mime.startsWith("video/") || mime.startsWith("audio/");
    if (!isMedia) {
      return res.status(400).json({
        success: false,
        message: "Unsupported file type. Please upload an MP4/WebM video or MP3/WAV audio file.",
      });
    }

    // Try Cloudinary first (Cloudinary uses resource_type: "video" for both video & audio)
    if (
      process.env.CLOUDINARY_CLOUD_NAME &&
      process.env.CLOUDINARY_API_KEY &&
      process.env.CLOUDINARY_API_SECRET
    ) {
      try {
        const uploadResult = await new Promise((resolve, reject) => {
          const timeout = setTimeout(() => reject(new Error("Cloudinary media upload timeout")), 25000);
          const stream = cloudinary.uploader.upload_stream(
            { resource_type: "video", folder: "daylight_runway_media" },
            (error, result) => {
              clearTimeout(timeout);
              if (error) reject(error);
              else resolve(result);
            }
          );
          stream.end(req.file.buffer);
        });

        if (uploadResult?.secure_url || uploadResult?.url) {
          return res.status(200).json({
            success: true,
            result: {
              url: uploadResult.secure_url || uploadResult.url,
              mediaType: mime.startsWith("audio/") ? "audio" : "video",
            },
          });
        }
      } catch (cloudErr) {
        console.warn("Cloudinary media upload fallback to local /uploads:", cloudErr.message);
      }
    }

    // Reliable local disk fallback served at /uploads/<filename>
    if (!fs.existsSync(localUploadsDir)) {
      fs.mkdirSync(localUploadsDir, { recursive: true });
    }
    const ext = path.extname(req.file.originalname || "") || (mime.startsWith("audio/") ? ".mp3" : ".mp4");
    const safeName = `runway_${Date.now()}_${crypto.randomBytes(4).toString("hex")}${ext.toLowerCase()}`;
    const targetPath = path.join(localUploadsDir, safeName);
    fs.writeFileSync(targetPath, req.file.buffer);

    return res.status(200).json({
      success: true,
      result: {
        url: `/uploads/${safeName}`,
        mediaType: mime.startsWith("audio/") ? "audio" : "video",
      },
    });
  } catch (err) {
    console.error("Media upload error:", err);
    res.status(500).json({ success: false, message: err.message });
  }
});

// --- ADMIN ORDERS ---
app.get("/api/admin/orders/get", async (req, res) => {
  try {
    if (isMongoConnected) {
      const orders = await Order.find({}).sort({ orderDate: -1 });
      return res.status(200).json({
        success: true,
        data: orders,
      });
    }

    res.status(200).json({
      success: true,
      data: db.orders,
    });
  } catch (e) {
    res.status(500).json({ success: false, message: e.message });
  }
});

app.get("/api/admin/orders/details/:id", async (req, res) => {
  try {
    const { id } = req.params;
    let order = null;

    if (isMongoConnected) {
      if (mongoose.Types.ObjectId.isValid(id)) {
        order = await Order.findById(id);
      }
      if (!order) {
        try {
          order = await Order.findOne({
            $or: [{ _id: id }, { razorpay_order_id: id }, { paymentId: id }]
          });
        } catch (_) {}
      }
    }

    if (!order) {
      order = db.orders.find(
        (o) =>
          o._id === id ||
          String(o._id) === String(id) ||
          String(o.id) === String(id) ||
          o.razorpay_order_id === id ||
          o.paymentId === id
      );
    }

    if (!order) return res.status(404).json({ success: false, message: "Order not found" });
    res.status(200).json({ success: true, data: order });
  } catch (e) {
    res.status(500).json({ success: false, message: e.message });
  }
});

const ALLOWED_ORDER_STATUSES = new Set([
  "pending",
  "confirmed",
  "inProcess",
  "inShipping",
  "delivered",
  "rejected",
]);

const ALLOWED_PAYMENT_STATUSES = new Set([
  "pending",
  "paid",
  "Paid via Razorpay",
  "failed",
  "refunded",
]);

const ALLOWED_PAYMENT_METHODS = new Set([
  "Razorpay",
  "COD",
  "UPI",
  "Bank Transfer",
  "Card",
]);

app.put("/api/admin/orders/update/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const body = req.body || {};
    const updateFields = {};

    if (body.orderStatus !== undefined) {
      const orderStatus =
        typeof body.orderStatus === "string" ? body.orderStatus.trim() : "";
      if (!orderStatus || !ALLOWED_ORDER_STATUSES.has(orderStatus)) {
        return res.status(400).json({
          success: false,
          message: "Please select a valid order status.",
        });
      }
      updateFields.orderStatus = orderStatus;
    }

    const rawPaymentStatus =
      body.paymentStatus !== undefined ? body.paymentStatus : body.payment_status;
    if (rawPaymentStatus !== undefined) {
      const paymentStatus =
        typeof rawPaymentStatus === "string" ? rawPaymentStatus.trim() : "";
      if (!paymentStatus || !ALLOWED_PAYMENT_STATUSES.has(paymentStatus)) {
        return res.status(400).json({
          success: false,
          message: "Please select a valid payment status.",
        });
      }
      updateFields.paymentStatus = paymentStatus;
      updateFields.payment_status = paymentStatus;
    }

    const rawPaymentMethod =
      body.paymentMethod !== undefined ? body.paymentMethod : body.payment_mode;
    if (rawPaymentMethod !== undefined) {
      const paymentMethod =
        typeof rawPaymentMethod === "string" ? rawPaymentMethod.trim() : "";
      if (!paymentMethod || !ALLOWED_PAYMENT_METHODS.has(paymentMethod)) {
        return res.status(400).json({
          success: false,
          message: "Please select a valid payment method.",
        });
      }
      updateFields.paymentMethod = paymentMethod;
      updateFields.payment_mode = paymentMethod;
    }

    if (body.razorpay_payment_id !== undefined || body.paymentId !== undefined) {
      const rawPaymentRef =
        body.razorpay_payment_id !== undefined
          ? body.razorpay_payment_id
          : body.paymentId;
      const cleanPaymentRef = String(rawPaymentRef || "").trim().slice(0, 120);
      updateFields.razorpay_payment_id = cleanPaymentRef;
      updateFields.paymentId = cleanPaymentRef;
    }

    let deliveryNotesUpdate = undefined;
    if (body.deliveryNotes !== undefined) {
      deliveryNotesUpdate = String(body.deliveryNotes || "").trim().slice(0, 500);
      updateFields["addressInfo.notes"] = deliveryNotesUpdate;
    }

    if (Object.keys(updateFields).length === 0) {
      return res.status(400).json({
        success: false,
        message: "No valid order or payment fields provided to update.",
      });
    }

    let updatedOrder = null;
    const now = new Date();
    updateFields.orderUpdateDate = now;

    if (isMongoConnected) {
      if (mongoose.Types.ObjectId.isValid(id)) {
        updatedOrder = await Order.findByIdAndUpdate(
          id,
          { $set: updateFields },
          { new: true }
        );
      }
      if (!updatedOrder) {
        try {
          updatedOrder = await Order.findOneAndUpdate(
            {
              $or: [
                { _id: id },
                { razorpay_order_id: id },
                { paymentId: id },
              ],
            },
            { $set: updateFields },
            { new: true }
          );
        } catch (_) {}
      }
    }

    const memOrder = db.orders.find(
      (o) =>
        o._id === id ||
        String(o._id) === String(id) ||
        String(o.id) === String(id) ||
        o.razorpay_order_id === id ||
        o.paymentId === id
    );
    if (memOrder) {
      if (updateFields.orderStatus !== undefined) memOrder.orderStatus = updateFields.orderStatus;
      if (updateFields.paymentStatus !== undefined) {
        memOrder.paymentStatus = updateFields.paymentStatus;
        memOrder.payment_status = updateFields.payment_status;
      }
      if (updateFields.paymentMethod !== undefined) {
        memOrder.paymentMethod = updateFields.paymentMethod;
        memOrder.payment_mode = updateFields.payment_mode;
      }
      if (updateFields.razorpay_payment_id !== undefined) {
        memOrder.razorpay_payment_id = updateFields.razorpay_payment_id;
        memOrder.paymentId = updateFields.paymentId;
      }
      if (deliveryNotesUpdate !== undefined) {
        memOrder.addressInfo = {
          ...(memOrder.addressInfo || {}),
          notes: deliveryNotesUpdate,
        };
      }
      memOrder.orderUpdateDate = now;
      if (!updatedOrder) {
        updatedOrder = memOrder;
      }
    }

    if (!updatedOrder) {
      return res.status(404).json({ success: false, message: "Order not found" });
    }

    return res.status(200).json({
      success: true,
      message: "Order updated successfully!",
      data: updatedOrder,
    });
  } catch (e) {
    res.status(500).json({ success: false, message: e.message });
  }
});

// --- SHOP PRODUCTS ---
app.get("/api/shop/products/get", async (req, res) => {
  try {
    const { sortBy = "price-lowtohigh" } = req.query;
    let rawCategory = req.query.category || "";
    let rawBrand = req.query.brand || "";

    const catArray = Array.isArray(rawCategory)
      ? rawCategory.flatMap((c) => String(c).split(",")).map((c) => c.trim()).filter(Boolean)
      : typeof rawCategory === "string" && rawCategory.trim()
      ? rawCategory.split(",").map((c) => c.trim()).filter(Boolean)
      : [];

    const brandArray = Array.isArray(rawBrand)
      ? rawBrand.flatMap((b) => String(b).split(",")).map((b) => b.trim()).filter(Boolean)
      : typeof rawBrand === "string" && rawBrand.trim()
      ? rawBrand.split(",").map((b) => b.trim()).filter(Boolean)
      : [];

    if (isMongoConnected) {
      let filters = {};

      if (catArray.length) {
        const conditions = catArray.flatMap((c) => [
          new RegExp(`^${c}$`, "i"),
          new RegExp(`^${c.replace(/-/g, " ")}$`, "i"),
          new RegExp(`^${c.replace(/\s+/g, "-")}$`, "i"),
          new RegExp(`(^|,\\s*)${c}(\\s*,|$)`, "i"),
          new RegExp(`(^|,\\s*)${c.replace(/-/g, " ")}(\\s*,|$)`, "i"),
        ]);
        filters.$or = [
          { category: { $in: conditions } },
          { categories: { $in: conditions } },
        ];
      }

      if (brandArray.length) {
        filters.brand = { $in: brandArray.map((b) => new RegExp(`^${b}$`, "i")) };
      }

      let sort = {};
      switch (sortBy) {
        case "price-lowtohigh":
          sort.price = 1;
          break;
        case "price-hightolow":
          sort.price = -1;
          break;
        case "title-atoz":
          sort.title = 1;
          break;
        case "title-ztoa":
          sort.title = -1;
          break;
        default:
          sort.price = 1;
          break;
      }

      const products = await Product.find(filters).sort(sort);
      return res.status(200).json({
        success: true,
        data: products.map(normalizeProduct),
      });
    }

    // In-Memory Fallback
    let list = [...db.products];

    if (catArray.length > 0) {
      const cats = catArray.map((c) => c.toLowerCase());
      list = list.filter((p) => {
        let pCats = [];
        if (Array.isArray(p.categories) && p.categories.length > 0) {
          pCats = p.categories.map((c) => String(c).toLowerCase());
        } else if (Array.isArray(p.category) && p.category.length > 0) {
          pCats = p.category.map((c) => String(c).toLowerCase());
        } else if (typeof p.category === "string" && p.category) {
          pCats = p.category.toLowerCase().split(",").map((c) => c.trim()).filter(Boolean);
        }
        return cats.some((c) => {
          const target = c.toLowerCase();
          const targetSpace = target.replace(/-/g, " ");
          const targetDash = target.replace(/\s+/g, "-");
          return pCats.some(
            (pc) =>
              pc === target ||
              pc === targetSpace ||
              pc === targetDash ||
              slugify(pc) === target
          );
        });
      });
    }
    if (brandArray.length > 0) {
      const brands = brandArray.map((b) => b.toLowerCase());
      list = list.filter((p) => brands.includes((p.brand || "").toLowerCase()));
    }

    switch (sortBy) {
      case "price-lowtohigh":
        list.sort((a, b) => (a.salePrice > 0 ? a.salePrice : a.price) - (b.salePrice > 0 ? b.salePrice : b.price));
        break;
      case "price-hightolow":
        list.sort((a, b) => (b.salePrice > 0 ? b.salePrice : b.price) - (a.salePrice > 0 ? a.salePrice : a.price));
        break;
      case "title-atoz":
        list.sort((a, b) => (a.title || "").localeCompare(b.title || ""));
        break;
      case "title-ztoa":
        list.sort((a, b) => (b.title || "").localeCompare(a.title || ""));
        break;
    }

    res.status(200).json({
      success: true,
      data: list.map(normalizeProduct),
    });
  } catch (e) {
    console.error("Shop products fetch error:", e);
    res.status(500).json({ success: false, message: e.message });
  }
});

app.get("/api/shop/products/get/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const product = await findProductByIdentifier(id);

    if (!product) {
      return res.status(404).json({ success: false, message: "Product not found" });
    }
    return res.status(200).json({
      success: true,
      data: normalizeProduct(product),
    });
  } catch (e) {
    console.error("Product detail error:", e);
    res.status(500).json({ success: false, message: e.message });
  }
});

// Dedicated Public QR Runway Experience Endpoint (resolves fixed productCode OR Mongo _id)
app.get("/api/shop/experience/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const product = await findProductByIdentifier(id);

    if (!product) {
      return res.status(404).json({
        success: false,
        message: "No product matches this QR Product ID.",
      });
    }

    const normalized = normalizeProduct(product);

    let allProducts = [];
    if (isMongoConnected) {
      const docs = await Product.find({}).sort({ createdAt: -1 }).limit(12);
      allProducts = docs.map(normalizeProduct);
    } else {
      allProducts = db.products.map(normalizeProduct);
    }

    const related = allProducts.filter(
      (p) => p._id !== normalized._id && p.productCode !== normalized.productCode
    );

    return res.status(200).json({
      success: true,
      data: normalized,
      related: related.slice(0, 8),
    });
  } catch (e) {
    console.error("Experience endpoint error:", e);
    res.status(500).json({ success: false, message: e.message });
  }
});

// --- SHOP CART ---
const populateCart = async (userId) => {
  if (isMongoConnected) {
    try {
      let cart = await Cart.findOne({ userId });
      if (!cart) {
        return { _id: "cart_" + userId, userId, items: [] };
      }
      const populatedItems = [];
      for (const item of cart.items) {
        let prod = await findProductByIdentifier(item.productId);
        if (!prod && (item.title || item.name)) {
          try {
            prod = await Product.findOne({ title: item.title || item.name });
          } catch (_) {}
        }

        if (prod) {
          const norm = normalizeProduct(prod);
          populatedItems.push({
            productId: norm._id,
            productCode: norm.productCode,
            qrSerial: norm.qrSerial,
            image: norm.image,
            title: norm.title,
            price: norm.price,
            salePrice: norm.salePrice,
            quantity: item.quantity,
            size: item.size || norm.sizes?.[0] || "M",
            sizes: norm.sizes || ["XS", "S", "M", "L", "XL"],
            isPreOrder: norm.isPreOrder || false,
            preOrderReleaseDate: norm.preOrderReleaseDate || "",
          });
        }
      }
      return {
        _id: cart._id.toString(),
        userId,
        items: populatedItems,
      };
    } catch (e) {
      console.error("Cart population error:", e);
    }
  }

  const items = db.cart[userId] || [];
  return {
    _id: "cart_" + userId,
    userId,
    items: items
      .map((item) => {
        const prod = db.products.find((p) => p._id === item.productId);
        if (!prod) return null;
        const norm = normalizeProduct(prod);
        return {
          productId: norm._id,
          image: norm.image,
          title: norm.title,
          price: norm.price,
          salePrice: norm.salePrice,
          quantity: item.quantity,
          size: item.size || norm.sizes?.[0] || "M",
          sizes: norm.sizes || ["XS", "S", "M", "L", "XL"],
          isPreOrder: norm.isPreOrder || false,
          preOrderReleaseDate: norm.preOrderReleaseDate || "",
        };
      })
      .filter(Boolean),
  };
};

// Clear any legacy guest cart in memory
delete db.cart["guest"];

app.post("/api/shop/cart/add", async (req, res) => {
  const { userId, productId, quantity, size } = req.body;
  if (!userId || userId === "guest" || !productId || quantity <= 0) {
    return res.status(400).json({ success: false, message: "Invalid data provided or guest user!" });
  }

  const cleanSize = size && String(size).trim() ? String(size).trim() : "M";

  try {
    if (isMongoConnected) {
      let cart = await Cart.findOne({ userId });
      if (!cart) {
        cart = new Cart({ userId, items: [] });
      }
      const findIndex = cart.items.findIndex(
        (item) =>
          item.productId?.toString() === productId.toString() &&
          (item.size || "M") === cleanSize
      );
      if (findIndex === -1) {
        cart.items.push({ productId, size: cleanSize, quantity });
      } else {
        cart.items[findIndex].quantity += quantity;
      }
      await cart.save();
      const updated = await populateCart(userId);
      const addedItem = (updated?.items || []).find(
        (it) => String(it.productId?._id || it.productId) === String(productId)
      );
      recordAnalyticsEvent({
        eventType: "add_to_cart",
        path: "/shop",
        label: addedItem?.title || "Added to Cart",
        productId: String(productId),
        productTitle: addedItem?.title || "",
        value: Number(addedItem?.salePrice > 0 ? addedItem.salePrice : addedItem?.price || 0) * Number(quantity || 1),
        quantity: Number(quantity || 1),
        userId: String(userId),
        sessionId: String(req.headers["x-analytics-session"] || `user_${userId}`),
        deviceType: detectDeviceFromReq(req),
        source: "server",
        meta: { size: cleanSize },
      }).catch(() => {});
      return res.status(200).json({ success: true, data: updated });
    }

    if (!db.cart[userId]) db.cart[userId] = [];
    const existingIndex = db.cart[userId].findIndex(
      (item) => item.productId === productId && (item.size || "M") === cleanSize
    );
    if (existingIndex > -1) {
      db.cart[userId][existingIndex].quantity += quantity;
    } else {
      db.cart[userId].push({ productId, size: cleanSize, quantity });
    }
    const updated = await populateCart(userId);
    const addedItem = (updated?.items || []).find(
      (it) => String(it.productId?._id || it.productId) === String(productId)
    );
    recordAnalyticsEvent({
      eventType: "add_to_cart",
      path: "/shop",
      label: addedItem?.title || "Added to Cart",
      productId: String(productId),
      productTitle: addedItem?.title || "",
      value: Number(addedItem?.salePrice > 0 ? addedItem.salePrice : addedItem?.price || 0) * Number(quantity || 1),
      quantity: Number(quantity || 1),
      userId: String(userId),
      sessionId: String(req.headers["x-analytics-session"] || `user_${userId}`),
      deviceType: detectDeviceFromReq(req),
      source: "server",
      meta: { size: cleanSize },
    }).catch(() => {});
    res.status(200).json({ success: true, data: updated });
  } catch (e) {
    res.status(500).json({ success: false, message: e.message });
  }
});

app.post("/api/shop/cart/sync", async (req, res) => {
  const { userId, items } = req.body;
  if (!userId || userId === "guest") {
    return res.status(400).json({ success: false, message: "Valid User ID is required" });
  }

  try {
    if (isMongoConnected && Array.isArray(items) && items.length > 0) {
      let cart = await Cart.findOne({ userId });
      if (!cart) {
        cart = new Cart({ userId, items: [] });
      }

      for (const item of items) {
        const prodId = item.productId?._id || item.productId || item.id;
        if (!prodId) continue;
        const cleanSize = item.size && String(item.size).trim() ? String(item.size).trim() : "M";
        const quantity = Number(item.quantity) || 1;

        const findIndex = cart.items.findIndex(
          (ci) =>
            ci.productId?.toString() === prodId.toString() &&
            (ci.size || "M") === cleanSize
        );
        if (findIndex === -1) {
          cart.items.push({ productId: prodId, size: cleanSize, quantity });
        } else {
          // Use Math.max to prevent duplicate or multiplied quantities during login sync
          cart.items[findIndex].quantity = Math.max(
            Number(cart.items[findIndex].quantity) || 1,
            quantity
          );
        }
      }
      await cart.save();
    } else if (Array.isArray(items) && items.length > 0) {
      if (!db.cart[userId]) db.cart[userId] = [];
      for (const item of items) {
        const prodId = item.productId?._id || item.productId || item.id;
        if (!prodId) continue;
        const cleanSize = item.size && String(item.size).trim() ? String(item.size).trim() : "M";
        const quantity = Math.max(1, Number(item.quantity) || 1);

        const findIndex = db.cart[userId].findIndex(
          (ci) => ci.productId === prodId && (ci.size || "M") === cleanSize
        );
        if (findIndex === -1) {
          db.cart[userId].push({ productId: prodId, size: cleanSize, quantity });
        } else {
          // Use Math.max to prevent duplicate or multiplied quantities during login sync
          db.cart[userId][findIndex].quantity = Math.max(
            Number(db.cart[userId][findIndex].quantity) || 1,
            quantity
          );
        }
      }
    }

    const updated = await populateCart(userId);
    res.status(200).json({ success: true, data: updated });
  } catch (e) {
    res.status(500).json({ success: false, message: e.message });
  }
});

app.get("/api/shop/cart/get/:userId", async (req, res) => {
  const { userId } = req.params;
  if (!userId || userId === "guest") {
    return res.status(200).json({ success: true, data: { userId: "guest", items: [] } });
  }
  try {
    const data = await populateCart(userId);
    res.status(200).json({ success: true, data });
  } catch (e) {
    res.status(500).json({ success: false, message: e.message });
  }
});

app.put("/api/shop/cart/update-cart", async (req, res) => {
  const { userId, productId, quantity, size } = req.body;
  if (!userId || !productId || quantity <= 0) {
    return res.status(400).json({ success: false, message: "Invalid data provided!" });
  }

  const cleanSize = size && String(size).trim() ? String(size).trim() : null;

  try {
    if (isMongoConnected) {
      let cart = await Cart.findOne({ userId });
      if (cart) {
        const findIndex = cart.items.findIndex(
          (item) =>
            item.productId?.toString() === productId.toString() &&
            (cleanSize ? (item.size || "M") === cleanSize : true)
        );
        if (findIndex > -1) {
          cart.items[findIndex].quantity = quantity;
          await cart.save();
        }
      }
      const updated = await populateCart(userId);
      return res.status(200).json({ success: true, data: updated });
    }

    if (!db.cart[userId]) db.cart[userId] = [];
    const index = db.cart[userId].findIndex(
      (item) =>
        item.productId === productId &&
        (cleanSize ? (item.size || "M") === cleanSize : true)
    );
    if (index > -1) {
      db.cart[userId][index].quantity = quantity;
    }
    const updated = await populateCart(userId);
    res.status(200).json({ success: true, data: updated });
  } catch (e) {
    res.status(500).json({ success: false, message: e.message });
  }
});

app.delete("/api/shop/cart/:userId/:productId", async (req, res) => {
  const { userId, productId } = req.params;
  const { size } = req.query;
  const cleanSize = size && String(size).trim() ? String(size).trim() : null;

  try {
    if (isMongoConnected) {
      let cart = await Cart.findOne({ userId });
      if (cart) {
        if (cleanSize) {
          cart.items = cart.items.filter(
            (item) =>
              !(
                item.productId?.toString() === productId.toString() &&
                (item.size || "M") === cleanSize
              )
          );
        } else {
          cart.items = cart.items.filter(
            (item) => item.productId?.toString() !== productId.toString()
          );
        }
        await cart.save();
      }
      const updated = await populateCart(userId);
      return res.status(200).json({ success: true, data: updated });
    }

    if (db.cart[userId]) {
      if (cleanSize) {
        db.cart[userId] = db.cart[userId].filter(
          (item) => !(item.productId === productId && (item.size || "M") === cleanSize)
        );
      } else {
        db.cart[userId] = db.cart[userId].filter((item) => item.productId !== productId);
      }
    }
    const updated = await populateCart(userId);
    res.status(200).json({ success: true, data: updated });
  } catch (e) {
    res.status(500).json({ success: false, message: e.message });
  }
});

// --- SHOP WISHLIST (MONGODB PERSISTENCE) ---
async function populateWishlist(userId) {
  if (!userId) return { userId: "", items: [] };

  if (isMongoConnected) {
    try {
      let wishlist = await Wishlist.findOne({ userId });
      if (!wishlist) {
        return { userId, items: [] };
      }

      const populatedItems = [];
      for (const item of wishlist.items) {
        try {
          let prod = null;
          if (mongoose.Types.ObjectId.isValid(item.productId)) {
            try {
              prod = await Product.findById(item.productId);
            } catch (_) {}
          }
          if (!prod) {
            prod = db.products.find((p) => p._id === item.productId?.toString());
          }
          if (!prod && (item.title || item.name)) {
            try {
              prod = await Product.findOne({ title: item.title || item.name });
            } catch (_) {}
          }

          if (prod) {
            const norm = normalizeProduct(prod);
            populatedItems.push({
              id: norm._id,
              productId: norm._id,
              name: norm.title,
              title: norm.title,
              price: norm.price,
              salePrice: norm.salePrice,
              image: norm.image,
              category: norm.category,
              brand: norm.brand,
              totalStock: norm.totalStock,
            });
          } else {
            populatedItems.push({
              id: item.productId?.toString(),
              productId: item.productId?.toString(),
              name: item.name || "Maison Creation",
              title: item.name || "Maison Creation",
              price: item.price || 0,
              salePrice: item.salePrice,
              image: typeof item.image === "string" ? item.image : item.image?.url || "https://images.unsplash.com/photo-1551028719-00167b16eac5?auto=format&fit=crop&w=800&q=80",
              category: item.category || "",
              brand: item.brand || "",
              totalStock: item.totalStock ?? 10,
            });
          }
        } catch (itemErr) {
          console.warn("Item format warning in wishlist:", itemErr);
        }
      }

      return {
        _id: wishlist._id.toString(),
        userId,
        items: populatedItems,
      };
    } catch (err) {
      console.error("Wishlist population error:", err);
    }
  }

  // In-Memory Fallback
  const items = db.wishlist[userId] || [];
  return {
    _id: "wishlist_" + userId,
    userId,
    items: items.map((item) => {
      const prod = db.products.find((p) => p._id === (item.productId || item.id));
      if (prod) {
        const norm = normalizeProduct(prod);
        return {
          id: norm._id,
          name: norm.title,
          title: norm.title,
          price: norm.price,
          salePrice: norm.salePrice,
          image: norm.image,
          category: norm.category,
          brand: norm.brand,
          totalStock: norm.totalStock,
        };
      }
      return {
        id: item.productId?.toString() || item.id,
        name: item.name || item.title || "Maison Creation",
        title: item.name || item.title || "Maison Creation",
        price: item.price || 0,
        salePrice: item.salePrice,
        image: item.image,
        category: item.category || "",
        brand: item.brand || "",
        totalStock: item.totalStock ?? 10,
      };
    }),
  };
}

app.get("/api/shop/wishlist/get/:userId", async (req, res) => {
  const { userId } = req.params;
  if (!userId) {
    return res.status(400).json({ success: false, message: "User ID is required" });
  }

  try {
    const data = await populateWishlist(userId);
    res.status(200).json({ success: true, data });
  } catch (e) {
    res.status(500).json({ success: false, message: e.message });
  }
});

app.post("/api/shop/wishlist/add", async (req, res) => {
  const { userId, productId, name, price, salePrice, image, category, brand, totalStock } = req.body;
  const prodId = productId || req.body.id;
  if (!userId || !prodId) {
    return res.status(400).json({ success: false, message: "User ID and Product ID are required!" });
  }

  try {
    if (isMongoConnected) {
      let wishlist = await Wishlist.findOne({ userId });
      if (!wishlist) {
        wishlist = new Wishlist({ userId, items: [] });
      }

      const existingIndex = wishlist.items.findIndex(
        (item) => item.productId?.toString() === prodId.toString()
      );

      if (existingIndex === -1) {
        wishlist.items.push({
          productId: prodId,
          name: name || "Maison Creation",
          price: price || 0,
          salePrice: salePrice,
          image: image,
          category: category || "",
          brand: brand || "",
          totalStock: totalStock,
        });
        await wishlist.save();
      }

      const updated = await populateWishlist(userId);
      if (existingIndex === -1) {
        recordAnalyticsEvent({
          eventType: "wishlist_save",
          path: "/shop/wishlist",
          label: name || "Saved Piece",
          productId: String(prodId),
          productTitle: name || "Maison Creation",
          category: category || "",
          value: Number(salePrice > 0 ? salePrice : price || 0),
          userId: String(userId),
          sessionId: String(req.headers["x-analytics-session"] || `user_${userId}`),
          deviceType: detectDeviceFromReq(req),
          source: "server",
        }).catch(() => {});
      }
      return res.status(200).json({ success: true, data: updated });
    }

    // In-memory fallback
    if (!db.wishlist[userId]) db.wishlist[userId] = [];
    const exists = db.wishlist[userId].some(
      (item) => (item.productId || item.id) === prodId
    );
    if (!exists) {
      db.wishlist[userId].push({
        productId: prodId,
        id: prodId,
        name: name || "Maison Creation",
        price: price || 0,
        salePrice,
        image,
        category,
        brand,
        totalStock,
      });
      recordAnalyticsEvent({
        eventType: "wishlist_save",
        path: "/shop/wishlist",
        label: name || "Saved Piece",
        productId: String(prodId),
        productTitle: name || "Maison Creation",
        category: category || "",
        value: Number(salePrice > 0 ? salePrice : price || 0),
        userId: String(userId),
        sessionId: String(req.headers["x-analytics-session"] || `user_${userId}`),
        deviceType: detectDeviceFromReq(req),
        source: "server",
      }).catch(() => {});
    }
    const updated = await populateWishlist(userId);
    res.status(200).json({ success: true, data: updated });
  } catch (e) {
    res.status(500).json({ success: false, message: e.message });
  }
});

app.delete("/api/shop/wishlist/:userId/:productId", async (req, res) => {
  const { userId, productId } = req.params;
  if (!userId || !productId) {
    return res.status(400).json({ success: false, message: "Invalid parameters" });
  }

  try {
    if (isMongoConnected) {
      let wishlist = await Wishlist.findOne({ userId });
      if (wishlist) {
        wishlist.items = wishlist.items.filter(
          (item) => item.productId?.toString() !== productId.toString()
        );
        await wishlist.save();
      }
      const updated = await populateWishlist(userId);
      return res.status(200).json({ success: true, data: updated });
    }

    if (db.wishlist[userId]) {
      db.wishlist[userId] = db.wishlist[userId].filter(
        (item) => (item.productId || item.id) !== productId
      );
    }
    const updated = await populateWishlist(userId);
    res.status(200).json({ success: true, data: updated });
  } catch (e) {
    res.status(500).json({ success: false, message: e.message });
  }
});

app.delete("/api/shop/wishlist/clear/:userId", async (req, res) => {
  const { userId } = req.params;
  if (!userId) {
    return res.status(400).json({ success: false, message: "User ID is required" });
  }

  try {
    if (isMongoConnected) {
      let wishlist = await Wishlist.findOne({ userId });
      if (wishlist) {
        wishlist.items = [];
        await wishlist.save();
      }
      return res.status(200).json({ success: true, data: { userId, items: [] } });
    }

    if (db.wishlist[userId]) {
      db.wishlist[userId] = [];
    }
    res.status(200).json({ success: true, data: { userId, items: [] } });
  } catch (e) {
    res.status(500).json({ success: false, message: e.message });
  }
});

app.post("/api/shop/wishlist/sync", async (req, res) => {
  const { userId, items } = req.body;
  if (!userId) {
    return res.status(400).json({ success: false, message: "User ID is required" });
  }

  try {
    if (isMongoConnected && Array.isArray(items) && items.length > 0) {
      let wishlist = await Wishlist.findOne({ userId });
      if (!wishlist) {
        wishlist = new Wishlist({ userId, items: [] });
      }

      for (const item of items) {
        const prodId = item.id || item.productId;
        if (!prodId) continue;
        const exists = wishlist.items.some(
          (w) => w.productId?.toString() === prodId.toString()
        );
        if (!exists) {
          wishlist.items.push({
            productId: prodId,
            name: item.name || item.title || "Maison Creation",
            price: item.price || 0,
            salePrice: item.salePrice,
            image: item.image,
            category: item.category || "",
            brand: item.brand || "",
            totalStock: item.totalStock,
          });
        }
      }
      await wishlist.save();
    }
    const updated = await populateWishlist(userId);
    res.status(200).json({ success: true, data: updated });
  } catch (e) {
    res.status(500).json({ success: false, message: e.message });
  }
});

// --- SHOP ADDRESS ---
app.post("/api/shop/address/add", async (req, res) => {
  const { userId, address, city, pincode, phone, notes } = req.body;
  if (!userId || !address || !city || !pincode || !phone) {
    return res.status(400).json({ success: false, message: "Address, city, pincode, and phone are required." });
  }
  const cleanNotes = notes && String(notes).trim() ? String(notes).trim() : "Standard Delivery";
  try {
    if (isMongoConnected) {
      const newAddress = new Address({
        userId,
        address,
        city,
        pincode,
        phone,
        notes: cleanNotes,
      });
      await newAddress.save();
      return res.status(201).json({ success: true, data: newAddress });
    }

    const newAddress = {
      _id: "addr_" + Date.now(),
      userId,
      address,
      city,
      pincode,
      phone,
      notes: cleanNotes,
    };
    db.addresses.push(newAddress);
    res.status(201).json({ success: true, data: newAddress });
  } catch (e) {
    res.status(500).json({ success: false, message: e.message });
  }
});

app.get("/api/shop/address/get/:userId", async (req, res) => {
  const { userId } = req.params;
  try {
    if (isMongoConnected) {
      const list = await Address.find({ userId });
      return res.status(200).json({ success: true, data: list });
    }
    const list = db.addresses.filter((a) => a.userId === userId);
    res.status(200).json({ success: true, data: list });
  } catch (e) {
    res.status(500).json({ success: false, message: e.message });
  }
});

app.put("/api/shop/address/update/:userId/:addressId", async (req, res) => {
  const { userId, addressId } = req.params;
  try {
    if (isMongoConnected) {
      let updated = null;
      if (mongoose.Types.ObjectId.isValid(addressId)) {
        updated = await Address.findOneAndUpdate({ _id: addressId, userId }, req.body, { new: true });
      }
      if (!updated) {
        updated = await Address.findOneAndUpdate({ _id: addressId }, req.body, { new: true });
      }
      return res.status(200).json({ success: true, data: updated });
    }

    const index = db.addresses.findIndex((a) => a._id === addressId && a.userId === userId);
    if (index === -1) return res.status(404).json({ success: false, message: "Address not found" });
    db.addresses[index] = { ...db.addresses[index], ...req.body };
    res.status(200).json({ success: true, data: db.addresses[index] });
  } catch (e) {
    res.status(500).json({ success: false, message: e.message });
  }
});

app.delete("/api/shop/address/delete/:userId/:addressId", async (req, res) => {
  const { userId, addressId } = req.params;
  try {
    if (isMongoConnected) {
      if (mongoose.Types.ObjectId.isValid(addressId)) {
        await Address.findOneAndDelete({ _id: addressId, userId });
      } else {
        await Address.findOneAndDelete({ _id: addressId });
      }
      return res.status(200).json({ success: true, message: "Address deleted successfully" });
    }

    db.addresses = db.addresses.filter((a) => !(a._id === addressId && a.userId === userId));
    res.status(200).json({ success: true, message: "Address deleted successfully" });
  } catch (e) {
    res.status(500).json({ success: false, message: e.message });
  }
});

// --- SHOP ORDER ---
app.post("/api/shop/order/create", async (req, res) => {
  const {
    userId,
    cartItems,
    addressInfo,
    orderStatus,
    paymentMethod,
    paymentStatus,
    totalAmount,
    subtotalAmount,
    discountAmount = 0,
    couponCode = "",
    couponApplied = false,
    orderDate,
  } = req.body;
  try {
    const sanitizedCartItems = await Promise.all(
      (Array.isArray(cartItems) ? cartItems : []).map(async (ci) => {
        const rawPid =
          typeof ci.productId === "object"
            ? ci.productId?._id || ci.productId?.id || ""
            : ci.productId || "";
        let resolvedCode = sanitizeProductCode(ci.productCode || "");
        let resolvedId = rawPid;
        if (!resolvedCode && rawPid) {
          const found = await findProductByIdentifier(rawPid);
          if (found) {
            const norm = normalizeProduct(found);
            resolvedCode = norm.productCode;
            resolvedId = norm._id;
          }
        }
        return {
          productId: resolvedId,
          productCode: resolvedCode,
          title: ci.title || "Product",
          image: ci.image || "",
          price: ci.price || "0",
          quantity: Number(ci.quantity || 1),
          size: ci.size && String(ci.size).trim() ? String(ci.size).trim() : "M",
        };
      })
    );

    if (isMongoConnected) {
      const newOrder = new Order({
        userId,
        cartItems: sanitizedCartItems,
        addressInfo,
        orderStatus: orderStatus || "pending",
        payment_mode: "Razorpay",
        paymentMethod: paymentMethod || "Razorpay",
        payment_status: paymentStatus || "pending",
        paymentStatus: paymentStatus || "pending",
        totalAmount,
        subtotalAmount: subtotalAmount || totalAmount,
        discountAmount: Number(discountAmount) || 0,
        couponCode: couponCode ? String(couponCode).trim().toUpperCase() : "",
        couponApplied: Boolean(couponApplied),
        orderDate: orderDate || new Date(),
        orderUpdateDate: new Date(),
        paymentId: "PAYID-" + Date.now(),
        payerId: "PAYER-" + userId,
      });
      await newOrder.save();

      // If coupon was applied, increment usedCount
      if (couponCode) {
        try {
          await Coupon.findOneAndUpdate(
            { code: couponCode.trim().toUpperCase() },
            { $inc: { usedCount: 1 } }
          );
        } catch (_) {}
      }

      // Clear user cart
      await Cart.findOneAndUpdate({ userId }, { items: [] });
      if (db.cart[userId]) db.cart[userId] = [];

      recordAnalyticsEvent({
        eventType: "checkout_start",
        path: "/shop/checkout",
        label: `Order created (${paymentMethod || "Razorpay"})`,
        value: Number(totalAmount) || 0,
        paymentMethod: paymentMethod || "Razorpay",
        orderId: newOrder._id.toString(),
        userId: String(userId || ""),
        sessionId: String(req.headers["x-analytics-session"] || `user_${userId || "guest"}`),
        deviceType: detectDeviceFromReq(req),
        source: "server",
        meta: { itemCount: sanitizedCartItems.length, couponCode: couponCode || "" },
      }).catch(() => {});

      return res.status(201).json({
        success: true,
        approvalURL: "/shop/payment-success",
        orderId: newOrder._id.toString(),
      });
    }

    const newOrder = {
      _id: "ord_" + Date.now(),
      userId,
      cartItems: sanitizedCartItems,
      addressInfo,
      orderStatus: orderStatus || "pending",
      payment_mode: "Razorpay",
      paymentMethod: paymentMethod || "Razorpay",
      payment_status: paymentStatus || "pending",
      paymentStatus: paymentStatus || "pending",
      totalAmount,
      subtotalAmount: subtotalAmount || totalAmount,
      discountAmount: Number(discountAmount) || 0,
      couponCode: couponCode ? String(couponCode).trim().toUpperCase() : "",
      couponApplied: Boolean(couponApplied),
      orderDate: orderDate || new Date(),
      orderUpdateDate: new Date(),
      paymentId: "PAYID-" + Date.now(),
      payerId: "PAYER-" + userId,
    };
    db.orders.unshift(newOrder);

    // Increment coupon in-memory
    if (couponCode) {
      const foundC = db.coupons.find(
        (c) => c.code.toUpperCase() === couponCode.trim().toUpperCase()
      );
      if (foundC) foundC.usedCount = (foundC.usedCount || 0) + 1;
    }

    if (db.cart[userId]) db.cart[userId] = [];

    recordAnalyticsEvent({
      eventType: "checkout_start",
      path: "/shop/checkout",
      label: `Order created (${paymentMethod || "Razorpay"})`,
      value: Number(totalAmount) || 0,
      paymentMethod: paymentMethod || "Razorpay",
      orderId: String(newOrder._id),
      userId: String(userId || ""),
      sessionId: String(req.headers["x-analytics-session"] || `user_${userId || "guest"}`),
      deviceType: detectDeviceFromReq(req),
      source: "server",
      meta: { itemCount: sanitizedCartItems.length, couponCode: couponCode || "" },
    }).catch(() => {});

    res.status(201).json({
      success: true,
      approvalURL: "/shop/payment-success",
      orderId: newOrder._id,
    });
  } catch (e) {
    res.status(500).json({ success: false, message: e.message });
  }
});

app.post("/api/shop/order/capture", async (req, res) => {
  const { orderId } = req.body;
  try {
    if (isMongoConnected) {
      let order = null;
      if (mongoose.Types.ObjectId.isValid(orderId)) {
        order = await Order.findByIdAndUpdate(orderId, { paymentStatus: "paid", orderStatus: "confirmed" }, { new: true });
      }
      if (!order) {
        order = await Order.findOneAndUpdate({ _id: orderId }, { paymentStatus: "paid", orderStatus: "confirmed" }, { new: true });
      }
      if (order) {
        dispatchConfirmationEmail(order, null, null, getAppBaseUrl(req)).catch(() => {});
        recordAnalyticsEvent({
          eventType: "payment_success",
          path: "/shop/payment-success",
          label: `Payment Captured (${order.paymentMethod || "Online"})`,
          value: Number(order.totalAmount) || 0,
          paymentMethod: order.paymentMethod || order.payment_mode || "Online",
          orderId: String(order._id),
          userId: String(order.userId || ""),
          userEmail: String(order.customerEmail || ""),
          sessionId: String(req.headers["x-analytics-session"] || `user_${order.userId || "guest"}`),
          deviceType: detectDeviceFromReq(req),
          source: "server",
        }).catch(() => {});
      }
      return res.status(200).json({
        success: true,
        message: "Order confirmed",
        data: order,
        emailConfirmationDispatched: true,
      });
    }

    const order = db.orders.find((o) => o._id === orderId);
    if (order) {
      order.paymentStatus = "paid";
      order.orderStatus = "confirmed";
      dispatchConfirmationEmail(order, null, null, getAppBaseUrl(req)).catch(() => {});
      recordAnalyticsEvent({
        eventType: "payment_success",
        path: "/shop/payment-success",
        label: `Payment Captured (${order.paymentMethod || "Online"})`,
        value: Number(order.totalAmount) || 0,
        paymentMethod: order.paymentMethod || order.payment_mode || "Online",
        orderId: String(order._id),
        userId: String(order.userId || ""),
        userEmail: String(order.customerEmail || ""),
        sessionId: String(req.headers["x-analytics-session"] || `user_${order.userId || "guest"}`),
        deviceType: detectDeviceFromReq(req),
        source: "server",
      }).catch(() => {});
    }
    res.status(200).json({
      success: true,
      message: "Order confirmed",
      data: order,
      emailConfirmationDispatched: true,
    });
  } catch (e) {
    res.status(500).json({ success: false, message: e.message });
  }
});

app.get("/api/shop/order/list/:userId", async (req, res) => {
  const { userId } = req.params;
  try {
    if (isMongoConnected) {
      const orders = await Order.find({ userId }).sort({ orderDate: -1 });
      return res.status(200).json({ success: true, data: orders });
    }
    const list = db.orders.filter((o) => o.userId === userId);
    res.status(200).json({ success: true, data: list });
  } catch (e) {
    res.status(500).json({ success: false, message: e.message });
  }
});

app.get("/api/shop/order/details/:id", async (req, res) => {
  const { id } = req.params;
  try {
    let order = null;
    if (isMongoConnected) {
      if (mongoose.Types.ObjectId.isValid(id)) {
        order = await Order.findById(id);
      }
      if (!order) {
        try {
          order = await Order.findOne({
            $or: [{ _id: id }, { razorpay_order_id: id }, { paymentId: id }]
          });
        } catch (_) {}
      }
    }

    if (!order) {
      order = db.orders.find(
        (o) =>
          o._id === id ||
          String(o._id) === String(id) ||
          String(o.id) === String(id) ||
          o.razorpay_order_id === id ||
          o.paymentId === id
      );
    }

    if (!order) return res.status(404).json({ success: false, message: "Order not found" });
    res.status(200).json({ success: true, data: order });
  } catch (e) {
    res.status(500).json({ success: false, message: e.message });
  }
});

// --- RAZORPAY PAYMENT GATEWAY INTEGRATION ---
function timingSafeHexEqual(a, b) {
  if (typeof a !== "string" || typeof b !== "string") return false;
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

let cachedRazorpayClient = { keySig: "", instance: null };
const getRazorpayConfig = () => {
  const key_id = String(process.env.RAZORPAY_KEY_ID || "").trim();
  const key_secret = String(process.env.RAZORPAY_KEY_SECRET || "").trim();
  return { key_id, key_secret };
};

const getRazorpayInstance = () => {
  const { key_id, key_secret } = getRazorpayConfig();
  if (!key_id || !key_secret) return null;
  const sig = `${key_id}:${key_secret.length}`;
  if (cachedRazorpayClient.instance && cachedRazorpayClient.keySig === sig) {
    return cachedRazorpayClient.instance;
  }
  try {
    const instance = new Razorpay({ key_id, key_secret });
    cachedRazorpayClient = { keySig: sig, instance };
    return instance;
  } catch (e) {
    console.error("Razorpay SDK init error:", e.message);
    return null;
  }
};

// Helper to determine the application's base URL for email links and redirects
function getAppBaseUrl(req = null) {
  if (req) {
    const proto = req.headers["x-forwarded-proto"] || req.protocol || "https";
    const host = req.headers["x-forwarded-host"] || req.headers.host;
    if (host && !host.includes("localhost") && !host.includes("127.0.0.1")) {
      return `${proto}://${host}`;
    }
  }
  return (
    process.env.APP_URL ||
    process.env.SHARED_APP_URL ||
    "https://ais-pre-ufftsm2vrzwxjpelqx6wwl-65614466136.asia-east1.run.app"
  );
}

// Helper to automatically send Nodemailer confirmation email upon successful payment
async function dispatchConfirmationEmail(order, reqEmail = null, reqName = null, appBaseUrl = null) {
  try {
    let recipientEmail = reqEmail || order.customerEmail;
    let recipientName = reqName || order.customerName;

    // 1. Resolve from User database if userId is attached
    if (order.userId) {
      if (isMongoConnected && mongoose.Types.ObjectId.isValid(order.userId)) {
        try {
          const userDoc = await User.findById(order.userId);
          if (userDoc) {
            if (!recipientEmail || recipientEmail === "customer@example.com") {
              recipientEmail = userDoc.email;
            }
            if (userDoc.userName && userDoc.userName !== "Valued Customer" && userDoc.userName !== "Valued Patron") {
              recipientName = userDoc.userName;
            }
          }
        } catch (_) {}
      }
      if (!recipientName || recipientName === "Valued Customer" || recipientName === "Valued Patron") {
        const u = db.users.find(
          (user) => user._id === order.userId || user.id === order.userId
        );
        if (u) {
          if (!recipientEmail) recipientEmail = u.email;
          if (u.userName && u.userName !== "Valued Customer" && u.userName !== "Valued Patron") {
            recipientName = u.userName;
          }
        }
      }
    }

    if (!recipientEmail && order.addressInfo?.email) {
      recipientEmail = order.addressInfo.email;
    }

    if (!recipientEmail || recipientEmail === "customer@example.com") {
      recipientEmail =
        process.env.DEFAULT_NOTIFICATION_EMAIL || "matavasihnodevimandir@gmail.com";
    }

    // 2. Resolve username from User database by email if still empty or generic
    if (!recipientName || recipientName === "Valued Customer" || recipientName === "Valued Patron") {
      if (recipientEmail && isMongoConnected) {
        try {
          const userByEmail = await User.findOne({ email: recipientEmail.toLowerCase().trim() });
          if (userByEmail && userByEmail.userName && userByEmail.userName !== "Valued Customer" && userByEmail.userName !== "Valued Patron") {
            recipientName = userByEmail.userName;
          }
        } catch (_) {}
      }
      if (!recipientName || recipientName === "Valued Customer" || recipientName === "Valued Patron") {
        const uByEmail = db.users.find((u) => u.email?.toLowerCase() === recipientEmail?.toLowerCase());
        if (uByEmail && uByEmail.userName && uByEmail.userName !== "Valued Customer" && uByEmail.userName !== "Valued Patron") {
          recipientName = uByEmail.userName;
        }
      }
    }

    // 3. Fallback to address recipient or name
    if (!recipientName || recipientName === "Valued Customer" || recipientName === "Valued Patron") {
      if (order.addressInfo?.recipient?.trim()) {
        recipientName = order.addressInfo.recipient.trim();
      } else if (order.addressInfo?.name?.trim()) {
        recipientName = order.addressInfo.name.trim();
      }
    }

    // 4. Safe personalized username extracted from email, NEVER "Valued Patron"
    if (!recipientName || recipientName === "Valued Customer" || recipientName === "Valued Patron") {
      if (recipientEmail && recipientEmail.includes("@")) {
        recipientName = recipientEmail.split("@")[0].replace(/[^a-zA-Z0-9._-]/g, "");
      } else {
        recipientName = "Customer";
      }
    }

    order.appBaseUrl = appBaseUrl || getAppBaseUrl();

    const emailResult = await sendOrderConfirmationEmail({
      order,
      customerEmail: recipientEmail,
      customerName: recipientName,
    });

    if (emailResult.success) {
      if (isMongoConnected && typeof order.save === "function") {
        order.emailSent = true;
        order.emailSentAt = new Date();
        if (recipientEmail) order.customerEmail = recipientEmail;
        if (recipientName) order.customerName = recipientName;
        await order.save().catch(() => {});
      } else {
        order.emailSent = true;
        order.emailSentAt = new Date();
        if (recipientEmail) order.customerEmail = recipientEmail;
        if (recipientName) order.customerName = recipientName;
      }
    }
    return emailResult;
  } catch (err) {
    console.error("[Email Dispatcher] Warning:", err.message);
    return { success: false, error: err.message };
  }
}

// 1. Order Creation (Backend): Razorpay Orders API endpoint returning order_id
app.post("/api/shop/order/razorpay/create-order", async (req, res) => {
  const {
    userId,
    userEmail,
    userName,
    cartId,
    cartItems,
    addressInfo,
    totalAmount,
    subtotalAmount,
    discountAmount = 0,
    couponCode = "",
    couponApplied = false,
    currency = "INR",
  } = req.body;
  try {
    const numericTotal = Number(totalAmount);
    if (!Number.isFinite(numericTotal) || numericTotal <= 0) {
      return res.status(400).json({ success: false, message: "Invalid order amount" });
    }
    if (!Array.isArray(cartItems) || cartItems.length === 0) {
      return res.status(400).json({ success: false, message: "Cart cannot be empty" });
    }

    const allowedCurrencies = new Set(["INR", "USD"]);
    const normalizedCurrency = allowedCurrencies.has(String(currency || "INR").toUpperCase())
      ? String(currency || "INR").toUpperCase()
      : "INR";

    const sanitizedCartItems = await Promise.all(
      cartItems.map(async (ci) => {
        const rawPid =
          typeof ci.productId === "object"
            ? ci.productId?._id || ci.productId?.id || ""
            : ci.productId || "";
        let resolvedCode = sanitizeProductCode(ci.productCode || "");
        let resolvedId = String(rawPid || "");
        if (!resolvedCode && resolvedId) {
          const found = await findProductByIdentifier(resolvedId);
          if (found) {
            const norm = normalizeProduct(found);
            resolvedCode = norm.productCode;
            resolvedId = norm._id;
          }
        }
        return {
          productId: resolvedId,
          productCode: resolvedCode,
          title: String(ci.title || "Product").slice(0, 200),
          image: String(ci.image || ""),
          price: String(ci.price || "0"),
          quantity: Math.max(1, Number(ci.quantity) || 1),
          size: ci.size && String(ci.size).trim() ? String(ci.size).trim() : "M",
          isPreOrder: Boolean(ci.isPreOrder),
          preOrderReleaseDate: String(ci.preOrderReleaseDate || ""),
        };
      })
    );

    // Amount in subunits (paise/cents; Razorpay minimum is 100 subunits)
    const amountInSubunits = Math.max(100, Math.round(numericTotal * 100));
    const receipt = `rcpt_${Date.now()}_${Math.floor(Math.random() * 1000)}`;

    const { key_id, key_secret } = getRazorpayConfig();
    const rzp = getRazorpayInstance();

    if (!rzp || !key_id || !key_secret) {
      return res.status(503).json({
        success: false,
        code: "RAZORPAY_NOT_CONFIGURED",
        message:
          "Razorpay is not configured. Please add valid RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in Settings → Secrets.",
      });
    }

    let razorpayOrderId = null;
    try {
      const rzpOrder = await rzp.orders.create({
        amount: amountInSubunits,
        currency: normalizedCurrency,
        receipt,
        notes: {
          userId: String(userId || ""),
          receipt,
        },
      });
      if (!rzpOrder || !rzpOrder.id) {
        throw new Error("Razorpay did not return a valid order ID");
      }
      razorpayOrderId = rzpOrder.id;
    } catch (rzpErr) {
      const statusCode = Number(rzpErr?.statusCode) || 502;
      const errDesc =
        rzpErr?.error?.description || rzpErr?.message || "Failed to create Razorpay order";
      console.error("Razorpay Orders API error:", statusCode, errDesc);

      const isAuthFailure =
        statusCode === 401 || /authentication failed/i.test(String(errDesc));
      return res.status(isAuthFailure ? 401 : 502).json({
        success: false,
        code: isAuthFailure ? "RAZORPAY_AUTH_FAILED" : "RAZORPAY_ORDER_FAILED",
        message: isAuthFailure
          ? "Razorpay authentication failed: Your current RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET is invalid or deactivated. Generate a fresh API key pair in Razorpay Dashboard (Account & Settings → API Keys) and set RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in Settings → Secrets."
          : `Razorpay order creation failed: ${errDesc}`,
      });
    }

    if (isMongoConnected) {
      const newOrder = new Order({
        userId,
        cartId,
        cartItems: sanitizedCartItems,
        addressInfo,
        orderStatus: "pending",
        payment_mode: "Razorpay",
        paymentMethod: "Razorpay",
        payment_status: "pending",
        paymentStatus: "pending",
        totalAmount: numericTotal,
        subtotalAmount: Number(subtotalAmount) || numericTotal,
        discountAmount: Number(discountAmount) || 0,
        couponCode: couponCode ? String(couponCode).trim().toUpperCase() : "",
        couponApplied: Boolean(couponApplied),
        orderDate: new Date(),
        orderUpdateDate: new Date(),
        razorpay_order_id: razorpayOrderId,
        paymentId: "",
        payerId: `user_${userId}`,
        customerEmail: userEmail || addressInfo?.email || "",
        customerName: userName || addressInfo?.recipient || addressInfo?.name || "",
      });
      await newOrder.save();

      const dbOrderId = newOrder._id.toString();
      recordAnalyticsEvent({
        eventType: "payment_initiated",
        path: "/shop/checkout",
        label: "Razorpay Checkout Initiated",
        value: numericTotal,
        currency: normalizedCurrency,
        paymentMethod: "Razorpay",
        orderId: dbOrderId,
        userId: String(userId || ""),
        userEmail: String(userEmail || addressInfo?.email || ""),
        sessionId: String(req.headers["x-analytics-session"] || `user_${userId || "guest"}`),
        deviceType: detectDeviceFromReq(req),
        source: "server",
        meta: { itemCount: sanitizedCartItems.length, razorpayOrderId },
      }).catch(() => {});
      return res.status(201).json({
        success: true,
        order_id: razorpayOrderId,
        amount: amountInSubunits,
        currency: normalizedCurrency,
        key_id,
        dbOrderId,
      });
    }

    // In-memory fallback
    const dbOrderId = "ord_" + Date.now();
    const newOrder = {
      _id: dbOrderId,
      userId,
      cartId,
      cartItems: sanitizedCartItems,
      addressInfo,
      orderStatus: "pending",
      payment_mode: "Razorpay",
      paymentMethod: "Razorpay",
      payment_status: "pending",
      paymentStatus: "pending",
      totalAmount: numericTotal,
      subtotalAmount: Number(subtotalAmount) || numericTotal,
      discountAmount: Number(discountAmount) || 0,
      couponCode: couponCode ? String(couponCode).trim().toUpperCase() : "",
      couponApplied: Boolean(couponApplied),
      orderDate: new Date(),
      orderUpdateDate: new Date(),
      razorpay_order_id: razorpayOrderId,
      paymentId: "",
      payerId: `user_${userId}`,
      customerEmail: userEmail || addressInfo?.email || "",
      customerName: userName || addressInfo?.recipient || addressInfo?.name || "",
    };
    db.orders.unshift(newOrder);

    recordAnalyticsEvent({
      eventType: "payment_initiated",
      path: "/shop/checkout",
      label: "Razorpay Checkout Initiated",
      value: numericTotal,
      currency: normalizedCurrency,
      paymentMethod: "Razorpay",
      orderId: dbOrderId,
      userId: String(userId || ""),
      userEmail: String(userEmail || addressInfo?.email || ""),
      sessionId: String(req.headers["x-analytics-session"] || `user_${userId || "guest"}`),
      deviceType: detectDeviceFromReq(req),
      source: "server",
      meta: { itemCount: sanitizedCartItems.length, razorpayOrderId },
    }).catch(() => {});

    res.status(201).json({
      success: true,
      order_id: razorpayOrderId,
      amount: amountInSubunits,
      currency: normalizedCurrency,
      key_id,
      dbOrderId,
    });
  } catch (e) {
    console.error("Razorpay order creation error:", e);
    res.status(500).json({ success: false, message: e.message });
  }
});

// 2. Payment Verification (Backend): Strict HMAC-SHA256 verification & status update to "Paid via Razorpay"
app.post("/api/shop/order/razorpay/verify-payment", async (req, res) => {
  const {
    razorpay_order_id,
    razorpay_payment_id,
    razorpay_signature,
    orderId,
    userEmail,
    userName,
  } = req.body;
  try {
    if (
      typeof razorpay_order_id !== "string" ||
      !razorpay_order_id.trim() ||
      typeof razorpay_payment_id !== "string" ||
      !razorpay_payment_id.trim() ||
      typeof razorpay_signature !== "string" ||
      !razorpay_signature.trim()
    ) {
      return res.status(400).json({
        success: false,
        message: "Missing Razorpay order, payment, or signature credentials",
      });
    }

    const cleanRzpOrderId = razorpay_order_id.trim();
    const cleanRzpPaymentId = razorpay_payment_id.trim();
    const cleanSignature = razorpay_signature.trim();
    const cleanOrderId = typeof orderId === "string" ? orderId.trim() : "";

    const { key_secret } = getRazorpayConfig();
    if (!key_secret) {
      return res.status(503).json({
        success: false,
        message: "Razorpay secret key is not configured on the server",
      });
    }

    const expectedSignature = crypto
      .createHmac("sha256", key_secret)
      .update(`${cleanRzpOrderId}|${cleanRzpPaymentId}`)
      .digest("hex");

    if (!timingSafeHexEqual(expectedSignature, cleanSignature)) {
      return res.status(400).json({
        success: false,
        message: "Payment verification failed: Invalid Razorpay signature",
      });
    }

    let order = null;
    if (isMongoConnected) {
      if (cleanOrderId && mongoose.Types.ObjectId.isValid(cleanOrderId)) {
        order = await Order.findById(cleanOrderId);
      }
      if (!order) {
        order = await Order.findOne({ razorpay_order_id: cleanRzpOrderId });
      }
    } else {
      order =
        (cleanOrderId && db.orders.find((o) => String(o._id) === cleanOrderId)) ||
        db.orders.find((o) => o.razorpay_order_id === cleanRzpOrderId);
    }

    if (!order) {
      return res.status(404).json({ success: false, message: "Order not found" });
    }

    // Idempotency guard: if already marked paid, return success without double-deducting stock
    if (order.payment_status === "Paid via Razorpay") {
      return res.status(200).json({
        success: true,
        message: "Payment already verified",
        data: order,
        emailConfirmationDispatched: Boolean(order.emailSent),
      });
    }

    if (isMongoConnected) {
      // Update payment_status to exactly "Paid via Razorpay"
      order.payment_status = "Paid via Razorpay";
      order.paymentStatus = "Paid via Razorpay";
      order.payment_mode = "Razorpay";
      order.paymentMethod = "Razorpay";
      order.orderStatus = "confirmed";
      order.razorpay_payment_id = cleanRzpPaymentId;
      order.razorpay_signature = typeof razorpay_signature === "string" ? razorpay_signature : "";
      order.paymentId = cleanRzpPaymentId;
      order.orderUpdateDate = new Date();
      if (userEmail) order.customerEmail = userEmail;
      if (userName) order.customerName = userName;

      // Deduct inventory
      for (const item of order.cartItems) {
        try {
          if (mongoose.Types.ObjectId.isValid(item.productId)) {
            const product = await Product.findById(item.productId);
            if (product) {
              product.totalStock = Math.max(0, product.totalStock - item.quantity);
              await product.save();
            }
          }
        } catch (stkErr) {
          console.warn("Stock deduction warning:", stkErr.message);
        }
      }

      await order.save();

      // If coupon was applied, increment usedCount
      if (order.couponCode) {
        try {
          await Coupon.findOneAndUpdate(
            { code: order.couponCode.trim().toUpperCase() },
            { $inc: { usedCount: 1 } }
          );
        } catch (_) {}
      }

      // Clear cart
      if (order.cartId && mongoose.Types.ObjectId.isValid(order.cartId)) {
        await Cart.findByIdAndDelete(order.cartId);
      } else if (order.userId) {
        await Cart.findOneAndUpdate({ userId: order.userId }, { items: [] });
      }
      if (order.userId && db.cart[order.userId]) db.cart[order.userId] = [];

      // Send automated confirmation email to customer via Nodemailer
      dispatchConfirmationEmail(order, userEmail, userName, getAppBaseUrl(req)).catch((err) =>
        console.warn("Email confirmation send error:", err.message)
      );

      recordAnalyticsEvent({
        eventType: "payment_success",
        path: "/shop/payment-success",
        label: "Paid via Razorpay",
        value: Number(order.totalAmount) || 0,
        paymentMethod: "Razorpay",
        orderId: String(order._id),
        userId: String(order.userId || ""),
        userEmail: String(order.customerEmail || userEmail || ""),
        sessionId: String(req.headers["x-analytics-session"] || `user_${order.userId || "guest"}`),
        deviceType: detectDeviceFromReq(req),
        source: "server",
        meta: {
          razorpayPaymentId: cleanRzpPaymentId,
          itemCount: Array.isArray(order.cartItems) ? order.cartItems.length : 0,
        },
      }).catch(() => {});

      return res.status(200).json({
        success: true,
        message: "Payment verified successfully",
        data: order,
        emailConfirmationDispatched: true,
      });
    }

    // In-memory fallback (order already resolved and verified above)
    order.payment_status = "Paid via Razorpay";
    order.paymentStatus = "Paid via Razorpay";
    order.payment_mode = "Razorpay";
    order.paymentMethod = "Razorpay";
    order.orderStatus = "confirmed";
    order.razorpay_payment_id = cleanRzpPaymentId;
    order.razorpay_signature = typeof razorpay_signature === "string" ? razorpay_signature : "";
    order.paymentId = cleanRzpPaymentId;
    order.orderUpdateDate = new Date();
    if (userEmail) order.customerEmail = userEmail;
    if (userName) order.customerName = userName;

    // Deduct stock in memory
    for (const item of order.cartItems) {
      const prod = db.products.find((p) => p._id === item.productId);
      if (prod) {
        prod.totalStock = Math.max(0, prod.totalStock - item.quantity);
      }
    }

    if (order.userId && db.cart[order.userId]) db.cart[order.userId] = [];

    // Increment coupon used count in memory
    if (order.couponCode) {
      const coup = db.coupons.find(
        (c) => c.code.toUpperCase() === order.couponCode.trim().toUpperCase()
      );
      if (coup) coup.usedCount = (coup.usedCount || 0) + 1;
    }

    recordAnalyticsEvent({
      eventType: "payment_success",
      path: "/shop/payment-success",
      label: "Paid via Razorpay",
      value: Number(order.totalAmount) || 0,
      paymentMethod: "Razorpay",
      orderId: String(order._id),
      userId: String(order.userId || ""),
      userEmail: String(order.customerEmail || userEmail || ""),
      sessionId: String(req.headers["x-analytics-session"] || `user_${order.userId || "guest"}`),
      deviceType: detectDeviceFromReq(req),
      source: "server",
      meta: {
        razorpayPaymentId: cleanRzpPaymentId,
        itemCount: Array.isArray(order.cartItems) ? order.cartItems.length : 0,
      },
    }).catch(() => {});

    // Send automated confirmation email to customer via Nodemailer
    dispatchConfirmationEmail(order, userEmail, userName, getAppBaseUrl(req)).catch((err) =>
      console.warn("Email confirmation send error:", err.message)
    );

    res.status(200).json({
      success: true,
      message: "Payment verified successfully",
      data: order,
      emailConfirmationDispatched: true,
    });
  } catch (e) {
    console.error("Razorpay verification error:", e);
    res.status(500).json({ success: false, message: e.message });
  }
});

// --- AUTOMATED EMAIL CONFIRMATION INSPECTION & RESEND ENDPOINTS ---

// Helper: extract authenticated user from HTTP-only JWT cookie or Bearer/query token without failing immediately
function getOptionalAuthUser(req) {
  const token = extractAuthToken(req);
  if (!token) return null;
  try {
    return jwt.verify(token, JWT_SECRET);
  } catch (_) {
    return null;
  }
}

function isOrderOwnedByUser(orderObj, authUser) {
  if (!orderObj || !authUser) return false;
  if (authUser.role === "admin") return true;
  const authId = String(authUser.id || "").trim();
  const authEmail = String(authUser.email || "").trim().toLowerCase();
  const orderUserId = String(orderObj.userId || "").trim();
  const orderEmail = String(
    orderObj.customerEmail || orderObj.addressInfo?.email || ""
  )
    .trim()
    .toLowerCase();
  if (authId && orderUserId && authId === orderUserId) return true;
  if (authEmail && orderEmail && authEmail === orderEmail) return true;
  return false;
}

// View rendered confirmation email HTML or raw metadata for the authenticated user's order
app.get("/api/shop/order/email-preview/:id", async (req, res) => {
  const { id } = req.params;
  const authUser = getOptionalAuthUser(req);

  if (!authUser || !authUser.id) {
    return res.status(401).json({
      success: false,
      requiresAuth: true,
      message: "Please sign in or register to view order confirmation details.",
    });
  }

  try {
    const authId = String(authUser.id);
    const authEmail = String(authUser.email || "").trim().toLowerCase();
    let order = null;

    if (isMongoConnected) {
      if (id !== "latest") {
        if (mongoose.Types.ObjectId.isValid(id)) {
          order = await Order.findById(id);
        }
        if (!order) {
          order = await Order.findOne({
            $or: [{ razorpay_order_id: id }, { paymentId: id }],
          });
        }
      } else {
        const ownerQuery = authEmail
          ? {
              $or: [
                { userId: authId },
                { customerEmail: new RegExp(`^${authEmail.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, "i") },
              ],
            }
          : { userId: authId };
        order = await Order.findOne(ownerQuery).sort({ createdAt: -1 });
      }
    } else {
      if (id !== "latest") {
        order = db.orders.find(
          (o) =>
            String(o._id) === String(id) ||
            o.razorpay_order_id === id ||
            o.paymentId === id
        );
      } else {
        order = db.orders.find((o) => isOrderOwnedByUser(o, authUser)) || null;
      }
    }

    if (!order) {
      return res.status(404).json({
        success: false,
        message: "No orders found under your account yet.",
      });
    }

    const orderObj = order.toObject ? order.toObject() : order;
    if (!isOrderOwnedByUser(orderObj, authUser)) {
      return res.status(403).json({
        success: false,
        message: "You do not have permission to view this order receipt.",
      });
    }

    const recipientEmail =
      orderObj.customerEmail ||
      orderObj.addressInfo?.email ||
      authUser.email ||
      "";
    let recipientName =
      orderObj.customerName ||
      orderObj.addressInfo?.recipient ||
      orderObj.addressInfo?.name ||
      authUser.userName;

    if (!recipientName || recipientName === "Valued Customer" || recipientName === "Valued Patron") {
      if (orderObj.userId && isMongoConnected) {
        try {
          const uDoc = await User.findById(orderObj.userId);
          if (uDoc?.userName) recipientName = uDoc.userName;
        } catch (_) {}
      }
      if (!recipientName || recipientName === "Valued Customer" || recipientName === "Valued Patron") {
        const uMem = db.users.find(
          (u) =>
            u._id === orderObj.userId ||
            (recipientEmail && u.email?.toLowerCase() === recipientEmail.toLowerCase())
        );
        if (uMem?.userName) recipientName = uMem.userName;
      }
    }

    if (!recipientName || recipientName === "Valued Customer" || recipientName === "Valued Patron") {
      recipientName =
        recipientEmail && recipientEmail.includes("@")
          ? recipientEmail.split("@")[0].replace(/[^a-zA-Z0-9._-]/g, "")
          : "Customer";
    }

    const html = generateOrderConfirmationHtml({
      orderId: orderObj._id ? orderObj._id.toString() : orderObj.id || id,
      customerName: recipientName,
      customerEmail: recipientEmail,
      orderDate: orderObj.orderDate || new Date(),
      items: orderObj.cartItems || [],
      subtotal: orderObj.subtotalAmount || orderObj.totalAmount || 0,
      discount: orderObj.discountAmount || 0,
      couponCode: orderObj.couponCode || "",
      total: orderObj.totalAmount || 0,
      paymentMethod: orderObj.payment_mode || orderObj.paymentMethod || "Razorpay",
      paymentId: orderObj.razorpay_payment_id || orderObj.paymentId || "",
      shippingAddress: orderObj.addressInfo || {},
      appBaseUrl: getAppBaseUrl(req),
    });

    if (req.query.format === "html") {
      res.setHeader("Content-Type", "text/html");
      return res.send(html);
    }

    res.status(200).json({
      success: true,
      orderId: orderObj._id ? orderObj._id.toString() : id,
      recipientEmail,
      recipientName,
      emailSent: Boolean(orderObj.emailSent),
      emailSentAt: orderObj.emailSentAt || null,
      html,
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// Trigger a manual resend of order confirmation email (authenticated owner or admin only)
app.post("/api/shop/order/email/resend", async (req, res) => {
  const authUser = getOptionalAuthUser(req);
  if (!authUser || !authUser.id) {
    return res.status(401).json({
      success: false,
      requiresAuth: true,
      message: "Please sign in to resend order confirmation emails.",
    });
  }

  const { orderId, email, name } = req.body;
  if (!orderId) {
    return res.status(400).json({ success: false, message: "orderId is required" });
  }

  try {
    const authId = String(authUser.id);
    const authEmail = String(authUser.email || "").trim().toLowerCase();
    let order = null;

    if (isMongoConnected) {
      if (orderId !== "latest") {
        if (mongoose.Types.ObjectId.isValid(orderId)) {
          order = await Order.findById(orderId);
        }
        if (!order) {
          order = await Order.findOne({
            $or: [{ razorpay_order_id: orderId }, { paymentId: orderId }],
          });
        }
      } else {
        const ownerQuery = authEmail
          ? {
              $or: [
                { userId: authId },
                { customerEmail: new RegExp(`^${authEmail.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, "i") },
              ],
            }
          : { userId: authId };
        order = await Order.findOne(ownerQuery).sort({ createdAt: -1 });
      }
    } else {
      if (orderId !== "latest") {
        order = db.orders.find(
          (o) =>
            String(o._id) === String(orderId) ||
            o.razorpay_order_id === orderId ||
            o.paymentId === orderId
        );
      } else {
        order = db.orders.find((o) => isOrderOwnedByUser(o, authUser)) || null;
      }
    }

    if (!order) {
      return res.status(404).json({ success: false, message: "Order not found for your account" });
    }

    const orderObj = order.toObject ? order.toObject() : order;
    if (!isOrderOwnedByUser(orderObj, authUser)) {
      return res.status(403).json({
        success: false,
        message: "You do not have permission to resend this order confirmation.",
      });
    }

    const result = await dispatchConfirmationEmail(
      order,
      email || authUser.email,
      name || authUser.userName,
      getAppBaseUrl(req)
    );
    res.status(200).json({
      success: result.success,
      message: result.success
        ? `Order confirmation email sent to ${result.recipientEmail}`
        : `Email delivery status: ${result.warning || result.error}`,
      data: result,
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// Get recent audit log of sent confirmation emails
app.get("/api/shop/order/emails/sent", (req, res) => {
  const list = getSentEmailsList();
  res.status(200).json({ success: true, count: list.length, data: list });
});

// Get client in-app inbox feed of confirmation emails
app.get("/api/shop/order/emails/inbox", (req, res) => {
  const { email } = req.query;
  const list = getClientInbox(email);
  res.status(200).json({ success: true, count: list.length, data: list });
});

// View SMTP delivery settings & status
app.get("/api/shop/order/email-settings", (req, res) => {
  const config = getSmtpConfig();
  res.status(200).json({ success: true, data: config });
});

// Update SMTP settings dynamically from client UI
app.post("/api/shop/order/email-settings", async (req, res) => {
  const { host, port, user, pass, secure, from, service } = req.body;
  const updated = updateSmtpConfig({ host, port, user, pass, secure, from, service });
  const testConn = await verifySmtpConnection();
  res.status(200).json({
    success: true,
    data: updated,
    connection: testConn,
  });
});

// Send an immediate test confirmation email to client
app.post("/api/shop/order/email/test-send", async (req, res) => {
  const { targetEmail, note } = req.body;
  const resolvedTarget =
    targetEmail || process.env.DEFAULT_NOTIFICATION_EMAIL || "matavasihnodevimandir@gmail.com";
  const result = await sendTestEmail({ targetEmail: resolvedTarget, note });
  res.status(200).json({
    success: result.success,
    message: result.success
      ? `Test confirmation email dispatched to ${resolvedTarget}`
      : `Test dispatch issue: ${result.warning || result.error}`,
    data: result,
  });
});


// 3. Webhook Confirmation endpoint
app.post("/api/shop/order/razorpay/webhook", async (req, res) => {
  try {
    const webhookSecret = String(
      process.env.RAZORPAY_WEBHOOK_SECRET || process.env.RAZORPAY_KEY_SECRET || ""
    ).trim();
    const webhookSignature = String(req.headers["x-razorpay-signature"] || "").trim();

    if (!webhookSecret || !webhookSignature) {
      return res.status(400).json({ status: "missing webhook signature or secret" });
    }

    const shasum = crypto.createHmac("sha256", webhookSecret);
    shasum.update(JSON.stringify(req.body));
    const digest = shasum.digest("hex");
    if (!timingSafeHexEqual(digest, webhookSignature)) {
      return res.status(400).json({ status: "invalid signature" });
    }

    const event = req.body.event;
    if (event === "payment.captured" || event === "order.paid") {
      const paymentEntity = req.body.payload?.payment?.entity;
      const rzpOrderId = paymentEntity?.order_id;
      if (rzpOrderId) {
        if (isMongoConnected) {
          await Order.findOneAndUpdate(
            { razorpay_order_id: rzpOrderId },
            {
              payment_status: "Paid via Razorpay",
              paymentStatus: "Paid via Razorpay",
              payment_mode: "Razorpay",
              paymentMethod: "Razorpay",
              orderStatus: "confirmed",
              razorpay_payment_id: paymentEntity.id,
              orderUpdateDate: new Date(),
            }
          );
        } else {
          const ord = db.orders.find((o) => o.razorpay_order_id === rzpOrderId);
          if (ord) {
            ord.payment_status = "Paid via Razorpay";
            ord.paymentStatus = "Paid via Razorpay";
            ord.payment_mode = "Razorpay";
            ord.paymentMethod = "Razorpay";
            ord.orderStatus = "confirmed";
            ord.razorpay_payment_id = paymentEntity.id;
            ord.orderUpdateDate = new Date();
          }
        }
      }
    }

    res.status(200).json({ status: "ok" });
  } catch (e) {
    console.error("Webhook processing error:", e);
    res.status(500).json({ status: "error" });
  }
});

// --- SHOP REVIEWS ---
app.post("/api/shop/review/add", async (req, res) => {
  const { productId, userId, userName, reviewMessage, reviewValue } = req.body;
  try {
    if (isMongoConnected) {
      const newReview = new Review({
        productId,
        userId,
        userName,
        reviewMessage,
        reviewValue: Number(reviewValue),
      });
      await newReview.save();
      return res.status(201).json({ success: true, data: newReview });
    }

    const newReview = {
      _id: "rev_" + Date.now(),
      productId,
      userId,
      userName,
      reviewMessage,
      reviewValue: Number(reviewValue),
      createdAt: new Date(),
    };
    db.reviews.unshift(newReview);
    res.status(201).json({ success: true, data: newReview });
  } catch (e) {
    res.status(500).json({ success: false, message: e.message });
  }
});

app.get("/api/shop/review/:productId", async (req, res) => {
  const { productId } = req.params;
  try {
    if (isMongoConnected) {
      const reviews = await Review.find({ productId }).sort({ createdAt: -1 });
      return res.status(200).json({ success: true, data: reviews });
    }
    const list = db.reviews.filter((r) => r.productId === productId);
    res.status(200).json({ success: true, data: list });
  } catch (e) {
    res.status(500).json({ success: false, message: e.message });
  }
});

// --- SHOP SEARCH ---
app.get("/api/shop/search/:keyword", async (req, res) => {
  const keyword = (req.params.keyword || "").trim();
  if (!keyword) {
    return res.status(200).json({ success: true, data: [] });
  }

  try {
    if (isMongoConnected) {
      const regEx = new RegExp(keyword, "i");
      const searchResults = await Product.find({
        $or: [{ title: regEx }, { description: regEx }, { category: regEx }, { brand: regEx }],
      });
      return res.status(200).json({
        success: true,
        data: searchResults.map(normalizeProduct),
      });
    }

    const kw = keyword.toLowerCase();
    const searchResults = db.products.filter(
      (p) =>
        (p.title || "").toLowerCase().includes(kw) ||
        (p.description || "").toLowerCase().includes(kw) ||
        (p.category || "").toLowerCase().includes(kw) ||
        (p.brand || "").toLowerCase().includes(kw)
    );
    res.status(200).json({ success: true, data: searchResults.map(normalizeProduct) });
  } catch (e) {
    res.status(500).json({ success: false, message: e.message });
  }
});

// --- COMMON FEATURE / HERO BANNERS (Light & Dark Mode + Desktop/Mobile) ---
const VALID_BANNER_THEMES = new Set(["light", "dark"]);
const VALID_BANNER_DEVICES = new Set(["desktop", "mobile"]);
const VALID_BANNER_FOCALS = new Set(["top", "center", "bottom"]);

function normalizeFeatureBanner(doc) {
  if (!doc) return null;
  const obj = doc.toObject ? doc.toObject() : { ...doc };
  const cleanImage = String(obj.image || "").trim();
  if (!cleanImage) return null;
  const rawTheme = String(obj.theme || "").trim().toLowerCase();
  const theme = VALID_BANNER_THEMES.has(rawTheme) ? rawTheme : "unassigned";
  const rawDevice = String(obj.device || "desktop").trim().toLowerCase();
  const device = VALID_BANNER_DEVICES.has(rawDevice) ? rawDevice : "desktop";
  const rawFocal = String(obj.focalPoint || "top").trim().toLowerCase();
  const focalPoint = VALID_BANNER_FOCALS.has(rawFocal) ? rawFocal : "top";
  return {
    _id: obj._id ? String(obj._id) : String(obj.id || ""),
    image: cleanImage,
    theme,
    device,
    focalPoint,
    isActive: theme === "unassigned" ? false : obj.isActive !== false,
    label: String(obj.label || "").trim(),
    createdAt: obj.createdAt || null,
    updatedAt: obj.updatedAt || null,
  };
}

function buildActiveBannersMap(banners) {
  const activeBanners = {
    light: { desktop: null, mobile: null },
    dark: { desktop: null, mobile: null },
  };
  for (const item of banners) {
    if (!item || !item.isActive) continue;
    if (item.theme === "light" || item.theme === "dark") {
      if (item.device === "desktop" && !activeBanners[item.theme].desktop) {
        activeBanners[item.theme].desktop = item;
      } else if (item.device === "mobile" && !activeBanners[item.theme].mobile) {
        activeBanners[item.theme].mobile = item;
      }
    }
  }
  return activeBanners;
}

app.post("/api/common/feature/add", async (req, res) => {
  const cleanImage = String(req.body?.image || "").trim();
  if (!cleanImage) {
    return res.status(400).json({
      success: false,
      message: "A valid image URL is required.",
    });
  }

  const rawTheme = String(req.body?.theme || "light").trim().toLowerCase();
  const theme = VALID_BANNER_THEMES.has(rawTheme) ? rawTheme : "light";
  const rawDevice = String(req.body?.device || "desktop").trim().toLowerCase();
  const device = VALID_BANNER_DEVICES.has(rawDevice) ? rawDevice : "desktop";
  const rawFocal = String(req.body?.focalPoint || "top").trim().toLowerCase();
  const focalPoint = VALID_BANNER_FOCALS.has(rawFocal) ? rawFocal : "top";
  const label = String(req.body?.label || "").trim().slice(0, 120);
  const setActive = req.body?.setActive !== false;

  try {
    if (isMongoConnected) {
      if (setActive) {
        await Feature.updateMany({ theme, device }, { $set: { isActive: false } });
      }
      const feat = new Feature({
        image: cleanImage,
        theme,
        device,
        focalPoint,
        isActive: setActive,
        label,
      });
      await feat.save();
      return res.status(201).json({
        success: true,
        data: normalizeFeatureBanner(feat),
      });
    }

    if (setActive) {
      db.features = db.features.map((f) =>
        f.theme === theme && (f.device || "desktop") === device
          ? { ...f, isActive: false }
          : f
      );
    }
    const feature = {
      _id: "feat_" + Date.now(),
      image: cleanImage,
      theme,
      device,
      focalPoint,
      isActive: setActive,
      label,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    db.features.unshift(feature);
    res.status(201).json({ success: true, data: normalizeFeatureBanner(feature) });
  } catch (e) {
    res.status(500).json({ success: false, message: e.message });
  }
});

app.get("/api/common/feature/get", async (req, res) => {
  try {
    let rawList = [];
    if (isMongoConnected) {
      rawList = await Feature.find({}).sort({ updatedAt: -1, createdAt: -1 });
    } else {
      rawList = [...(db.features || [])];
    }

    const normalized = rawList
      .map(normalizeFeatureBanner)
      .filter(Boolean);

    res.status(200).json({
      success: true,
      data: normalized,
      activeBanners: buildActiveBannersMap(normalized),
    });
  } catch (e) {
    res.status(500).json({ success: false, message: e.message });
  }
});

app.put("/api/common/feature/update/:id", async (req, res) => {
  const { id } = req.params;
  if (!id) {
    return res.status(400).json({ success: false, message: "Banner ID is required." });
  }

  try {
    const updates = {};
    if (req.body?.image !== undefined) {
      const cleanImage = String(req.body.image || "").trim();
      if (!cleanImage) {
        return res.status(400).json({ success: false, message: "Image URL cannot be empty." });
      }
      updates.image = cleanImage;
    }
    if (req.body?.theme !== undefined) {
      const rawTheme = String(req.body.theme || "").trim().toLowerCase();
      if (!VALID_BANNER_THEMES.has(rawTheme)) {
        return res.status(400).json({ success: false, message: "Theme must be light or dark." });
      }
      updates.theme = rawTheme;
    }
    if (req.body?.device !== undefined) {
      const rawDevice = String(req.body.device || "").trim().toLowerCase();
      if (!VALID_BANNER_DEVICES.has(rawDevice)) {
        return res.status(400).json({ success: false, message: "Device must be desktop or mobile." });
      }
      updates.device = rawDevice;
    }
    if (req.body?.focalPoint !== undefined) {
      const rawFocal = String(req.body.focalPoint || "").trim().toLowerCase();
      if (!VALID_BANNER_FOCALS.has(rawFocal)) {
        return res.status(400).json({ success: false, message: "Focal point must be top, center, or bottom." });
      }
      updates.focalPoint = rawFocal;
    }
    if (req.body?.label !== undefined) {
      updates.label = String(req.body.label || "").trim().slice(0, 120);
    }
    if (req.body?.isActive !== undefined) {
      updates.isActive = Boolean(req.body.isActive);
    }

    if (isMongoConnected && mongoose.Types.ObjectId.isValid(id)) {
      const existing = await Feature.findById(id);
      if (!existing) {
        return res.status(404).json({ success: false, message: "Banner not found." });
      }

      const targetTheme = updates.theme || existing.theme || "light";
      const targetDevice = updates.device || existing.device || "desktop";
      const willBeActive =
        updates.isActive !== undefined ? updates.isActive : existing.isActive !== false;

      if (willBeActive && VALID_BANNER_THEMES.has(targetTheme)) {
        await Feature.updateMany(
          { _id: { $ne: id }, theme: targetTheme, device: targetDevice },
          { $set: { isActive: false } }
        );
      }

      if (!existing.theme && !updates.theme && willBeActive) {
        updates.theme = targetTheme;
      }
      if (!existing.device && !updates.device) {
        updates.device = targetDevice;
      }

      const updated = await Feature.findByIdAndUpdate(
        id,
        { $set: updates },
        { new: true }
      );
      return res.status(200).json({
        success: true,
        data: normalizeFeatureBanner(updated),
      });
    }

    const idx = db.features.findIndex((f) => String(f._id) === String(id));
    if (idx === -1) {
      return res.status(404).json({ success: false, message: "Banner not found." });
    }
    const existing = db.features[idx];
    const targetTheme = updates.theme || existing.theme || "light";
    const targetDevice = updates.device || existing.device || "desktop";
    const willBeActive =
      updates.isActive !== undefined ? updates.isActive : existing.isActive !== false;

    if (willBeActive && VALID_BANNER_THEMES.has(targetTheme)) {
      db.features = db.features.map((f) =>
        String(f._id) !== String(id) &&
        f.theme === targetTheme &&
        (f.device || "desktop") === targetDevice
          ? { ...f, isActive: false }
          : f
      );
    }

    db.features[idx] = {
      ...existing,
      ...updates,
      theme: updates.theme || existing.theme || (willBeActive ? targetTheme : undefined),
      device: targetDevice,
      updatedAt: new Date().toISOString(),
    };

    res.status(200).json({
      success: true,
      data: normalizeFeatureBanner(db.features[idx]),
    });
  } catch (e) {
    res.status(500).json({ success: false, message: e.message });
  }
});

app.delete("/api/common/feature/delete/:id", async (req, res) => {
  const { id } = req.params;
  if (!id) {
    return res.status(400).json({ success: false, message: "Banner ID is required." });
  }
  try {
    if (isMongoConnected && mongoose.Types.ObjectId.isValid(id)) {
      const deleted = await Feature.findByIdAndDelete(id);
      if (!deleted) {
        return res.status(404).json({ success: false, message: "Banner not found." });
      }
      return res.status(200).json({ success: true, message: "Banner deleted." });
    }

    const beforeLen = db.features.length;
    db.features = db.features.filter((f) => String(f._id) !== String(id));
    if (db.features.length === beforeLen) {
      return res.status(404).json({ success: false, message: "Banner not found." });
    }
    res.status(200).json({ success: true, message: "Banner deleted." });
  } catch (e) {
    res.status(500).json({ success: false, message: e.message });
  }
});

// --- COUPON MANAGEMENT API (Admin & Shop) ---

// Helper to normalize coupon objects
function normalizeCoupon(c) {
  if (!c) return null;
  const obj = c.toObject ? c.toObject() : { ...c };
  return {
    _id: obj._id ? obj._id.toString() : obj.id,
    code: (obj.code || "").toUpperCase(),
    title: obj.title || "",
    discountType: obj.discountType || "percentage",
    discountValue: Number(obj.discountValue) || 0,
    minOrderAmount: Number(obj.minOrderAmount) || 0,
    maxDiscountAmount: Number(obj.maxDiscountAmount) || 0,
    usageLimit: Number(obj.usageLimit) || 0,
    usedCount: Number(obj.usedCount) || 0,
    expiryDate: obj.expiryDate || null,
    isActive: obj.isActive !== undefined ? Boolean(obj.isActive) : true,
    createdAt: obj.createdAt || new Date(),
    updatedAt: obj.updatedAt || new Date(),
  };
}

// 1. Admin: Get all coupons
app.get("/api/admin/coupons", async (req, res) => {
  try {
    if (isMongoConnected) {
      const coupons = await Coupon.find({}).sort({ createdAt: -1 });
      return res.status(200).json({
        success: true,
        data: coupons.map(normalizeCoupon),
      });
    }
    const sorted = [...(db.coupons || [])].sort(
      (a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0)
    );
    res.status(200).json({
      success: true,
      data: sorted.map(normalizeCoupon),
    });
  } catch (e) {
    res.status(500).json({ success: false, message: e.message });
  }
});

// 2. Admin: Add a new coupon
app.post("/api/admin/coupons", async (req, res) => {
  const {
    code,
    title,
    discountType = "percentage",
    discountValue,
    minOrderAmount = 0,
    maxDiscountAmount = 0,
    usageLimit = 0,
    expiryDate = null,
    isActive = true,
  } = req.body;

  try {
    if (!code || !code.trim()) {
      return res.status(400).json({ success: false, message: "Coupon code is required" });
    }
    if (discountValue === undefined || Number(discountValue) <= 0) {
      return res.status(400).json({ success: false, message: "A valid discount value is required" });
    }

    const cleanCode = code.trim().toUpperCase();

    if (isMongoConnected) {
      const existing = await Coupon.findOne({ code: cleanCode });
      if (existing) {
        return res.status(400).json({ success: false, message: `Coupon '${cleanCode}' already exists` });
      }

      const newCoupon = new Coupon({
        code: cleanCode,
        title: title ? title.trim() : "",
        discountType: discountType === "fixed" ? "fixed" : "percentage",
        discountValue: Number(discountValue),
        minOrderAmount: Number(minOrderAmount) || 0,
        maxDiscountAmount: Number(maxDiscountAmount) || 0,
        usageLimit: Number(usageLimit) || 0,
        usedCount: 0,
        expiryDate: expiryDate ? new Date(expiryDate) : null,
        isActive: Boolean(isActive),
      });

      await newCoupon.save();
      return res.status(201).json({
        success: true,
        message: "Coupon created successfully in database",
        data: normalizeCoupon(newCoupon),
      });
    }

    // In-memory fallback
    const existing = db.coupons.find((c) => c.code.toUpperCase() === cleanCode);
    if (existing) {
      return res.status(400).json({ success: false, message: `Coupon '${cleanCode}' already exists` });
    }

    const newCoupon = {
      _id: "coup_" + Date.now(),
      code: cleanCode,
      title: title ? title.trim() : "",
      discountType: discountType === "fixed" ? "fixed" : "percentage",
      discountValue: Number(discountValue),
      minOrderAmount: Number(minOrderAmount) || 0,
      maxDiscountAmount: Number(maxDiscountAmount) || 0,
      usageLimit: Number(usageLimit) || 0,
      usedCount: 0,
      expiryDate: expiryDate ? new Date(expiryDate) : null,
      isActive: Boolean(isActive),
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    db.coupons.unshift(newCoupon);

    res.status(201).json({
      success: true,
      message: "Coupon created successfully",
      data: normalizeCoupon(newCoupon),
    });
  } catch (e) {
    res.status(500).json({ success: false, message: e.message });
  }
});

// 3. Admin: Update a coupon
app.put("/api/admin/coupons/:id", async (req, res) => {
  const { id } = req.params;
  const {
    code,
    title,
    discountType,
    discountValue,
    minOrderAmount,
    maxDiscountAmount,
    usageLimit,
    expiryDate,
    isActive,
  } = req.body;

  try {
    const updateData = {};
    if (code) updateData.code = code.trim().toUpperCase();
    if (title !== undefined) updateData.title = title.trim();
    if (discountType) updateData.discountType = discountType;
    if (discountValue !== undefined) updateData.discountValue = Number(discountValue);
    if (minOrderAmount !== undefined) updateData.minOrderAmount = Number(minOrderAmount);
    if (maxDiscountAmount !== undefined) updateData.maxDiscountAmount = Number(maxDiscountAmount);
    if (usageLimit !== undefined) updateData.usageLimit = Number(usageLimit);
    if (expiryDate !== undefined) updateData.expiryDate = expiryDate ? new Date(expiryDate) : null;
    if (isActive !== undefined) updateData.isActive = Boolean(isActive);

    if (isMongoConnected) {
      let updated = null;
      if (mongoose.Types.ObjectId.isValid(id)) {
        updated = await Coupon.findByIdAndUpdate(id, updateData, { new: true });
      }
      if (!updated) {
        updated = await Coupon.findOneAndUpdate({ _id: id }, updateData, { new: true });
      }
      if (!updated) {
        return res.status(404).json({ success: false, message: "Coupon not found" });
      }
      return res.status(200).json({
        success: true,
        message: "Coupon updated successfully in database",
        data: normalizeCoupon(updated),
      });
    }

    const idx = db.coupons.findIndex((c) => c._id === id);
    if (idx === -1) {
      return res.status(404).json({ success: false, message: "Coupon not found" });
    }

    db.coupons[idx] = { ...db.coupons[idx], ...updateData, updatedAt: new Date() };
    res.status(200).json({
      success: true,
      message: "Coupon updated successfully",
      data: normalizeCoupon(db.coupons[idx]),
    });
  } catch (e) {
    res.status(500).json({ success: false, message: e.message });
  }
});

// 4. Admin: Delete a coupon
app.delete("/api/admin/coupons/:id", async (req, res) => {
  const { id } = req.params;
  try {
    if (isMongoConnected) {
      if (mongoose.Types.ObjectId.isValid(id)) {
        await Coupon.findByIdAndDelete(id);
      } else {
        await Coupon.findOneAndDelete({ _id: id });
      }
      return res.status(200).json({ success: true, message: "Coupon deleted successfully" });
    }

    db.coupons = db.coupons.filter((c) => c._id !== id);
    res.status(200).json({ success: true, message: "Coupon deleted successfully" });
  } catch (e) {
    res.status(500).json({ success: false, message: e.message });
  }
});

// 5. Customer/Shop: Get all currently active and valid coupons (for customer view & suggestions)
app.get("/api/shop/coupons/active", async (req, res) => {
  try {
    const now = new Date();
    if (isMongoConnected) {
      const activeCoupons = await Coupon.find({
        isActive: true,
        $or: [{ expiryDate: null }, { expiryDate: { $gt: now } }],
      }).sort({ discountValue: -1 });

      return res.status(200).json({
        success: true,
        data: activeCoupons.map(normalizeCoupon),
      });
    }

    const activeCoupons = (db.coupons || [])
      .filter((c) => {
        if (!c.isActive) return false;
        if (c.expiryDate && new Date(c.expiryDate) <= now) return false;
        if (c.usageLimit > 0 && (c.usedCount || 0) >= c.usageLimit) return false;
        return true;
      })
      .map(normalizeCoupon);

    res.status(200).json({
      success: true,
      data: activeCoupons,
    });
  } catch (e) {
    res.status(500).json({ success: false, message: e.message });
  }
});

// 6. Customer/Shop: Validate and calculate discount for coupon at checkout
app.post("/api/shop/coupons/validate", async (req, res) => {
  const { code, userId } = req.body;
  try {
    if (!code || !code.trim()) {
      return res.status(400).json({ success: false, message: "Please enter a coupon code" });
    }

    const cleanCode = code.trim().toUpperCase();

    // Accept cartTotal, orderAmount, totalAmount, subtotal, or amount
    let orderTotal = Number(
      req.body.orderAmount !== undefined
        ? req.body.orderAmount
        : req.body.cartTotal !== undefined
        ? req.body.cartTotal
        : req.body.totalAmount !== undefined
        ? req.body.totalAmount
        : req.body.subtotal !== undefined
        ? req.body.subtotal
        : req.body.amount || 0
    ) || 0;

    // Fallback: If orderTotal is 0 or not provided, compute directly from the user's cart in DB
    if (orderTotal <= 0 && userId) {
      try {
        const userCart = await populateCart(userId);
        if (userCart && userCart.items && userCart.items.length > 0) {
          orderTotal = userCart.items.reduce((sum, it) => {
            const price = Number(it.salePrice) > 0 ? Number(it.salePrice) : Number(it.price) || 0;
            return sum + price * (Number(it.quantity) || 1);
          }, 0);
        }
      } catch (cartErr) {
        console.warn("Could not calculate cart total from DB:", cartErr.message);
      }
    }

    let coupon = null;
    if (isMongoConnected) {
      coupon = await Coupon.findOne({ code: cleanCode });
    } else {
      coupon = (db.coupons || []).find((c) => c.code.toUpperCase() === cleanCode);
    }

    if (!coupon) {
      return res.status(404).json({
        success: false,
        message: `Coupon code '${cleanCode}' is invalid or does not exist.`,
      });
    }

    // Check if active
    if (!coupon.isActive) {
      return res.status(400).json({
        success: false,
        message: `Coupon code '${cleanCode}' is currently deactivated.`,
      });
    }

    // Check expiry
    if (coupon.expiryDate && new Date(coupon.expiryDate) <= new Date()) {
      return res.status(400).json({
        success: false,
        message: `Coupon code '${cleanCode}' expired on ${new Date(coupon.expiryDate).toLocaleDateString()}.`,
      });
    }

    // Check usage limit
    if (coupon.usageLimit > 0 && (coupon.usedCount || 0) >= coupon.usageLimit) {
      return res.status(400).json({
        success: false,
        message: `Coupon code '${cleanCode}' has reached its maximum usage limit.`,
      });
    }

    // Check minimum order amount
    if (coupon.minOrderAmount > 0 && orderTotal < coupon.minOrderAmount) {
      return res.status(400).json({
        success: false,
        message: `Minimum order amount of ₹${coupon.minOrderAmount} required to use '${cleanCode}'. Your cart total is ₹${orderTotal.toFixed(2)}.`,
      });
    }

    // Calculate discount amount
    let discount = 0;
    if (coupon.discountType === "percentage") {
      discount = (orderTotal * Number(coupon.discountValue)) / 100;
      if (coupon.maxDiscountAmount > 0 && discount > coupon.maxDiscountAmount) {
        discount = coupon.maxDiscountAmount;
      }
    } else {
      // Fixed discount
      discount = Number(coupon.discountValue);
      if (discount > orderTotal) {
        discount = orderTotal;
      }
    }

    // Round discount to 2 decimal places
    discount = Math.round(discount * 100) / 100;
    const finalTotal = Math.max(0, Math.round((orderTotal - discount) * 100) / 100);

    recordAnalyticsEvent({
      eventType: "coupon_applied",
      path: "/shop/checkout",
      label: cleanCode,
      value: discount,
      sessionId: String(req.headers["x-analytics-session"] || "checkout_coupon"),
      deviceType: detectDeviceFromReq(req),
      source: "server",
      meta: { orderTotal, finalTotal },
    }).catch(() => {});

    return res.status(200).json({
      success: true,
      message: `Coupon '${cleanCode}' applied successfully! Saved ₹${discount.toFixed(2)}.`,
      data: {
        coupon: normalizeCoupon(coupon),
        code: cleanCode,
        title: coupon.title || "",
        discountType: coupon.discountType,
        discountValue: Number(coupon.discountValue),
        minOrderAmount: Number(coupon.minOrderAmount) || 0,
        maxDiscountAmount: Number(coupon.maxDiscountAmount) || 0,
        discountAmount: discount,
        subtotal: orderTotal,
        finalTotal,
      },
    });
  } catch (e) {
    res.status(500).json({ success: false, message: e.message });
  }
});

// --- REAL-TIME SITE ANALYTICS ENGINE & AI PERFORMANCE INTELLIGENCE ---
const ALLOWED_ANALYTICS_EVENTS = new Set([
  "page_view",
  "click",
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
  "order_completed",
  "runway_view",
  "coupon_applied",
]);

const analyticsSseClients = new Set();

function detectDeviceFromReq(req, providedDevice) {
  if (providedDevice === "mobile" || providedDevice === "tablet" || providedDevice === "desktop") {
    return providedDevice;
  }
  const ua = String(req?.headers?.["user-agent"] || "").toLowerCase();
  if (/ipad|tablet|playbook|silk/i.test(ua)) return "tablet";
  if (/mobile|iphone|ipod|android|blackberry|mini|windows\sce|palm/i.test(ua)) return "mobile";
  return "desktop";
}

function broadcastAnalyticsEvent(savedEvent) {
  if (!analyticsSseClients.size) return;
  const payload = `data: ${JSON.stringify({ type: "event", event: savedEvent })}\n\n`;
  for (const res of analyticsSseClients) {
    try {
      res.write(payload);
    } catch (_) {
      analyticsSseClients.delete(res);
    }
  }
}

async function recordAnalyticsEvent(raw) {
  if (!raw || !ALLOWED_ANALYTICS_EVENTS.has(raw.eventType)) return null;

  const cleanPath = String(raw.path || "/").trim().slice(0, 240);
  // Never pollute storefront analytics with admin panel browsing
  if (cleanPath.startsWith("/admin")) return null;

  const doc = {
    eventType: raw.eventType,
    path: cleanPath,
    label: String(raw.label || "").trim().slice(0, 180),
    elementTag: String(raw.elementTag || "").trim().slice(0, 40),
    productId: String(raw.productId || "").trim().slice(0, 100),
    productTitle: String(raw.productTitle || "").trim().slice(0, 180),
    category: String(raw.category || "").trim().slice(0, 80),
    value: Number.isFinite(Number(raw.value)) ? Math.max(0, Number(raw.value)) : 0,
    quantity: Number.isFinite(Number(raw.quantity)) ? Math.max(1, Number(raw.quantity)) : 1,
    currency: String(raw.currency || "INR").trim().slice(0, 10),
    paymentMethod: String(raw.paymentMethod || "").trim().slice(0, 50),
    orderId: String(raw.orderId || "").trim().slice(0, 100),
    userId: String(raw.userId || "").trim().slice(0, 100),
    userEmail: String(raw.userEmail || "").trim().slice(0, 140),
    sessionId: String(raw.sessionId || "").trim().slice(0, 100),
    deviceType:
      raw.deviceType === "mobile" || raw.deviceType === "tablet" || raw.deviceType === "desktop"
        ? raw.deviceType
        : "desktop",
    referrer: String(raw.referrer || "").trim().slice(0, 240),
    source: raw.source === "server" ? "server" : "client",
    meta: raw.meta && typeof raw.meta === "object" ? raw.meta : {},
  };

  let saved;
  if (isMongoConnected) {
    const created = await AnalyticsEvent.create(doc);
    saved = created.toObject ? created.toObject() : created;
  } else {
    saved = {
      _id: `evt_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      ...doc,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    db.analyticsEvents.unshift(saved);
    if (db.analyticsEvents.length > 10000) {
      db.analyticsEvents.length = 10000;
    }
  }

  broadcastAnalyticsEvent({
    id: String(saved._id),
    eventType: saved.eventType,
    path: saved.path,
    label: saved.label,
    productId: saved.productId,
    productTitle: saved.productTitle,
    category: saved.category,
    value: saved.value,
    paymentMethod: saved.paymentMethod,
    orderId: saved.orderId,
    userId: saved.userId,
    sessionId: saved.sessionId,
    deviceType: saved.deviceType,
    source: saved.source,
    createdAt: saved.createdAt || new Date().toISOString(),
  });

  return saved;
}

function requireAdminAnalyticsAuth(req, res, next) {
  const authUser = getOptionalAuthUser(req);
  if (!authUser || String(authUser.role || "").toLowerCase() !== "admin") {
    return res.status(401).json({
      success: false,
      requiresReauth: true,
      message: "Admin session expired or missing. Please sign in again to access site analytics.",
    });
  }
  req.adminUser = authUser;
  next();
}

function getAnalyticsRangeWindow(rangeParam) {
  const normalized = String(rangeParam || "30d").toLowerCase();
  const now = new Date();
  if (normalized === "24h") {
    return { range: "24h", startDate: new Date(now.getTime() - 24 * 60 * 60 * 1000) };
  }
  if (normalized === "7d") {
    return { range: "7d", startDate: new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000) };
  }
  if (normalized === "all") {
    return { range: "all", startDate: null };
  }
  return { range: "30d", startDate: new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000) };
}

function isOrderPaid(order) {
  const ps = String(order?.payment_status || order?.paymentStatus || "").toLowerCase();
  const os = String(order?.orderStatus || "").toLowerCase();
  return (
    ps.includes("paid") ||
    ps === "completed" ||
    ps === "captured" ||
    ps === "success" ||
    os === "confirmed" ||
    os === "delivered"
  );
}

async function buildAnalyticsOverview(rangeParam = "30d") {
  const { range, startDate } = getAnalyticsRangeWindow(rangeParam);
  const now = new Date();
  const activeCutoff = new Date(now.getTime() - 5 * 60 * 1000);

  let events = [];
  let orders = [];
  let products = [];
  let usersCount = 0;
  let wishlistCurrentTotal = 0;
  let activeCartsCount = 0;

  if (isMongoConnected) {
    const eventFilter = startDate ? { createdAt: { $gte: startDate } } : {};
    const orderFilter = startDate
      ? { $or: [{ orderDate: { $gte: startDate } }, { createdAt: { $gte: startDate } }] }
      : {};

    const [evDocs, ordDocs, prodDocs, uCount, wlDocs, cartDocs] = await Promise.all([
      AnalyticsEvent.find(eventFilter).sort({ createdAt: -1 }).limit(25000).lean(),
      Order.find(orderFilter).sort({ orderDate: -1 }).lean(),
      Product.find({}).lean(),
      User.countDocuments({}),
      Wishlist.find({}).lean(),
      Cart.find({}).lean(),
    ]);

    events = evDocs;
    orders = ordDocs;
    products = prodDocs;
    usersCount = uCount;
    wishlistCurrentTotal = wlDocs.reduce(
      (sum, w) => sum + (Array.isArray(w.items) ? w.items.length : 0),
      0
    );
    activeCartsCount = cartDocs.filter(
      (c) => Array.isArray(c.items) && c.items.length > 0
    ).length;
  } else {
    events = db.analyticsEvents.filter(
      (e) => !startDate || new Date(e.createdAt) >= startDate
    );
    orders = db.orders.filter(
      (o) => !startDate || new Date(o.orderDate || o.createdAt || now) >= startDate
    );
    products = db.products;
    usersCount = db.users.length;
    wishlistCurrentTotal = Object.values(db.wishlist).reduce(
      (sum, arr) => sum + (Array.isArray(arr) ? arr.length : 0),
      0
    );
    activeCartsCount = Object.values(db.cart).filter(
      (arr) => Array.isArray(arr) && arr.length > 0
    ).length;
  }

  // Event counters
  const counts = {
    page_view: 0,
    click: 0,
    product_view: 0,
    add_to_cart: 0,
    remove_from_cart: 0,
    wishlist_save: 0,
    wishlist_remove: 0,
    search: 0,
    checkout_start: 0,
    payment_initiated: 0,
    payment_success: 0,
    payment_failed: 0,
    order_completed: 0,
    runway_view: 0,
    coupon_applied: 0,
  };

  const sessionSet = new Set();
  const activeSessionSet = new Set();
  const deviceCounts = { desktop: 0, mobile: 0, tablet: 0 };
  const pageMap = new Map();
  const clickMap = new Map();
  const searchMap = new Map();
  const productMetrics = new Map();

  // Seed product map with catalog items so inventory & metadata stay accurate
  for (const prod of products) {
    const pid = String(prod._id || prod.id || "");
    if (!pid) continue;
    const img =
      typeof prod.image === "string"
        ? prod.image
        : prod.image?.url || (Array.isArray(prod.images) ? prod.images[0] : "") || "";
    const cat =
      typeof prod.category === "string"
        ? prod.category
        : prod.category?.name || (Array.isArray(prod.categories) ? prod.categories[0] : "") || "Collection";
    productMetrics.set(pid, {
      productId: pid,
      title: prod.title || "Untitled Piece",
      category: cat,
      image: img,
      price: Number(prod.salePrice > 0 ? prod.salePrice : prod.price || 0),
      stock: Number(prod.totalStock ?? 0),
      views: 0,
      clicks: 0,
      addToCart: 0,
      saved: 0,
      orders: 0,
      revenue: 0,
    });
  }

  const ensureProductMetric = (pid, fallbackTitle = "", fallbackCat = "") => {
    const key = String(pid || "").trim();
    if (!key) return null;
    if (!productMetrics.has(key)) {
      productMetrics.set(key, {
        productId: key,
        title: fallbackTitle || `Product ${key.slice(-6)}`,
        category: fallbackCat || "Collection",
        image: "",
        price: 0,
        stock: 0,
        views: 0,
        clicks: 0,
        addToCart: 0,
        saved: 0,
        orders: 0,
        revenue: 0,
      });
    }
    return productMetrics.get(key);
  };

  // Time-series bucket setup
  const timeBuckets = new Map();
  const formatBucketKey = (dateObj) => {
    const d = new Date(dateObj);
    if (range === "24h") {
      return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-${String(d.getUTCDate()).padStart(2, "0")}T${String(d.getUTCHours()).padStart(2, "0")}`;
    }
    return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-${String(d.getUTCDate()).padStart(2, "0")}`;
  };

  const formatBucketLabel = (dateObj) => {
    const d = new Date(dateObj);
    if (range === "24h") {
      return `${String(d.getHours()).padStart(2, "0")}:00`;
    }
    return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
  };

  // Pre-seed continuous timeline for 24h / 7d / 30d so charts always render cleanly
  if (range === "24h") {
    for (let i = 23; i >= 0; i--) {
      const slot = new Date(now.getTime() - i * 60 * 60 * 1000);
      const key = formatBucketKey(slot);
      timeBuckets.set(key, {
        bucket: key,
        label: formatBucketLabel(slot),
        pageViews: 0,
        clicks: 0,
        addToCart: 0,
        saved: 0,
        orders: 0,
        revenue: 0,
      });
    }
  } else if (range === "7d" || range === "30d") {
    const days = range === "7d" ? 7 : 30;
    for (let i = days - 1; i >= 0; i--) {
      const slot = new Date(now.getTime() - i * 24 * 60 * 60 * 1000);
      const key = formatBucketKey(slot);
      timeBuckets.set(key, {
        bucket: key,
        label: formatBucketLabel(slot),
        pageViews: 0,
        clicks: 0,
        addToCart: 0,
        saved: 0,
        orders: 0,
        revenue: 0,
      });
    }
  }

  const getOrCreateBucket = (dateVal) => {
    const d = new Date(dateVal || now);
    const key = formatBucketKey(d);
    if (!timeBuckets.has(key)) {
      timeBuckets.set(key, {
        bucket: key,
        label: formatBucketLabel(d),
        pageViews: 0,
        clicks: 0,
        addToCart: 0,
        saved: 0,
        orders: 0,
        revenue: 0,
      });
    }
    return timeBuckets.get(key);
  };

  for (const ev of events) {
    const t = ev.eventType;
    if (counts[t] !== undefined) counts[t] += 1;

    const sid = String(ev.sessionId || ev.userId || "").trim();
    if (sid) {
      sessionSet.add(sid);
      if (new Date(ev.createdAt) >= activeCutoff) {
        activeSessionSet.add(sid);
      }
    }

    const dev = ev.deviceType === "mobile" || ev.deviceType === "tablet" ? ev.deviceType : "desktop";
    deviceCounts[dev] += 1;

    const b = getOrCreateBucket(ev.createdAt);
    if (t === "page_view") {
      b.pageViews += 1;
      const pKey = ev.path || "/";
      const pEntry = pageMap.get(pKey) || { path: pKey, views: 0, clicks: 0 };
      pEntry.views += 1;
      pageMap.set(pKey, pEntry);
    } else if (t === "click") {
      b.clicks += 1;
      const pKey = ev.path || "/";
      const pEntry = pageMap.get(pKey) || { path: pKey, views: 0, clicks: 0 };
      pEntry.clicks += 1;
      pageMap.set(pKey, pEntry);

      const cLabel = (ev.label || ev.elementTag || "Interactive Element").trim();
      const cKey = `${cLabel}__${pKey}`;
      const cEntry = clickMap.get(cKey) || { label: cLabel, path: pKey, count: 0 };
      cEntry.count += 1;
      clickMap.set(cKey, cEntry);

      if (ev.productId) {
        const pm = ensureProductMetric(ev.productId, ev.productTitle, ev.category);
        if (pm) pm.clicks += 1;
      }
    } else if (t === "product_view" || t === "runway_view") {
      if (ev.productId) {
        const pm = ensureProductMetric(ev.productId, ev.productTitle, ev.category);
        if (pm) pm.views += 1;
      }
    } else if (t === "add_to_cart") {
      b.addToCart += 1;
      if (ev.productId) {
        const pm = ensureProductMetric(ev.productId, ev.productTitle, ev.category);
        if (pm) pm.addToCart += Number(ev.quantity || 1);
      }
    } else if (t === "wishlist_save") {
      b.saved += 1;
      if (ev.productId) {
        const pm = ensureProductMetric(ev.productId, ev.productTitle, ev.category);
        if (pm) pm.saved += 1;
      }
    } else if (t === "search") {
      const term = String(ev.label || "").trim().toLowerCase();
      if (term) {
        searchMap.set(term, (searchMap.get(term) || 0) + 1);
      }
    }
  }

  // Order & payment aggregation (real persisted orders from database)
  let totalRevenue = 0;
  let paidOrdersCount = 0;
  let pendingOrdersCount = 0;
  const paymentMethodMap = new Map();
  const paymentStatusMap = new Map();
  const orderStatusMap = new Map();

  for (const ord of orders) {
    const amount = Number(ord.totalAmount) || 0;
    const paid = isOrderPaid(ord);
    if (paid) {
      paidOrdersCount += 1;
      totalRevenue += amount;
    } else {
      pendingOrdersCount += 1;
    }

    const method = String(ord.paymentMethod || ord.payment_mode || "Razorpay").trim() || "Razorpay";
    const mEntry = paymentMethodMap.get(method) || { name: method, count: 0, revenue: 0 };
    mEntry.count += 1;
    if (paid) mEntry.revenue += amount;
    paymentMethodMap.set(method, mEntry);

    const pStatus = String(ord.payment_status || ord.paymentStatus || "pending").trim() || "pending";
    const psEntry = paymentStatusMap.get(pStatus) || { name: pStatus, count: 0, revenue: 0 };
    psEntry.count += 1;
    psEntry.revenue += amount;
    paymentStatusMap.set(pStatus, psEntry);

    const oStatus = String(ord.orderStatus || "pending").trim() || "pending";
    orderStatusMap.set(oStatus, (orderStatusMap.get(oStatus) || 0) + 1);

    const ordBucket = getOrCreateBucket(ord.orderDate || ord.createdAt || now);
    ordBucket.orders += 1;
    if (paid) ordBucket.revenue = Math.round((ordBucket.revenue + amount) * 100) / 100;

    if (Array.isArray(ord.cartItems)) {
      for (const item of ord.cartItems) {
        const pid = String(item.productId || "").trim();
        if (!pid) continue;
        const pm = ensureProductMetric(pid, item.title || "", "");
        if (pm) {
          const qty = Math.max(1, Number(item.quantity) || 1);
          const itemRev = Number(item.price || 0) * qty;
          pm.orders += qty;
          if (paid) pm.revenue = Math.round((pm.revenue + itemRev) * 100) / 100;
        }
      }
    }
  }

  const totalOrders = orders.length;
  const averageOrderValue =
    paidOrdersCount > 0 ? Math.round((totalRevenue / paidOrdersCount) * 100) / 100 : 0;
  const totalPaymentsRecorded = Math.max(counts.payment_success, paidOrdersCount);
  const totalCheckoutActivity = Math.max(
    counts.checkout_start + counts.payment_initiated,
    totalOrders
  );
  const effectiveSavedCount = Math.max(counts.wishlist_save, wishlistCurrentTotal);
  const effectiveVisitors = Math.max(sessionSet.size, counts.page_view > 0 ? 1 : 0);

  const conversionRate =
    effectiveVisitors > 0
      ? Math.min(100, Math.round((paidOrdersCount / effectiveVisitors) * 10000) / 100)
      : 0;
  const cartToOrderRate =
    counts.add_to_cart > 0
      ? Math.min(100, Math.round((totalOrders / counts.add_to_cart) * 10000) / 100)
      : 0;

  // Funnel stages
  const topFunnelBase = Math.max(counts.page_view, counts.product_view, counts.add_to_cart, totalOrders, 1);
  const rawFunnel = [
    { stage: "Page Views", count: counts.page_view },
    { stage: "Product Views", count: counts.product_view },
    { stage: "Added to Cart", count: counts.add_to_cart },
    { stage: "Saved / Wishlist", count: counts.wishlist_save },
    { stage: "Checkout / Pay Init", count: totalCheckoutActivity },
    { stage: "Paid Orders", count: totalPaymentsRecorded },
  ];
  const funnel = rawFunnel.map((step, idx) => {
    const prevCount = idx === 0 ? topFunnelBase : Math.max(rawFunnel[idx - 1].count, 0);
    const stepRate =
      idx === 0
        ? 100
        : prevCount > 0
          ? Math.min(100, Math.round((step.count / prevCount) * 1000) / 10)
          : 0;
    const shareOfTop = Math.min(100, Math.round((step.count / topFunnelBase) * 1000) / 10);
    return {
      ...step,
      stepConversionRate: stepRate,
      shareOfTop,
    };
  });

  const totalDeviceEvents = deviceCounts.desktop + deviceCounts.mobile + deviceCounts.tablet;
  const deviceBreakdown = ["desktop", "mobile", "tablet"].map((device) => ({
    device,
    count: deviceCounts[device],
    percentage:
      totalDeviceEvents > 0
        ? Math.round((deviceCounts[device] / totalDeviceEvents) * 1000) / 10
        : 0,
  }));

  const topProducts = Array.from(productMetrics.values())
    .sort((a, b) => {
      const scoreA = a.revenue * 2 + a.orders * 40 + a.addToCart * 12 + a.saved * 8 + a.views * 2 + a.clicks;
      const scoreB = b.revenue * 2 + b.orders * 40 + b.addToCart * 12 + b.saved * 8 + b.views * 2 + b.clicks;
      return scoreB - scoreA;
    })
    .slice(0, 12);

  const topPages = Array.from(pageMap.values())
    .sort((a, b) => b.views + b.clicks - (a.views + a.clicks))
    .slice(0, 8);

  const topClicks = Array.from(clickMap.values())
    .sort((a, b) => b.count - a.count)
    .slice(0, 10);

  const topSearches = Array.from(searchMap.entries())
    .map(([term, count]) => ({ term, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 8);

  const timeSeries = Array.from(timeBuckets.values()).sort((a, b) =>
    a.bucket.localeCompare(b.bucket)
  );

  const recentEvents = events.slice(0, 50).map((ev) => ({
    id: String(ev._id),
    eventType: ev.eventType,
    path: ev.path || "/",
    label: ev.label || "",
    productId: ev.productId || "",
    productTitle: ev.productTitle || "",
    category: ev.category || "",
    value: Number(ev.value || 0),
    paymentMethod: ev.paymentMethod || "",
    orderId: ev.orderId || "",
    userId: ev.userId || "",
    sessionId: ev.sessionId || "",
    deviceType: ev.deviceType || "desktop",
    source: ev.source || "client",
    createdAt: ev.createdAt || now.toISOString(),
  }));

  const lowStockProducts = products.filter((p) => Number(p.totalStock ?? 0) <= 5).length;

  return {
    range,
    generatedAt: now.toISOString(),
    databaseMode: isMongoConnected ? "mongodb" : "memory",
    summary: {
      totalEvents: events.length,
      totalClicks: counts.click,
      pageViews: counts.page_view,
      productViews: counts.product_view,
      runwayViews: counts.runway_view,
      addToCart: counts.add_to_cart,
      removeFromCart: counts.remove_from_cart,
      wishlistSaves: counts.wishlist_save,
      wishlistRemovals: counts.wishlist_remove,
      wishlistCurrentTotal,
      effectiveSavedCount,
      searches: counts.search,
      checkoutStarts: totalCheckoutActivity,
      paymentInitiated: counts.payment_initiated,
      paymentsCompleted: totalPaymentsRecorded,
      paymentsFailed: counts.payment_failed,
      couponsApplied: counts.coupon_applied,
      totalOrders,
      paidOrders: paidOrdersCount,
      pendingOrders: pendingOrdersCount,
      totalRevenue: Math.round(totalRevenue * 100) / 100,
      averageOrderValue,
      uniqueSessions: sessionSet.size,
      activeVisitorsNow: activeSessionSet.size,
      activeCartsCount,
      totalRegisteredUsers: usersCount,
      totalProducts: products.length,
      lowStockProducts,
      conversionRate,
      cartToOrderRate,
    },
    funnel,
    timeSeries,
    paymentBreakdown: {
      byMethod: Array.from(paymentMethodMap.values()).sort((a, b) => b.revenue - a.revenue),
      byStatus: Array.from(paymentStatusMap.values()).sort((a, b) => b.count - a.count),
    },
    orderStatusBreakdown: Array.from(orderStatusMap.entries())
      .map(([status, count]) => ({ status, count }))
      .sort((a, b) => b.count - a.count),
    deviceBreakdown,
    topProducts,
    topPages,
    topClicks,
    topSearches,
    recentEvents,
  };
}

// Public real-time telemetry ingestion (supports both JSON fetch and sendBeacon text/plain)
app.post(
  "/api/analytics/track",
  express.text({ type: "text/plain", limit: "1mb" }),
  async (req, res) => {
    try {
      let body = req.body;
      if (typeof body === "string") {
        try {
          body = JSON.parse(body);
        } catch (_) {
          return res.status(400).json({ success: false, message: "Invalid JSON payload" });
        }
      }
      if (!body || typeof body !== "object") {
        return res.status(400).json({ success: false, message: "Missing analytics payload" });
      }

      const authUser = getOptionalAuthUser(req);
      const rawEvents = Array.isArray(body.events) ? body.events.slice(0, 25) : [body];
      const savedList = [];

      for (const item of rawEvents) {
        if (!item || typeof item !== "object") continue;
        const saved = await recordAnalyticsEvent({
          ...item,
          userId: item.userId || authUser?.id || "",
          userEmail: item.userEmail || authUser?.email || "",
          deviceType: detectDeviceFromReq(req, item.deviceType),
          source: "client",
        });
        if (saved) savedList.push(saved._id);
      }

      return res.status(200).json({
        success: true,
        recorded: savedList.length,
      });
    } catch (e) {
      return res.status(500).json({ success: false, message: e.message });
    }
  }
);

// Admin Analytics Overview (Permanent DB aggregations)
app.get("/api/admin/analytics/overview", requireAdminAnalyticsAuth, async (req, res) => {
  try {
    const overview = await buildAnalyticsOverview(req.query.range || "30d");
    return res.status(200).json({ success: true, data: overview });
  } catch (e) {
    console.error("Analytics overview error:", e);
    return res.status(500).json({ success: false, message: e.message });
  }
});

// Admin Real-Time Analytics SSE Stream
app.get("/api/admin/analytics/stream", requireAdminAnalyticsAuth, (req, res) => {
  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache, no-transform");
  res.setHeader("Connection", "keep-alive");
  res.setHeader("X-Accel-Buffering", "no");
  if (typeof res.flushHeaders === "function") {
    res.flushHeaders();
  }

  analyticsSseClients.add(res);
  res.write(
    `data: ${JSON.stringify({
      type: "connected",
      timestamp: new Date().toISOString(),
      databaseMode: isMongoConnected ? "mongodb" : "memory",
    })}\n\n`
  );

  const heartbeat = setInterval(() => {
    try {
      res.write(`: heartbeat ${Date.now()}\n\n`);
    } catch (_) {
      clearInterval(heartbeat);
      analyticsSseClients.delete(res);
    }
  }, 25000);

  req.on("close", () => {
    clearInterval(heartbeat);
    analyticsSseClients.delete(res);
  });
});

// Admin AI Performance Report (Server-side Gemini analysis over real DB metrics)
app.post("/api/admin/analytics/ai-insights", requireAdminAnalyticsAuth, async (req, res) => {
  try {
    const range = req.body?.range || req.query?.range || "30d";
    const overview = await buildAnalyticsOverview(range);
    const insights = await generateAnalyticsInsights(overview);
    return res.status(200).json({
      success: true,
      data: insights,
    });
  } catch (e) {
    const status = e.statusCode || 502;
    console.error("AI analytics insights error:", e.message);
    return res.status(status).json({
      success: false,
      message: e.message || "Failed to generate AI analytics insights.",
    });
  }
});

// Admin AI Performance Q&A (Natural-language queries grounded in real DB metrics)
app.post("/api/admin/analytics/ai-ask", requireAdminAnalyticsAuth, async (req, res) => {
  try {
    const range = req.body?.range || "30d";
    const question = req.body?.question || "";
    const overview = await buildAnalyticsOverview(range);
    const result = await askAnalyticsAssistant(overview, question);
    return res.status(200).json({
      success: true,
      data: result,
    });
  } catch (e) {
    const status = e.statusCode || 502;
    console.error("AI analytics ask error:", e.message);
    return res.status(status).json({
      success: false,
      message: e.message || "Failed to answer analytics question.",
    });
  }
});

// Lightweight health check endpoint for instant startup verification
app.get("/health", (req, res) => {
  res.status(200).json({ ok: true, db: isMongoConnected ? "connected" : "fallback" });
});

// Prevent transient external network errors (e.g. MongoDB reconnects) from crashing the dev server
process.on("unhandledRejection", (reason) => {
  console.error("Unhandled Promise Rejection:", reason);
});

// --- FRONTEND INTEGRATION & SERVER START ---
function startServer() {
  const isProduction = process.env.NODE_ENV === "production";
  const distPath = path.resolve(__dirname, "dist");
  const staticHandler = fs.existsSync(distPath) ? express.static(distPath) : null;

  const serveStaticFallback = (req, res, next) => {
    if (!staticHandler) {
      return res.status(503).send("Application is starting, please refresh in a moment.");
    }
    staticHandler(req, res, (err) => {
      if (err) return next(err);
      const indexFile = path.resolve(distPath, "index.html");
      if (fs.existsSync(indexFile)) {
        return res.sendFile(indexFile);
      }
      next();
    });
  };

  if (!isProduction) {
    let viteMiddleware = null;
    let viteFailed = false;

    const viteReadyPromise = (async () => {
      try {
        const { createServer: createViteServer } = await import("vite");
        const vite = await createViteServer({
          server: {
            middlewareMode: true,
            hmr: false,
            ws: false,
            allowedHosts: true,
          },
          appType: "spa",
          configFile: path.resolve(__dirname, "client/vite.config.js"),
        });
        viteMiddleware = vite.middlewares;
        console.log("Vite development middleware connected.");
      } catch (e) {
        viteFailed = true;
        console.error("Failed to start Vite middleware, falling back to static files:", e);
      }
    })();

    // Route non-API requests through Vite middleware as soon as it finishes initializing
    app.use(async (req, res, next) => {
      if (req.path.startsWith("/api/")) return next();
      if (!viteMiddleware && !viteFailed) {
        await viteReadyPromise;
      }
      if (viteMiddleware) {
        return viteMiddleware(req, res, next);
      }
      return serveStaticFallback(req, res, next);
    });
  } else {
    app.use((req, res, next) => {
      if (req.path.startsWith("/api/")) return next();
      return serveStaticFallback(req, res, next);
    });
  }

  if (!process.env.VERCEL) {
    const server = app.listen(PORT, "0.0.0.0", () => {
      console.log(`E-Commerce MERN server is running on http://0.0.0.0:${PORT}`);
    });
    server.on("error", (err) => {
      console.error(`Server failed to listen on port ${PORT}:`, err);
    });
  }
}

if (!process.env.VERCEL) {
  startServer();
}

export default app;
