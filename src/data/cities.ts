export type Region = 'Europa' | 'Asien' | 'Ozeanien' | 'Amerika' | 'Afrika';

export interface City {
  id: string;
  name: string;
  country: string;
  flag: string;
  region: Region;
  /** IANA-Zeitzone, z. B. "Europe/Berlin" */
  tz: string;
  lat: number;
  lon: number;
  /** Feuerwerks-Farbpalette der Stadt */
  colors: string[];
}

/** Die Metropolen, von Ost nach West sortiert (Kiritimati feiert zuerst). */
export const CITIES: City[] = [
  { id: 'kiritimati', name: 'Kiritimati', country: 'Kiribati', flag: '🇰🇮', region: 'Ozeanien', tz: 'Pacific/Kiritimati', lat: 1.87, lon: -157.42, colors: ['#fbbf24', '#38bdf8', '#f472b6', '#ffffff'] },
  { id: 'auckland', name: 'Auckland', country: 'Neuseeland', flag: '🇳🇿', region: 'Ozeanien', tz: 'Pacific/Auckland', lat: -36.85, lon: 174.76, colors: ['#60a5fa', '#a78bfa', '#34d399', '#fef08a'] },
  { id: 'sydney', name: 'Sydney', country: 'Australien', flag: '🇦🇺', region: 'Ozeanien', tz: 'Australia/Sydney', lat: -33.87, lon: 151.21, colors: ['#fbbf24', '#fb7185', '#38bdf8', '#ffffff'] },
  { id: 'tokyo', name: 'Tokio', country: 'Japan', flag: '🇯🇵', region: 'Asien', tz: 'Asia/Tokyo', lat: 35.68, lon: 139.65, colors: ['#f43f5e', '#fde047', '#ffffff', '#c084fc'] },
  { id: 'seoul', name: 'Seoul', country: 'Südkorea', flag: '🇰🇷', region: 'Asien', tz: 'Asia/Seoul', lat: 37.57, lon: 126.98, colors: ['#60a5fa', '#f472b6', '#fbbf24', '#22d3ee'] },
  { id: 'shanghai', name: 'Shanghai', country: 'China', flag: '🇨🇳', region: 'Asien', tz: 'Asia/Shanghai', lat: 31.23, lon: 121.47, colors: ['#f43f5e', '#fde047', '#f472b6', '#ffffff'] },
  { id: 'singapore', name: 'Singapur', country: 'Singapur', flag: '🇸🇬', region: 'Asien', tz: 'Asia/Singapore', lat: 1.35, lon: 103.82, colors: ['#f43f5e', '#ffffff', '#fbbf24', '#38bdf8'] },
  { id: 'bangkok', name: 'Bangkok', country: 'Thailand', flag: '🇹🇭', region: 'Asien', tz: 'Asia/Bangkok', lat: 13.76, lon: 100.50, colors: ['#facc15', '#fb923c', '#e879f9', '#38bdf8'] },
  { id: 'mumbai', name: 'Mumbai', country: 'Indien', flag: '🇮🇳', region: 'Asien', tz: 'Asia/Kolkata', lat: 19.08, lon: 72.88, colors: ['#fb923c', '#4ade80', '#facc15', '#ffffff'] },
  { id: 'dubai', name: 'Dubai', country: 'VAE', flag: '🇦🇪', region: 'Asien', tz: 'Asia/Dubai', lat: 25.20, lon: 55.27, colors: ['#fbbf24', '#fef08a', '#ffffff', '#38bdf8'] },
  { id: 'moscow', name: 'Moskau', country: 'Russland', flag: '🇷🇺', region: 'Europa', tz: 'Europe/Moscow', lat: 55.75, lon: 37.62, colors: ['#ef4444', '#fbbf24', '#60a5fa', '#ffffff'] },
  { id: 'istanbul', name: 'Istanbul', country: 'Türkei', flag: '🇹🇷', region: 'Europa', tz: 'Europe/Istanbul', lat: 41.01, lon: 28.98, colors: ['#f43f5e', '#ffffff', '#38bdf8', '#fbbf24'] },
  { id: 'cairo', name: 'Kairo', country: 'Ägypten', flag: '🇪🇬', region: 'Afrika', tz: 'Africa/Cairo', lat: 30.04, lon: 31.24, colors: ['#f59e0b', '#fef08a', '#f87171', '#ffffff'] },
  { id: 'capetown', name: 'Kapstadt', country: 'Südafrika', flag: '🇿🇦', region: 'Afrika', tz: 'Africa/Johannesburg', lat: -33.92, lon: 18.42, colors: ['#34d399', '#fbbf24', '#60a5fa', '#fb7185'] },
  { id: 'cottbus', name: 'Cottbus', country: 'Deutschland', flag: '🇩🇪', region: 'Europa', tz: 'Europe/Berlin', lat: 51.76, lon: 14.33, colors: ['#fbbf24', '#f43f5e', '#38bdf8', '#fde047'] },
  { id: 'berlin', name: 'Berlin', country: 'Deutschland', flag: '🇩🇪', region: 'Europa', tz: 'Europe/Berlin', lat: 52.52, lon: 13.40, colors: ['#fde047', '#ef4444', '#60a5fa', '#ffffff'] },
  { id: 'rome', name: 'Rom', country: 'Italien', flag: '🇮🇹', region: 'Europa', tz: 'Europe/Rome', lat: 41.9, lon: 12.5, colors: ['#4ade80', '#ffffff', '#f43f5e', '#fbbf24'] },
  { id: 'paris', name: 'Paris', country: 'Frankreich', flag: '🇫🇷', region: 'Europa', tz: 'Europe/Paris', lat: 48.86, lon: 2.35, colors: ['#60a5fa', '#ffffff', '#fb7185', '#fbbf24'] },
  { id: 'london', name: 'London', country: 'Großbritannien', flag: '🇬🇧', region: 'Europa', tz: 'Europe/London', lat: 51.51, lon: -0.13, colors: ['#38bdf8', '#f43f5e', '#fef08a', '#ffffff'] },
  { id: 'reykjavik', name: 'Reykjavík', country: 'Island', flag: '🇮🇸', region: 'Europa', tz: 'Atlantic/Reykjavik', lat: 64.15, lon: -21.94, colors: ['#34d399', '#22d3ee', '#a78bfa', '#ffffff'] },
  { id: 'rio', name: 'Rio de Janeiro', country: 'Brasilien', flag: '🇧🇷', region: 'Amerika', tz: 'America/Sao_Paulo', lat: -22.91, lon: -43.17, colors: ['#4ade80', '#facc15', '#38bdf8', '#ffffff'] },
  { id: 'buenosaires', name: 'Buenos Aires', country: 'Argentinien', flag: '🇦🇷', region: 'Amerika', tz: 'America/Argentina/Buenos_Aires', lat: -34.60, lon: -58.38, colors: ['#38bdf8', '#ffffff', '#fde047', '#c084fc'] },
  { id: 'newyork', name: 'New York', country: 'USA', flag: '🇺🇸', region: 'Amerika', tz: 'America/New_York', lat: 40.71, lon: -74.01, colors: ['#fbbf24', '#38bdf8', '#f43f5e', '#ffffff'] },
  { id: 'toronto', name: 'Toronto', country: 'Kanada', flag: '🇨🇦', region: 'Amerika', tz: 'America/Toronto', lat: 43.65, lon: -79.38, colors: ['#f43f5e', '#ffffff', '#60a5fa', '#fde047'] },
  { id: 'mexico', name: 'Mexiko-Stadt', country: 'Mexiko', flag: '🇲🇽', region: 'Amerika', tz: 'America/Mexico_City', lat: 19.43, lon: -99.13, colors: ['#4ade80', '#ffffff', '#fb7185', '#fbbf24'] },
  { id: 'lasvegas', name: 'Las Vegas', country: 'USA', flag: '🇺🇸', region: 'Amerika', tz: 'America/Los_Angeles', lat: 36.17, lon: -115.14, colors: ['#facc15', '#f472b6', '#22d3ee', '#fb923c'] },
  { id: 'losangeles', name: 'Los Angeles', country: 'USA', flag: '🇺🇸', region: 'Amerika', tz: 'America/Los_Angeles', lat: 34.05, lon: -118.24, colors: ['#fb923c', '#f472b6', '#a78bfa', '#fde047'] },
  { id: 'sanfrancisco', name: 'San Francisco', country: 'USA', flag: '🇺🇸', region: 'Amerika', tz: 'America/Los_Angeles', lat: 37.77, lon: -122.42, colors: ['#fb923c', '#fde047', '#38bdf8', '#ffffff'] },
  { id: 'honolulu', name: 'Honolulu', country: 'USA', flag: '🇺🇸', region: 'Ozeanien', tz: 'Pacific/Honolulu', lat: 21.31, lon: -157.86, colors: ['#22d3ee', '#f472b6', '#fbbf24', '#4ade80'] }
];

export const CITY_BY_ID: Record<string, City> = Object.fromEntries(CITIES.map(c => [c.id, c]));

export const REGIONS: { id: Region | 'Alle'; label: string }[] = [
  { id: 'Alle', label: 'Alle' },
  { id: 'Europa', label: 'Europa' },
  { id: 'Asien', label: 'Asien' },
  { id: 'Ozeanien', label: 'Ozeanien & Pazifik' },
  { id: 'Amerika', label: 'Amerika' },
  { id: 'Afrika', label: 'Afrika' },
];
