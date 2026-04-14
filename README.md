# ⛅ SkyCast — Premium Weather App

A gorgeous, mobile-first Progressive Web App (PWA) built with HTML, CSS (Glassmorphism), and Vanilla JavaScript. Fully integrates with the OpenWeatherMap API to display real-time weather, a 5-day forecast, air quality indices, and an interactive weather map.

## 🚀 Features

- **Current Weather:** Live temperature, condition, humidity, wind, and visibility.
- **Glassmorphism UI:** Premium aesthetic with animated background gradients based on weather conditions.
- **Hourly & 5-Day Forecasts:** Fully scrollable components with clear data visualization.
- **Air Quality (AQI):** Detailed breakdown of pollutants (PM2.5, PM10, etc.).
- **Interactive Map:** Integrated OpenStreetMap centered exactly on the location.
- **PWA Installation:** Installs identically to native Android and iOS apps.
- **Offline / Demo Mode:** Fallback demo data displays when an API key is missing.
- **Geosearch & Saved Cities:** Autocomplete location searching and bookmarked shortcuts.

## 🛠 Setup & Run

1. Clone this repository to your local machine:
   ```bash
   git clone https://github.com/yash-dhoble19/whetherapp.git
   ```
2. Open `app.js` and locate the `API_KEY` configuration on line 6.
3. Replace the placeholder string with your own free [OpenWeatherMap API Key](https://openweathermap.org/api).
4. Run standard HTTP server in the directory:
   ```bash
   npx http-server . -p 8080
   ```
5. Navigate to `http://localhost:8080` in your browser.

## 📱 Installing on Phone (Android/iOS)

1. Host the project directory on any static web host, such as GitHub Pages, Netlify, or Vercel.
2. Open the URL in Google Chrome (for Android) or Safari (for iOS).
3. Select the menu icon and tap **"Add to Home Screen"**. The app will be stored and opened like a native mobile app!
