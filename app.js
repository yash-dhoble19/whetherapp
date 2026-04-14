/* ============================
   SkyCast Weather App — Logic
   ============================ */

// --- Configuration ---
const API_KEY = 'fdd8b5dfbc53e8ca5fa6a0f681e9ef1f'; // User must add their OpenWeatherMap API key
const BASE_URL = 'https://api.openweathermap.org/data/2.5';
const GEO_URL = 'https://api.openweathermap.org/geo/1.0';
const DEFAULT_CITY = 'Mumbai';
const STORAGE_KEYS = {
    savedCities: 'skycast_saved_cities',
    lastCity: 'skycast_last_city',
    unit: 'skycast_unit'
};

// --- State ---
let state = {
    unit: localStorage.getItem(STORAGE_KEYS.unit) || 'metric', // metric = °C, imperial = °F
    currentCity: '',
    currentLat: 0,
    currentLon: 0,
    savedCities: JSON.parse(localStorage.getItem(STORAGE_KEYS.savedCities)) || [],
    searchTimeout: null,
    isLoading: false
};

// --- DOM Elements ---
const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => document.querySelectorAll(sel);

const DOM = {
    loadingScreen: $('#loadingScreen'),
    appContainer: $('#appContainer'),
    appHeader: $('#appHeader'),
    mainContent: $('#mainContent'),
    errorMessage: $('#errorMessage'),
    errorText: $('#errorText'),
    retryBtn: $('#retryBtn'),
    searchInput: $('#searchInput'),
    searchClear: $('#searchClear'),
    searchSuggestions: $('#searchSuggestions'),
    menuBtn: $('#menuBtn'),
    unitToggle: $('#unitToggle'),
    unitLabel: $('#unitLabel'),
    locationBtn: $('#locationBtn'),
    cityName: $('#cityName'),
    dateTime: $('#dateTime'),
    weatherIcon: $('#weatherIcon'),
    iconGlow: $('#iconGlow'),
    temperature: $('#temperature'),
    tempUnit: $('#tempUnit'),
    weatherDescription: $('#weatherDescription'),
    feelsLike: $('#feelsLike'),
    tempMax: $('#tempMax'),
    tempMin: $('#tempMin'),
    humidity: $('#humidity'),
    humidityBar: $('#humidityBar'),
    windSpeed: $('#windSpeed'),
    windArrow: $('#windArrow'),
    windDir: $('#windDir'),
    pressure: $('#pressure'),
    visibility: $('#visibility'),
    sunrise: $('#sunrise'),
    sunset: $('#sunset'),
    hourlyScroll: $('#hourlyScroll'),
    dailyForecast: $('#dailyForecast'),
    aqiValue: $('#aqiValue'),
    aqiLabel: $('#aqiLabel'),
    aqiDetails: $('#aqiDetails'),
    aqiCard: $('#aqiCard'),
    weatherMap: $('#weatherMap'),
    sidebar: $('#sidebar'),
    sidebarOverlay: $('#sidebarOverlay'),
    closeSidebar: $('#closeSidebar'),
    savedCities: $('#savedCities'),
    addCityBtn: $('#addCityBtn')
};

// --- Utility Functions ---
function formatTemp(temp) {
    return Math.round(temp);
}

function getUnitSymbol() {
    return state.unit === 'metric' ? '°C' : '°F';
}

function getSpeedUnit() {
    return state.unit === 'metric' ? 'km/h' : 'mph';
}

function windSpeedConvert(speed) {
    // API returns m/s for metric
    return state.unit === 'metric' ? (speed * 3.6).toFixed(1) : speed.toFixed(1);
}

function getWindDirection(deg) {
    const dirs = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];
    return dirs[Math.round(deg / 22.5) % 16];
}

function formatTime(timestamp, timezone) {
    const date = new Date((timestamp + timezone) * 1000);
    return date.toLocaleTimeString('en-US', {
        hour: '2-digit',
        minute: '2-digit',
        hour12: true,
        timeZone: 'UTC'
    });
}

function formatDateTime(timezone) {
    const now = new Date();
    const utc = now.getTime() + now.getTimezoneOffset() * 60000;
    const localTime = new Date(utc + timezone * 1000);

    const options = {
        weekday: 'long',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        hour12: true
    };
    return localTime.toLocaleDateString('en-US', options);
}

function getDayName(timestamp) {
    const date = new Date(timestamp * 1000);
    const today = new Date();
    const tomorrow = new Date(today);
    tomorrow.setDate(today.getDate() + 1);

    if (date.toDateString() === today.toDateString()) return 'Today';
    if (date.toDateString() === tomorrow.toDateString()) return 'Tmrw';
    return date.toLocaleDateString('en-US', { weekday: 'short' });
}

function getHourLabel(timestamp, timezone) {
    const date = new Date((timestamp + timezone) * 1000);
    const hour = date.getUTCHours();
    const ampm = hour >= 12 ? 'PM' : 'AM';
    const h = hour % 12 || 12;
    return `${h} ${ampm}`;
}

function getWeatherIconUrl(iconCode, size = '2x') {
    return `https://openweathermap.org/img/wn/${iconCode}@${size}.png`;
}

function setGlowColor(weatherMain) {
    const colors = {
        'Clear': 'rgba(255, 215, 64, 0.3)',
        'Clouds': 'rgba(189, 189, 189, 0.2)',
        'Rain': 'rgba(79, 195, 247, 0.3)',
        'Drizzle': 'rgba(79, 195, 247, 0.2)',
        'Thunderstorm': 'rgba(187, 134, 252, 0.3)',
        'Snow': 'rgba(255, 255, 255, 0.3)',
        'Mist': 'rgba(189, 189, 189, 0.2)',
        'Fog': 'rgba(189, 189, 189, 0.2)',
        'Haze': 'rgba(255, 171, 64, 0.2)',
        'Smoke': 'rgba(158, 158, 158, 0.2)',
        'Dust': 'rgba(255, 171, 64, 0.2)',
    };
    const color = colors[weatherMain] || 'rgba(79, 195, 247, 0.3)';
    DOM.iconGlow.style.background = `radial-gradient(circle, ${color} 0%, transparent 70%)`;
}

// --- Toast Notifications ---
function showToast(message, type = 'info') {
    const existing = document.querySelector('.toast');
    if (existing) existing.remove();

    const icons = {
        success: 'fas fa-check-circle',
        error: 'fas fa-exclamation-circle',
        info: 'fas fa-info-circle'
    };

    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    toast.innerHTML = `<i class="${icons[type]}"></i><span>${message}</span>`;
    document.body.appendChild(toast);

    requestAnimationFrame(() => {
        toast.classList.add('show');
    });

    setTimeout(() => {
        toast.classList.remove('show');
        setTimeout(() => toast.remove(), 400);
    }, 3000);
}

// --- API Functions ---
async function fetchWeatherData(lat, lon) {
    const units = state.unit;
    try {
        const [currentRes, forecastRes, airRes] = await Promise.all([
            fetch(`${BASE_URL}/weather?lat=${lat}&lon=${lon}&units=${units}&appid=${API_KEY}`),
            fetch(`${BASE_URL}/forecast?lat=${lat}&lon=${lon}&units=${units}&appid=${API_KEY}`),
            fetch(`${BASE_URL}/air_pollution?lat=${lat}&lon=${lon}&appid=${API_KEY}`)
        ]);

        if (!currentRes.ok) throw new Error(`Weather API error: ${currentRes.status}`);

        const current = await currentRes.json();
        const forecast = await forecastRes.json();
        const air = await airRes.json();

        return { current, forecast, air };
    } catch (error) {
        console.error('Fetch error:', error);
        throw error;
    }
}

async function searchCity(query) {
    try {
        const response = await fetch(`${GEO_URL}/direct?q=${encodeURIComponent(query)}&limit=5&appid=${API_KEY}`);
        if (!response.ok) throw new Error('Geocoding API error');
        return await response.json();
    } catch (error) {
        console.error('Search error:', error);
        return [];
    }
}

async function reverseGeocode(lat, lon) {
    try {
        const response = await fetch(`${GEO_URL}/reverse?lat=${lat}&lon=${lon}&limit=1&appid=${API_KEY}`);
        if (!response.ok) throw new Error('Reverse geocoding error');
        const data = await response.json();
        return data[0];
    } catch (error) {
        console.error('Reverse geocode error:', error);
        return null;
    }
}

// --- Demo Data (when no API key) ---
function getDemoData() {
    const now = Math.floor(Date.now() / 1000);
    return {
        current: {
            name: 'Mumbai',
            sys: {
                country: 'IN',
                sunrise: now - 3600,
                sunset: now + 21600
            },
            timezone: 19800,
            main: {
                temp: 32,
                feels_like: 36,
                temp_min: 28,
                temp_max: 35,
                humidity: 72,
                pressure: 1008
            },
            weather: [{
                main: 'Clouds',
                description: 'partly cloudy',
                icon: '02d'
            }],
            wind: {
                speed: 4.5,
                deg: 210
            },
            visibility: 8000,
            coord: { lat: 19.076, lon: 72.8777 }
        },
        forecast: {
            list: Array.from({ length: 40 }, (_, i) => ({
                dt: now + i * 10800,
                main: {
                    temp: 28 + Math.random() * 8,
                    temp_min: 26 + Math.random() * 4,
                    temp_max: 30 + Math.random() * 6,
                    humidity: 60 + Math.random() * 30
                },
                weather: [{
                    main: ['Clear', 'Clouds', 'Rain', 'Clouds', 'Clear'][Math.floor(Math.random() * 5)],
                    description: ['clear sky', 'few clouds', 'light rain', 'scattered clouds', 'sunny'][Math.floor(Math.random() * 5)],
                    icon: ['01d', '02d', '10d', '03d', '01d'][Math.floor(Math.random() * 5)]
                }],
                wind: { speed: 2 + Math.random() * 6, deg: Math.random() * 360 },
                pop: Math.random() * 0.5
            })),
            city: { timezone: 19800 }
        },
        air: {
            list: [{
                main: { aqi: 3 },
                components: {
                    pm2_5: 35.2,
                    pm10: 58.1,
                    no2: 42.5,
                    o3: 68.3,
                    so2: 8.4,
                    co: 423.6
                }
            }]
        }
    };
}

// --- Render Functions ---
function renderCurrentWeather(data) {
    const { name, sys, timezone, main, weather, wind, visibility: vis } = data;

    DOM.cityName.textContent = `${name}, ${sys.country}`;
    DOM.dateTime.textContent = formatDateTime(timezone);
    DOM.weatherIcon.src = getWeatherIconUrl(weather[0].icon, '4x');
    DOM.weatherIcon.alt = weather[0].description;
    DOM.temperature.textContent = formatTemp(main.temp);
    DOM.tempUnit.textContent = getUnitSymbol();
    DOM.weatherDescription.textContent = weather[0].description;
    DOM.feelsLike.textContent = `${formatTemp(main.feels_like)}${getUnitSymbol()}`;
    DOM.tempMax.textContent = `${formatTemp(main.temp_max)}${getUnitSymbol()}`;
    DOM.tempMin.textContent = `${formatTemp(main.temp_min)}${getUnitSymbol()}`;

    // Details
    DOM.humidity.textContent = `${main.humidity}%`;
    DOM.humidityBar.style.width = `${main.humidity}%`;
    DOM.windSpeed.textContent = `${windSpeedConvert(wind.speed)} ${getSpeedUnit()}`;
    DOM.windArrow.style.transform = `rotate(${wind.deg}deg)`;
    DOM.windDir.textContent = getWindDirection(wind.deg);
    DOM.pressure.textContent = `${main.pressure} hPa`;
    DOM.visibility.textContent = `${(vis / 1000).toFixed(1)} km`;
    DOM.sunrise.textContent = formatTime(sys.sunrise, timezone);
    DOM.sunset.textContent = formatTime(sys.sunset, timezone);

    setGlowColor(weather[0].main);
    updateBackground(weather[0].main);
}

function renderHourlyForecast(data, timezone) {
    const hourlyData = data.list.slice(0, 12);

    DOM.hourlyScroll.innerHTML = hourlyData.map((item, index) => {
        const precip = item.pop ? Math.round(item.pop * 100) : 0;
        return `
            <div class="hourly-card ${index === 0 ? 'now' : ''}">
                <div class="hourly-time">${index === 0 ? 'Now' : getHourLabel(item.dt, timezone)}</div>
                <img class="hourly-icon" src="${getWeatherIconUrl(item.weather[0].icon)}" alt="${item.weather[0].description}">
                <div class="hourly-temp">${formatTemp(item.main.temp)}°</div>
                ${precip > 0 ? `<div class="hourly-precip"><i class="fas fa-droplet"></i> ${precip}%</div>` : ''}
            </div>
        `;
    }).join('');
}

function renderDailyForecast(data) {
    // Group by day
    const dailyMap = new Map();
    data.list.forEach(item => {
        const date = new Date(item.dt * 1000).toDateString();
        if (!dailyMap.has(date)) {
            dailyMap.set(date, {
                dt: item.dt,
                tempMin: item.main.temp_min,
                tempMax: item.main.temp_max,
                weather: item.weather[0],
                temps: [item.main.temp]
            });
        } else {
            const day = dailyMap.get(date);
            day.tempMin = Math.min(day.tempMin, item.main.temp_min);
            day.tempMax = Math.max(day.tempMax, item.main.temp_max);
            day.temps.push(item.main.temp);
        }
    });

    const days = Array.from(dailyMap.values()).slice(0, 5);

    // Get global temp range for bar positioning
    const globalMin = Math.min(...days.map(d => d.tempMin));
    const globalMax = Math.max(...days.map(d => d.tempMax));
    const range = globalMax - globalMin || 1;

    DOM.dailyForecast.innerHTML = days.map(day => {
        const left = ((day.tempMin - globalMin) / range) * 100;
        const width = ((day.tempMax - day.tempMin) / range) * 100;

        return `
            <div class="daily-card">
                <div class="daily-day">${getDayName(day.dt)}</div>
                <img class="daily-icon" src="${getWeatherIconUrl(day.weather.icon)}" alt="${day.weather.description}">
                <div class="daily-desc">${day.weather.description}</div>
                <div class="daily-temps">
                    <span class="daily-temp-min">${formatTemp(day.tempMin)}°</span>
                    <div class="daily-temp-bar">
                        <div class="daily-temp-bar-fill" style="left: ${left}%; width: ${Math.max(width, 10)}%"></div>
                    </div>
                    <span class="daily-temp-max">${formatTemp(day.tempMax)}°</span>
                </div>
            </div>
        `;
    }).join('');
}

function renderAirQuality(data) {
    const aqi = data.list[0].main.aqi;
    const components = data.list[0].components;

    const aqiLabels = ['', 'Good', 'Fair', 'Moderate', 'Poor', 'Very Poor'];
    const aqiClasses = ['', 'aqi-good', 'aqi-fair', 'aqi-moderate', 'aqi-poor', 'aqi-very-poor'];

    DOM.aqiValue.textContent = aqi;
    DOM.aqiValue.className = `aqi-value ${aqiClasses[aqi]}`;
    DOM.aqiLabel.textContent = aqiLabels[aqi];

    const items = [
        { name: 'PM2.5', value: components.pm2_5?.toFixed(1), unit: 'μg/m³' },
        { name: 'PM10', value: components.pm10?.toFixed(1), unit: 'μg/m³' },
        { name: 'NO₂', value: components.no2?.toFixed(1), unit: 'μg/m³' },
        { name: 'O₃', value: components.o3?.toFixed(1), unit: 'μg/m³' },
        { name: 'SO₂', value: components.so2?.toFixed(1), unit: 'μg/m³' },
        { name: 'CO', value: components.co?.toFixed(1), unit: 'μg/m³' }
    ];

    DOM.aqiDetails.innerHTML = items.map(item => `
        <div class="aqi-detail-item">
            <span class="aqi-detail-name">${item.name}</span>
            <span class="aqi-detail-value">${item.value} <small style="color:var(--text-tertiary);font-weight:400">${item.unit}</small></span>
        </div>
    `).join('');
}

function updateWeatherMap(lat, lon) {
    const mapUrl = `https://www.openstreetmap.org/export/embed.html?bbox=${lon - 0.5},${lat - 0.4},${lon + 0.5},${lat + 0.4}&layer=mapnik&marker=${lat},${lon}`;
    DOM.weatherMap.src = mapUrl;
}

function updateBackground(weatherMain) {
    const orb1 = document.querySelector('.bg-orb-1');
    const orb2 = document.querySelector('.bg-orb-2');
    const orb3 = document.querySelector('.bg-orb-3');

    const themes = {
        'Clear': {
            orb1: '#ffd740',
            orb2: '#ff6b35',
            orb3: '#ffab40',
            opacity1: 0.25,
            opacity2: 0.2
        },
        'Clouds': {
            orb1: '#90a4ae',
            orb2: '#78909c',
            orb3: '#607d8b',
            opacity1: 0.2,
            opacity2: 0.15
        },
        'Rain': {
            orb1: '#4fc3f7',
            orb2: '#0d47a1',
            orb3: '#1565c0',
            opacity1: 0.3,
            opacity2: 0.2
        },
        'Drizzle': {
            orb1: '#4fc3f7',
            orb2: '#29b6f6',
            orb3: '#039be5',
            opacity1: 0.25,
            opacity2: 0.2
        },
        'Thunderstorm': {
            orb1: '#bb86fc',
            orb2: '#7c4dff',
            orb3: '#651fff',
            opacity1: 0.3,
            opacity2: 0.25
        },
        'Snow': {
            orb1: '#e3f2fd',
            orb2: '#bbdefb',
            orb3: '#90caf9',
            opacity1: 0.3,
            opacity2: 0.25
        },
        'Mist': {
            orb1: '#cfd8dc',
            orb2: '#b0bec5',
            orb3: '#90a4ae',
            opacity1: 0.15,
            opacity2: 0.1
        }
    };

    const theme = themes[weatherMain] || themes['Clouds'];

    orb1.style.background = `radial-gradient(circle, ${theme.orb1} 0%, transparent 70%)`;
    orb2.style.background = `radial-gradient(circle, ${theme.orb2} 0%, transparent 70%)`;
    orb3.style.background = `radial-gradient(circle, ${theme.orb3} 0%, transparent 70%)`;
    orb1.style.opacity = theme.opacity1;
    orb2.style.opacity = theme.opacity2;
}

// --- Main Load Function ---
async function loadWeather(cityName) {
    if (state.isLoading) return;
    state.isLoading = true;

    DOM.errorMessage.classList.remove('visible');
    DOM.mainContent.style.opacity = '0.5';
    DOM.mainContent.style.pointerEvents = 'none';

    try {
        let lat, lon, data;

        if (!API_KEY) {
            // Demo mode — no API key
            data = getDemoData();
            lat = data.current.coord.lat;
            lon = data.current.coord.lon;
            state.currentCity = data.current.name;
            showToast('Running in demo mode. Add your API key for live data.', 'info');
        } else {
            // Real API mode
            const cities = await searchCity(cityName);
            if (!cities || cities.length === 0) {
                throw new Error('City not found');
            }

            lat = cities[0].lat;
            lon = cities[0].lon;
            state.currentCity = cities[0].name;
            data = await fetchWeatherData(lat, lon);
        }

        state.currentLat = lat;
        state.currentLon = lon;

        renderCurrentWeather(data.current);
        renderHourlyForecast(data.forecast, data.forecast.city?.timezone || data.current.timezone);
        renderDailyForecast(data.forecast);
        renderAirQuality(data.air);
        updateWeatherMap(lat, lon);

        localStorage.setItem(STORAGE_KEYS.lastCity, state.currentCity);

        DOM.mainContent.style.opacity = '1';
        DOM.mainContent.style.pointerEvents = 'auto';
    } catch (error) {
        console.error('Load weather error:', error);
        DOM.errorMessage.classList.add('visible');
        DOM.mainContent.style.opacity = '0';
        DOM.errorText.textContent = error.message === 'City not found'
            ? 'City not found. Please try a different name.'
            : 'Failed to load weather data. Please check your connection.';
    } finally {
        state.isLoading = false;
        DOM.loadingScreen.classList.add('hidden');
    }
}

async function loadWeatherByCoords(lat, lon) {
    if (state.isLoading) return;
    state.isLoading = true;

    DOM.errorMessage.classList.remove('visible');
    DOM.mainContent.style.opacity = '0.5';
    DOM.mainContent.style.pointerEvents = 'none';

    try {
        let data;

        if (!API_KEY) {
            data = getDemoData();
            state.currentCity = data.current.name;
            showToast('Running in demo mode. Add your API key for live data.', 'info');
        } else {
            data = await fetchWeatherData(lat, lon);
            const geoData = await reverseGeocode(lat, lon);
            state.currentCity = geoData?.name || data.current.name;
        }

        state.currentLat = lat;
        state.currentLon = lon;

        renderCurrentWeather(data.current);
        renderHourlyForecast(data.forecast, data.forecast.city?.timezone || data.current.timezone);
        renderDailyForecast(data.forecast);
        renderAirQuality(data.air);
        updateWeatherMap(lat, lon);

        localStorage.setItem(STORAGE_KEYS.lastCity, state.currentCity);

        DOM.mainContent.style.opacity = '1';
        DOM.mainContent.style.pointerEvents = 'auto';
    } catch (error) {
        console.error('Load weather by coords error:', error);
        DOM.errorMessage.classList.add('visible');
    } finally {
        state.isLoading = false;
        DOM.loadingScreen.classList.add('hidden');
    }
}

// --- Search Handlers ---
DOM.searchInput.addEventListener('input', (e) => {
    const query = e.target.value.trim();

    if (query.length > 0) {
        DOM.searchClear.classList.add('visible');
    } else {
        DOM.searchClear.classList.remove('visible');
        DOM.searchSuggestions.classList.remove('active');
        return;
    }

    clearTimeout(state.searchTimeout);
    state.searchTimeout = setTimeout(async () => {
        if (query.length < 2) return;

        if (!API_KEY) {
            // Demo suggestions
            const demoCities = [
                { name: 'Mumbai', country: 'IN', state: 'Maharashtra', lat: 19.076, lon: 72.8777 },
                { name: 'Delhi', country: 'IN', state: 'Delhi', lat: 28.6139, lon: 77.209 },
                { name: 'London', country: 'GB', state: 'England', lat: 51.5074, lon: -0.1278 },
                { name: 'New York', country: 'US', state: 'New York', lat: 40.7128, lon: -74.006 },
                { name: 'Tokyo', country: 'JP', state: '', lat: 35.6762, lon: 139.6503 },
                { name: 'Dubai', country: 'AE', state: '', lat: 25.2048, lon: 55.2708 },
                { name: 'Paris', country: 'FR', state: 'Île-de-France', lat: 48.8566, lon: 2.3522 },
                { name: 'Berlin', country: 'DE', state: 'Berlin', lat: 52.52, lon: 13.405 },
                { name: 'Sydney', country: 'AU', state: 'New South Wales', lat: -33.8688, lon: 151.2093 },
                { name: 'Moscow', country: 'RU', state: '', lat: 55.7558, lon: 37.6173 }
            ];
            const filtered = demoCities.filter(c =>
                c.name.toLowerCase().includes(query.toLowerCase())
            );
            renderSuggestions(filtered);
        } else {
            const cities = await searchCity(query);
            renderSuggestions(cities);
        }
    }, 400);
});

function renderSuggestions(cities) {
    if (!cities || cities.length === 0) {
        DOM.searchSuggestions.classList.remove('active');
        return;
    }

    DOM.searchSuggestions.innerHTML = cities.map(city => `
        <div class="suggestion-item" data-lat="${city.lat}" data-lon="${city.lon}" data-name="${city.name}">
            <i class="fas fa-location-dot"></i>
            <span>${city.name}${city.state ? ', ' + city.state : ''}</span>
            <span class="country">${city.country}</span>
        </div>
    `).join('');

    DOM.searchSuggestions.classList.add('active');

    // Add click handlers
    DOM.searchSuggestions.querySelectorAll('.suggestion-item').forEach(item => {
        item.addEventListener('click', () => {
            const name = item.dataset.name;
            DOM.searchInput.value = '';
            DOM.searchClear.classList.remove('visible');
            DOM.searchSuggestions.classList.remove('active');
            loadWeather(name);
        });
    });
}

DOM.searchInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
        const query = DOM.searchInput.value.trim();
        if (query) {
            DOM.searchSuggestions.classList.remove('active');
            loadWeather(query);
            DOM.searchInput.blur();
        }
    }
});

DOM.searchClear.addEventListener('click', () => {
    DOM.searchInput.value = '';
    DOM.searchClear.classList.remove('visible');
    DOM.searchSuggestions.classList.remove('active');
    DOM.searchInput.focus();
});

// Close suggestions on click outside
document.addEventListener('click', (e) => {
    if (!e.target.closest('.search-section')) {
        DOM.searchSuggestions.classList.remove('active');
    }
});

// --- Unit Toggle ---
DOM.unitToggle.addEventListener('click', () => {
    state.unit = state.unit === 'metric' ? 'imperial' : 'metric';
    DOM.unitLabel.textContent = state.unit === 'metric' ? '°C' : '°F';
    localStorage.setItem(STORAGE_KEYS.unit, state.unit);

    if (state.currentCity) {
        loadWeather(state.currentCity);
    }
    showToast(`Switched to ${state.unit === 'metric' ? 'Celsius' : 'Fahrenheit'}`, 'success');
});

// --- Geolocation ---
DOM.locationBtn.addEventListener('click', () => {
    if (!navigator.geolocation) {
        showToast('Geolocation is not supported by your browser.', 'error');
        return;
    }

    showToast('Getting your location...', 'info');

    navigator.geolocation.getCurrentPosition(
        (position) => {
            const { latitude, longitude } = position.coords;
            loadWeatherByCoords(latitude, longitude);
        },
        (error) => {
            const messages = {
                1: 'Location access denied. Please enable location permissions.',
                2: 'Location unavailable. Please try again.',
                3: 'Location request timed out. Please try again.'
            };
            showToast(messages[error.code] || 'Failed to get location.', 'error');
        },
        { enableHighAccuracy: true, timeout: 10000 }
    );
});

// --- Retry ---
DOM.retryBtn.addEventListener('click', () => {
    const lastCity = localStorage.getItem(STORAGE_KEYS.lastCity) || DEFAULT_CITY;
    loadWeather(lastCity);
});

// --- Sidebar ---
DOM.menuBtn.addEventListener('click', () => {
    DOM.sidebar.classList.add('active');
    DOM.sidebarOverlay.classList.add('active');
    renderSavedCities();
});

DOM.closeSidebar.addEventListener('click', closeSidebar);
DOM.sidebarOverlay.addEventListener('click', closeSidebar);

function closeSidebar() {
    DOM.sidebar.classList.remove('active');
    DOM.sidebarOverlay.classList.remove('active');
}

// --- Saved Cities ---
DOM.addCityBtn.addEventListener('click', () => {
    if (!state.currentCity) return;

    const exists = state.savedCities.find(c => c.name === state.currentCity);
    if (exists) {
        showToast(`${state.currentCity} is already saved.`, 'info');
        return;
    }

    state.savedCities.push({
        name: state.currentCity,
        lat: state.currentLat,
        lon: state.currentLon
    });
    localStorage.setItem(STORAGE_KEYS.savedCities, JSON.stringify(state.savedCities));
    renderSavedCities();
    showToast(`${state.currentCity} added to saved cities.`, 'success');
});

function renderSavedCities() {
    if (state.savedCities.length === 0) {
        DOM.savedCities.innerHTML = `
            <div style="text-align:center;padding:2rem 0;color:var(--text-tertiary);font-size:0.9rem;">
                <i class="fas fa-bookmark" style="font-size:2rem;margin-bottom:0.75rem;display:block;opacity:0.3"></i>
                No saved cities yet
            </div>
        `;
        return;
    }

    DOM.savedCities.innerHTML = state.savedCities.map((city, idx) => `
        <div class="saved-city-card" data-name="${city.name}">
            <div class="saved-city-info">
                <div class="saved-city-name">${city.name}</div>
                <div class="saved-city-temp">Tap to view</div>
            </div>
            <button class="remove-city" data-idx="${idx}" aria-label="Remove ${city.name}">
                <i class="fas fa-trash"></i>
            </button>
        </div>
    `).join('');

    // Click to load city
    DOM.savedCities.querySelectorAll('.saved-city-card').forEach(card => {
        card.addEventListener('click', (e) => {
            if (e.target.closest('.remove-city')) return;
            loadWeather(card.dataset.name);
            closeSidebar();
        });
    });

    // Remove city
    DOM.savedCities.querySelectorAll('.remove-city').forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.stopPropagation();
            const idx = parseInt(btn.dataset.idx);
            const removed = state.savedCities.splice(idx, 1);
            localStorage.setItem(STORAGE_KEYS.savedCities, JSON.stringify(state.savedCities));
            renderSavedCities();
            showToast(`${removed[0].name} removed.`, 'info');
        });
    });
}

// --- Header Scroll Effect ---
let lastScrollY = 0;
window.addEventListener('scroll', () => {
    if (window.scrollY > 20) {
        DOM.appHeader.classList.add('scrolled');
    } else {
        DOM.appHeader.classList.remove('scrolled');
    }
    lastScrollY = window.scrollY;
}, { passive: true });

// --- Update time every minute ---
setInterval(() => {
    // Re-render the date/time if we have data
    if (state.currentCity) {
        // Just update the time display
        const now = new Date();
        const timeStr = now.toLocaleTimeString('en-US', {
            hour: '2-digit',
            minute: '2-digit',
            hour12: true
        });
    }
}, 60000);

// --- Initialize ---
function init() {
    // Set unit label
    DOM.unitLabel.textContent = state.unit === 'metric' ? '°C' : '°F';

    // Load last city or default
    const lastCity = localStorage.getItem(STORAGE_KEYS.lastCity) || DEFAULT_CITY;
    loadWeather(lastCity);

    // Auto-refresh every 10 minutes
    setInterval(() => {
        if (state.currentCity) {
            loadWeather(state.currentCity);
        }
    }, 600000);
}

// Start the app
document.addEventListener('DOMContentLoaded', init);
