# CamSound — 100% Free Production Deployment Guide

This guide walks you through deploying the complete **CamSound** stack (Frontend, Backend, Database, and Media Storage) completely free of charge with **zero credit card required**.

---

## Architecture Overview (Free Cloud Stack)

| Service | Platform | Free Tier Specifications |
| :--- | :--- | :--- |
| **Frontend** | [Vercel](https://vercel.com) (or [Netlify](https://netlify.com)) | Global CDN, HTTPS SSL, automatic CI/CD builds from GitHub, SPA routing support |
| **Backend API** | [Render.com](https://render.com) (or [Koyeb](https://koyeb.com)) | Node.js runtime, 750 free compute hours/month, automatic HTTPS |
| **Database** | [MongoDB Atlas](https://www.mongodb.com/atlas) | Shared M0 Free Cluster, 512 MB storage forever free, automated replication |
| **Media & Audio Storage** | [Cloudinary](https://cloudinary.com) | 25 GB free managed media storage/bandwidth for song MP3s and album art |

---

## Prerequisites

1. A [GitHub](https://github.com) account with the CamSound repository pushed.
2. Free accounts on:
   - [MongoDB Atlas](https://www.mongodb.com/atlas)
   - [Cloudinary](https://cloudinary.com)
   - [Render](https://render.com)
   - [Vercel](https://vercel.com)

---

## Step 1: Set Up Free Database (MongoDB Atlas)

1. Log in to [MongoDB Atlas](https://www.mongodb.com/atlas).
2. Click **Create a Deployment**:
   - Choose **M0 (Free)**.
   - Provider: **AWS** or **Google Cloud**.
   - Region: Choose the closest region to your primary audience (e.g., `eu-west-1` / `eu-central-1` Frankfurt for West & Central Africa).
   - Cluster Name: `camsound-cluster`.
3. Set up **Database Access (User)**:
   - Go to **Security → Database Access** → Click **Add New Database User**.
   - Authentication Method: **Password**.
   - Username: `camsound_admin`.
   - Password: Click **Autogenerate Secure Password** and copy it somewhere safe.
   - Database User Privileges: **Read and write to any database**.
4. Set up **Network Access (IP Whitelist)**:
   - Go to **Security → Network Access** → Click **Add IP Address**.
   - Select **Allow Access from Anywhere** (`0.0.0.0/0`).
   - Confirm to allow connection from Render cloud instances.
5. Retrieve your **Connection String**:
   - Go to **Clusters → Connect → Drivers (Node.js)**.
   - Copy the URI, replacing `<password>` with your actual password:
     ```bash
     mongodb+srv://camsound_admin:<password>@camsound-cluster.xxxx.mongodb.net/camsound?retryWrites=true&w=majority
     ```

---

## Step 2: Set Up Free Audio & Media Storage (Cloudinary)

CamSound uses Cloudinary to stream audio files and display artist covers without consuming server disk space.

1. Sign up at [Cloudinary](https://cloudinary.com).
2. From the main **Dashboard / API Keys**, copy:
   - **Cloud Name** (`CLOUDINARY_NAME`)
   - **API Key** (`CLOUDINARY_API_KEY`)
   - **API Secret** (`CLOUDINARY_API_SECRET`)

---

## Step 3: Deploy Backend API (Render.com)

1. Log in to [Render](https://render.com) using your GitHub account.
2. Click **New +** → **Web Service**.
3. Select and connect your CamSound GitHub repository.
4. Fill in the service configuration:
   - **Name**: `camsound-backend`
   - **Region**: Choose closest to your MongoDB region (e.g. Frankfurt).
   - **Branch**: `main` (or your active default branch).
   - **Root Directory**: `camsound-backend`
   - **Runtime**: `Node`
   - **Build Command**:
     ```bash
     npm install && npm run build
     ```
   - **Start Command**:
     ```bash
     npm start
     ```
   - **Instance Type**: **Free**
5. Expand **Advanced → Add Environment Variable**:

   | Variable Key | Value Description | Example |
   | :--- | :--- | :--- |
   | `NODE_ENV` | Environment mode | `production` |
   | `MONGODB_URI` | Atlas connection string from Step 1 | `mongodb+srv://camsound_admin:YourPass@camsound-cluster.xxx.mongodb.net/camsound?retryWrites=true&w=majority` |
   | `JWT_SECRET` | Secure random key for auth tokens | `camsound_super_secret_jwt_prod_2026_x87` |
   | `CLOUDINARY_NAME` | Cloud Name from Step 2 | `your_cloud_name` |
   | `CLOUDINARY_API_KEY` | API Key from Step 2 | `123456789012345` |
   | `CLOUDINARY_API_SECRET` | API Secret from Step 2 | `abcdefghijklmnopqrstuv_wxyz` |
   | `FRONTEND_URL` | Your frontend production URL | `https://camsound.vercel.app` *(or `*` temporarily)* |
   | `PAYMENT_GATEWAY` | Payment mode | `simulated` |

6. Click **Deploy Web Service**.
7. Wait 2–3 minutes for build completion. Once ready, Render displays your live backend URL:
   `https://camsound-backend.onrender.com`

---

## Step 4: Deploy Frontend (Vercel)

The frontend includes [vercel.json](file:///d:/camsound/camsound-frontend/vercel.json) and [public/_redirects](file:///d:/camsound/camsound-frontend/public/_redirects) for SPA routing so that reloading pages like `/browse`, `/fan`, or `/artist` works without 404 errors.

1. Log in to [Vercel](https://vercel.com) with GitHub.
2. Click **Add New...** → **Project**.
3. Import the CamSound repository.
4. Configure the build parameters:
   - **Framework Preset**: `Vite`
   - **Root Directory**: Click **Edit** and select `camsound-frontend`.
   - **Build Command**: `npm run build` (defaults automatically).
   - **Output Directory**: `dist` (defaults automatically).
5. Open **Environment Variables** and add:
   - **Key**: `VITE_API_URL`
   - **Value**: `https://camsound-backend.onrender.com` *(your Render URL from Step 3 without trailing slash)*
6. Click **Deploy**.
7. In ~60 seconds, Vercel will assign you a live HTTPS domain, e.g.:
   `https://camsound.vercel.app`

> **Note**: Return to Render, open **Environment Variables**, and ensure `FRONTEND_URL` is set to your actual Vercel domain (`https://camsound.vercel.app`) so CORS security matches.

---

## Step 5: (Optional) Keep Free Backend Awake 24/7

Render's free tier spins down instances after 15 minutes of inactivity to save resources, which causes a 30–45s delay (cold start) on the first visit.

To keep it warm and responsive 24/7 at no cost:
1. Register for free on [cron-job.org](https://cron-job.org) or [UptimeRobot](https://uptimerobot.com).
2. Create a new monitor / cron job:
   - **Title**: `CamSound Backend Ping`
   - **URL**: `https://camsound-backend.onrender.com/api/songs`
   - **Interval**: Every **10 minutes**
   - **HTTP Method**: `GET`
3. Save the job. Your API will now stay awake around the clock!

---

## Post-Deployment Verification Checklist

- [ ] **Home & Landing**: Open `https://camsound.vercel.app` and test audio playback on trending cards.
- [ ] **Genre Filter**: Click any genre card to confirm routing to `/browse?genre=...`.
- [ ] **Authentication**: Register a new fan account and an artist account.
- [ ] **Track Upload**: Log in as an artist, upload a song and verify Cloudinary stores the file.
- [ ] **Admin Dashboard**: Log in at `/login` with your admin credentials to moderate uploads and manage settings.
