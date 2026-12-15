export interface City { id: string; name: string; center: [number, number]; zoom: number; color: string; landmarks: { name: string; lat: number; lng: number }[] }

export const CITIES: City[] = [
  {
    id: 'mandi', name: 'Mandi', center: [31.7439, 76.9560], zoom: 11, color: '#ff6a00',
    landmarks: [
      { name: 'IIT Mandi (Kamand campus)', lat: 31.7755, lng: 76.9860 },
      { name: 'Mandi Bus Stand', lat: 31.7088, lng: 76.9318 },
      { name: 'Mandi Bus Drop-off (Victoria Bridge)', lat: 31.7125, lng: 76.9350 },
    ],
  },
  {
    id: 'delhi', name: 'Delhi', center: [28.6419, 77.2194], zoom: 12, color: '#ff8a1f',
    landmarks: [
      { name: 'New Delhi Railway Station', lat: 28.6428, lng: 77.2194 },
      { name: 'Kashmere Gate ISBT', lat: 28.6677, lng: 77.2283 },
      { name: 'Hazrat Nizamuddin Station', lat: 28.5880, lng: 77.2540 },
    ],
  },
  {
    id: 'gaya', name: 'Gaya', center: [24.7955, 84.9994], zoom: 13, color: '#ffa040',
    landmarks: [
      { name: 'Gaya Junction', lat: 24.7984, lng: 84.9992 },
      { name: 'Bodh Gaya (Mahabodhi)', lat: 24.6961, lng: 84.9912 },
    ],
  },
  {
    id: 'kharagpur', name: 'Kharagpur', center: [22.3302, 87.2700], zoom: 12, color: '#ff6a00',
    landmarks: [
      { name: 'Kharagpur Junction', lat: 22.3394, lng: 87.3207 },
      { name: 'IIT Kharagpur Main Gate', lat: 22.3149, lng: 87.3105 },
    ],
  },
  {
    id: 'dharwad', name: 'Dharwad', center: [15.4, 75.06], zoom: 10, color: '#ff6a00',
    landmarks: [
      { name: 'IIT Dharwad (Permanent campus)', lat: 15.4925, lng: 74.9895 },
      { name: 'Hubballi Junction', lat: 15.3510, lng: 75.1357 },
    ],
  },
];
export const cityOf = (lat: number, lng: number) => {
  let best = CITIES[0], bd = Infinity;
  CITIES.forEach((c) => { const d = (c.center[0] - lat) ** 2 + (c.center[1] - lng) ** 2; if (d < bd) { bd = d; best = c; } });
  return best;
};
