# 🚄 यात्रीगण (YATRIGAN)
  ### Real-Time Indian Railways Intelligence & Live GPS Tracker

  <p align="center">
    Track any train in India with live GPS telemetry, interactive MapTiler vector maps, delay analytics, per-station weather intelligence, and terrain elevation profiles.
  </p>

  <!-- Badges -->
  <p align="center">
    <a href="https://nextjs.org"><img src="https://img.shields.io/badge/Next.js-14.2-000000?style=for-the-badge&logo=nextdotjs&logoColor=white" alt="Next.js" /></a>
    <a href="https://react.dev"><img src="https://img.shields.io/badge/React-18.3-61DAFB?style=for-the-badge&logo=react&logoColor=black" alt="React" /></a>
    <a href="https://www.typescriptlang.org"><img src="https://img.shields.io/badge/TypeScript-5.5-3178C6?style=for-the-badge&logo=typescript&logoColor=white" alt="TypeScript" /></a>
    <a href="https://tailwindcss.com"><img src="https://img.shields.io/badge/Tailwind_CSS-3.4-38B2AC?style=for-the-badge&logo=tailwind-css&logoColor=white" alt="Tailwind CSS" /></a>
    <a href="https://maplibre.org"><img src="https://img.shields.io/badge/MapLibre_GL-4.5-0075FF?style=for-the-badge" alt="MapLibre" /></a>
    <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-green?style=for-the-badge" alt="MIT License" /></a>
  </p>

  <p align="center">
    <a href="#-key-features">Features</a> •
    <a href="#-tech-stack">Tech Stack</a> •
    <a href="#-quick-start">Quick Start</a> •
    <a href="#-environment-variables">Env Setup</a> •
    <a href="#-architecture">Architecture</a>
  </p>

</div>

---

## 📸 Preview

<div align="center">
  <!-- Replace with actual repository screenshot URL -->
  <img src="https://via.placeholder.com/1200x600/0f172a/38bdf8?text=YATRIGAN+Live+Train+Tracking+Dashboard" alt="Yatrigan Dashboard Preview" width="100%" />
</div>

---

## 🌟 Key Features

### 📍 1. Live Train Tracking & GPS Telemetry
- **Nationwide Coverage**: Track any passenger, express, superfast, Rajdhani, Shatabdi, or Vande Bharat train across Indian Railways.
- **Real-time Status**: Live speed, current halt/passing station, platform numbers, distance covered, remaining kilometers, and delay metrics.
- **Timetable Fallback**: If a train hasn't started or is scheduled later in the day, the system seamlessly pulls the real timetable route and halts from RailRadar.

### 🗺️ 2. Vector Map Engine (MapTiler & MapLibre GL)
- **High-Definition Vector Tiles**: Custom Dataviz dark-mode vector cartography.
- **Train Beacon**: Luminous animated marker with pulse wave indicating direction and motion.
- **Route Glow**: Glowing track polyline rendered from high-precision GeoJSON coordinates.
- **Camera Follow Mode**: Automatically tracks the moving train or allows free map panning.

### 📜 3. Synchronized & Sliding Route Timeline
- **Equal Height with Map**: Pixel-perfect alignment alongside the map for wide desktop screens.
- **Auto-Scroll to Live Station**: On load, automatically slides and centers on the current active station.
- **Detailed Station Cards**: Displays scheduled vs. actual arrival/departure, platform numbers, and delay badges.

### ⛅ 4. Multi-Station Weather Intelligence (OpenWeather)
- Real-time weather cards for **Current Station**, **Next Halt**, and **Final Destination**.
- Includes temperature, feels-like, wind speed, atmospheric humidity, and weather conditions.

### ⛰️ 5. Terrain & Elevation Analytics (OpenTopography & Overpass)
- **Elevation Profile**: SRTM digital elevation model profile showing mountain passes, plateaus, and coastal tracks.
- **Points of Interest**: Bridges, river crossings, tunnels, and historical landmarks along the railway line.

---

## 🛠️ Tech Stack

```mermaid
graph TD
    Client["Next.js 14 Web App (React 18 + Tailwind CSS)"]
    Client --> API["Next.js Route Handlers (/api/*)"]
    
    subgraph Services ["External APIs & Data Sources"]
        API --> RR["RailRadar API (Live GPS & Timetables)"]
        API --> OW["OpenWeather API (Station Weather)"]
        API --> OT["OpenTopography (SRTM Elevation DEM)"]
        API --> OP["Overpass API (OSM Terrain POIs)"]
    end
    
    Client --> MT["MapTiler Vector Dark Tiles (MapLibre GL)"]
```

---

## 🚀 Quick Start

### 1. Clone the repository
```bash
git clone https://github.com/your-username/yatrigan.git
cd yatrigan/RailGaadi
```

### 2. Install dependencies
```bash
npm install
```

### 3. Configure `.env.local`
Create a `.env.local` file in the `RailGaadi` directory:

```bash
cp .env.example .env.local
```

Fill in your API credentials:
```env
# RailRadar API (Server-side)
RAILRADAR_API_KEY=your_railradar_api_key

# MapTiler API (Client-side exposed)
NEXT_PUBLIC_MAPTILER_API_KEY=your_maptiler_api_key

# OpenWeather API (Server-side)
OPENWEATHER_API_KEY=your_openweather_api_key

# OpenTopography API (Server-side)
OPENTOPOGRAPHY_API_KEY=your_opentopography_api_key

# Upstash Redis (Optional / In-Memory Cache)
UPSTASH_REDIS_REST_URL=
UPSTASH_REDIS_REST_TOKEN=
```

### 4. Run the development server
```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

---

## 🔑 Environment Variables Reference

| Variable | Description | Required | Exposed to Client? |
|---|---|:---:|:---:|
| `RAILRADAR_API_KEY` | Authentication token for RailRadar live Indian Railways endpoints. | **Yes** | ❌ Server only |
| `NEXT_PUBLIC_MAPTILER_API_KEY` | Public key for MapTiler vector basemaps. | **Yes** | ✅ Yes (`NEXT_PUBLIC_`) |
| `OPENWEATHER_API_KEY` | OpenWeatherMap API key for live station weather updates. | **Yes** | ❌ Server only |
| `OPENTOPOGRAPHY_API_KEY` | OpenTopography API key for SRTM Global DEM terrain queries. | **Yes** | ❌ Server only |
| `UPSTASH_REDIS_REST_URL` | Optional Redis REST URL for multi-instance caching. | No | ❌ Server only |
| `UPSTASH_REDIS_REST_TOKEN` | Optional Redis REST Token. | No | ❌ Server only |

---

## 📁 Repository Structure

```text
├── app/
│   ├── api/
│   │   ├── analytics/[id]/     # Elevation & delay profile calculations
│   │   ├── search/             # Nationwide train autocomplete API
│   │   ├── terrain/            # Overpass POI and terrain discovery
│   │   ├── train/[id]/         # Real-time journey & GeoJSON route endpoint
│   │   └── weather/            # OpenWeather station meteorological endpoint
│   ├── favorites/              # Bookmarked trains page
│   ├── train/[id]/             # Primary real-time tracking interface
│   ├── layout.tsx              # Root HTML wrapper, metadata, & global navbar
│   └── page.tsx                # Landing page with hero & popular train cards
├── components/
│   ├── journey/                # Timeline, JourneyCard, DelayBadge, ETAChip
│   ├── layout/                 # Navbar, Mobile BottomNav
│   └── ui/                     # Yatrigan custom SVG emblem, Skeleton, ErrorCard
├── features/
│   ├── analytics/              # Elevation profile visualizer
│   ├── maps/                   # MapLibre GL map component & follow mode
│   ├── terrain/                # Route POI horizontal carousel
│   └── weather/                # 3-station live weather panel
├── hooks/
│   ├── useLiveJourney.ts       # React Query polling hook (30s interval)
│   └── useTrainSearch.ts       # Debounced live search hook
├── lib/
│   ├── cache.ts                # In-memory LRU cache manager
│   ├── opentopography.ts       # OpenTopography client
│   ├── openweather.ts          # OpenWeather client
│   ├── overpass.ts             # OSM Overpass client
│   └── railradar.ts            # RailRadar client & GeoJSON interpolator
└── store/
    ├── favorites.ts            # LocalStorage favorites store
    ├── journey.ts              # UI state (follow train mode, auto-refresh)
    └── search.ts               # Search query state
```

---

## 🤝 Contributing

Contributions, issues, and feature requests are welcome!
1. Fork the Project
2. Create your Feature Branch (`git checkout -b feature/AmazingFeature`)
3. Commit your Changes (`git commit -m 'Add some AmazingFeature'`)
4. Push to the Branch (`git push origin feature/AmazingFeature`)
5. Open a Pull Request

---

## 📜 License

Distributed under the **MIT License**. See [`LICENSE`](LICENSE) for more information.

<div align="center">
  <p>Made with ❤️ for Indian Railways Passengers & Rail Enthusiasts</p>
</div>
```
