# Complete Guide: Hosting MERN E-Commerce on Vercel

This repository is **already pre-configured** for deployment on Vercel with:
- `vercel.json` for routing frontend pages and serverless API endpoints.
- `api/index.js` serving as the serverless API entrypoint.
- Serverless-friendly export in `server.js`.

---

## Table of Contents
1. [Prerequisites](#1-prerequisites)
2. [Method 1: Full-Stack All-in-One Deployment on Vercel (Recommended)](#2-method-1-full-stack-all-in-one-deployment-on-vercel)
3. [MongoDB Atlas Network Whitelist (Crucial!)](#3-mongodb-atlas-network-whitelist)
4. [Environment Variables Reference](#4-environment-variables-reference)
5. [Method 2: Deploying via Vercel CLI](#5-method-2-deploying-via-vercel-cli)
6. [Method 3: Split Hosting (Frontend on Vercel, Backend on Render/Railway)](#6-method-3-split-hosting)
7. [Troubleshooting & FAQs](#7-troubleshooting--faqs)

---

## 1. Prerequisites
- A [Vercel](https://vercel.com/) account (sign up with GitHub).
- A [GitHub](https://github.com/) repository containing this codebase.
- A [MongoDB Atlas](https://www.mongodb.com/cloud/atlas) cluster database connection URI.
- [Cloudinary](https://cloudinary.com/) account for image uploads (Cloud name, API Key, API Secret).

---

## 2. Method 1: Full-Stack All-in-One Deployment on Vercel

With this method, both your Vite React frontend and Express API are hosted under the same Vercel domain. This means **zero CORS issues** and **instant cookie session sharing**.

### Step 1: Push Code to GitHub
```bash
git init
git add .
git commit -m "feat: configure Vercel serverless deployment"
git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/YOUR_REPOSITORY.git
git push -u origin main
```

### Step 2: Import into Vercel
1. Log in to [Vercel Dashboard](https://vercel.com/dashboard).
2. Click **"Add New..."** -> **"Project"**.
3. Select your GitHub repository and click **"Import"**.

### Step 3: Project Configuration
- **Project Name:** Keep default or choose a custom name.
- **Framework Preset:** Select **Vite** (or **Other**).
- **Root Directory:** `./` (leave default).
- **Build & Development Settings:**
  - Build Command: `npm run build`
  - Output Directory: `dist`
  - Install Command: `npm install`

### Step 4: Configure Environment Variables
Under the **Environment Variables** section on Vercel, add each of the following keys:

| Key | Description / Example |
|---|---|
| `MONGO_URL` | `mongodb+srv://user:pass@cluster.mongodb.net/ecommerce?retryWrites=true&w=majority` |
| `JWT_SECRET` | Strong secret string (e.g. `super_secret_jwt_key_2026`) |
| `CLOUDINARY_CLOUD_NAME` | Your Cloudinary Cloud Name |
| `CLOUDINARY_API_KEY` | Your Cloudinary API Key |
| `CLOUDINARY_API_SECRET` | Your Cloudinary API Secret |
| `PAYPAL_CLIENT_ID` | PayPal Client ID (or sandbox ID) |
| `PAYPAL_CLIENT_SECRET` | PayPal Secret |
| `RAZORPAY_KEY_ID` | Razorpay Key ID |
| `RAZORPAY_KEY_SECRET` | Razorpay Secret |
| `CLIENT_BASE_URL` | Your Vercel production URL (e.g. `https://your-app.vercel.app`) |

### Step 5: Click "Deploy"
Vercel will install dependencies, build the React frontend with Vite, bundle the Express API, and provide a live URL (e.g., `https://your-app.vercel.app`).

---

## 3. MongoDB Atlas Network Whitelist (Crucial!)

Because Vercel serverless functions run across dynamic IP ranges, MongoDB Atlas must allow connections from any IP address:

1. Go to [MongoDB Atlas](https://cloud.mongodb.com).
2. In the left navigation bar, click **Network Access** (under *Security*).
3. Click **Add IP Address**.
4. Click **Allow Access from Anywhere** (`0.0.0.0/0`).
5. Click **Confirm**.

> *Note:* Without `0.0.0.0/0`, your serverless functions on Vercel will time out with `MongoServerSelectionError: connection timed out`.

---

## 4. Environment Variables Reference

A pre-configured template is available in `.env.example`:

```env
JWT_SECRET=YOUR_SECURE_JWT_SECRET
MONGO_URL=mongodb+srv://<username>:<password>@cluster0.mongodb.net/ecommerce?retryWrites=true&w=majority
CLOUDINARY_CLOUD_NAME=your_cloudinary_name
CLOUDINARY_API_KEY=your_cloudinary_key
CLOUDINARY_API_SECRET=your_cloudinary_secret
PAYPAL_CLIENT_ID=your_paypal_id
PAYPAL_CLIENT_SECRET=your_paypal_secret
RAZORPAY_KEY_ID=your_razorpay_key
RAZORPAY_KEY_SECRET=your_razorpay_secret
CLIENT_BASE_URL=https://your-project.vercel.app
```

---

## 5. Method 2: Deploying via Vercel CLI

If you prefer deploying from your terminal:

```bash
# 1. Install Vercel CLI
npm install -g vercel

# 2. Login to your account
vercel login

# 3. Deploy preview
vercel

# 4. Deploy to production
vercel --prod
```

When prompted:
- Set up and deploy: **Yes**
- Link to existing project: **No**
- What's your project's name: `mern-ecommerce` (or desired name)
- In which directory is your code located: `./`
- Want to modify settings: **No**

---

## 6. Method 3: Split Hosting (Frontend on Vercel, Backend on Render/Railway)

If you prefer running a continuous, traditional Node.js server rather than serverless functions:

### 1. Deploy the Backend to Render or Railway
- **Root Directory:** `./`
- **Build Command:** `npm install`
- **Start Command:** `node server.js`
- Set your environment variables (`MONGO_URL`, `JWT_SECRET`, etc.).
- Your backend URL will be e.g. `https://ecommerce-backend.onrender.com`.

### 2. Deploy Frontend to Vercel
- In Vercel, add Environment Variable:
  - `VITE_API_URL` = `https://ecommerce-backend.onrender.com`
- Set `CLIENT_BASE_URL` on your backend to your Vercel URL.
- Because domains differ, ensure CORS is enabled and cookies use `sameSite: "none"` and `secure: true`.

---

## 7. Troubleshooting & FAQs

### Q: Why do I get a 404 when refreshing non-home routes (e.g., `/shop/listing`)?
**Answer:** The included `vercel.json` contains a rewrite rule `{ "source": "/(.*)", "destination": "/index.html" }` which instructs Vercel to direct all frontend URL routes to React Router.

### Q: Vercel serverless function timed out (10s error)?
**Answer:** The free tier of Vercel has a 10-second execution limit. Ensure:
1. `MONGO_URL` has `0.0.0.0/0` whitelisted in MongoDB Atlas so the database connects immediately.
2. File uploads are kept reasonably sized (Cloudinary stream upload).

### Q: How are files and images handled?
**Answer:** Serverless functions are stateless and cannot write files permanently to disk. This application is already configured with `multer.memoryStorage()` and streams images directly to Cloudinary.
