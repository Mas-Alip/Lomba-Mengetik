import { AnimalProfile, RaceDistance, RaceLanguage } from './types';

export const ANIMALS: AnimalProfile[] = [
  {
    id: 'kancil',
    name: 'Si Kancil',
    tagline: 'Lincah & cerdik di tikungan cepat',
    accentColor: '#C86D44',
    secondaryColor: '#F3D2B3',
    laneColor: '#246E44',
  },
  {
    id: 'cheetah',
    name: 'Kilat Cheetah',
    tagline: 'Akselerasi buas saat kombo menyala',
    accentColor: '#E59A1A',
    secondaryColor: '#FFF1C7',
    laneColor: '#1E613B',
  },
  {
    id: 'kelinci',
    name: 'Kelinci Lincah',
    tagline: 'Lompatan ritmis berkecepatan tinggi',
    accentColor: '#6C7D8C',
    secondaryColor: '#F4F6F8',
    laneColor: '#246E44',
  },
  {
    id: 'kurakura',
    name: 'Roket Kura',
    tagline: 'Stabil tanpa salah dengan dorongan turbo',
    accentColor: '#2F9E66',
    secondaryColor: '#D6F5E3',
    laneColor: '#1E613B',
  },
];

export const BOT_NAMES: Record<string, string> = {
  kancil: 'Kancil Rimba (Bot)',
  cheetah: 'Cheetah Sabana (Bot)',
  kelinci: 'Kelinci Awan (Bot)',
  kurakura: 'Kura Turbo (Bot)',
};

const PROMPTS_ID: Record<RaceDistance, string[]> = {
  pendek: [
    'Kancil melompat lincah melewati sungai jernih di bawah sinar matahari pagi yang hangat.',
    'Angin berhembus kencang saat para pelari satwa memacu langkah menuju garis akhir.',
    'Jari menari cepat di atas papan ketik demi membawa pulang piala juara pertama.',
    'Suara sorak penonton menggema di stadion rumput hijau ketika bendera mulai dikibarkan.',
  ],
  standar: [
    'Di arena balap hutan tropis, empat satwa tangguh bersiap adu cepat sejak detik pertama. Setiap ketukan jari yang tepat akan mendorong langkah lebih jauh menuju garis finis.',
    'Pagi cerah menyinari lintasan tanah merah yang rapi. Penonton bersorak riuh melihat cheetah melesat di jalur dalam sambil dikejar kelinci lincah yang menjaga ritme napasnya.',
    'Mengetik dengan tenang dan akurat jauh lebih cepat daripada tergesa-gesa namun sering keliru. Fokus pada kata di depan mata, pertahankan kombo, dan raih podium utama hari ini.',
    'Awan putih bergerak pelan di langit biru stadion satwa. Dari garis awal hingga meter terakhir, konsistensi dan kecepatan tangan menjadi penentu siapa pemenang sejati.',
  ],
  maraton: [
    'Arena pacuan satwa tahun ini diikuti oleh pelari terbaik dari seluruh penjuru rimba. Sejak aba-aba dimulai, setiap peserta langsung melaju dengan gaya lari masing-masing yang penuh tenaga dan ketelitian tinggi.',
    'Kecepatan bukan hanya soal menggerakkan jari sekeras mungkin, tetapi menjaga irama mata dan pikiran agar selaras di setiap suku kata. Saat kombo terus bertambah tanpa kesalahan, tenaga ekstra akan muncul mendorongmu melampaui semua lawan.',
    'Sorak sorai dari tribun kayu membakar semangat seluruh pelari di lintasan rumput hijau. Kancil yang cerdik, cheetah yang gesit, kelinci yang lincah, dan kura-kura bertenaga roket saling kejar hingga tikungan akhir menuju pita kemenangan.',
  ],
};

const PROMPTS_EN: Record<RaceDistance, string[]> = {
  pendek: [
    'Swift animals dash across the emerald meadow as the crowd cheers toward the finish line.',
    'Steady fingers and sharp focus turn every clean word into pure racing speed on the track.',
    'Golden sunlight warms the turf while four nimble contenders sprint for the championship cup.',
  ],
  standar: [
    'Across the sunlit botanical stadium, four spirited animals burst out of the starting gate. Every accurate keystroke fuels a smooth stride down the turf lane toward the checkered banner.',
    'Speed comes from rhythm rather than panic. Keep your eyes ahead on the next word, protect your streak from typos, and watch your racer surge past the pack.',
  ],
  maraton: [
    'The annual woodland derby brings together the sharpest sprinters from every valley and ridge. From the very first whistle, each runner settles into a smooth cadence, turning focus and steady typing into unstoppable momentum down the final stretch.',
  ],
};

export const SPRINT_TEST_PROMPT = 'Kancil lari cepat.';

export function getRacePrompt(
  language: RaceLanguage,
  distance: RaceDistance,
  seed?: number,
): string {
  const bank = language === 'en' ? PROMPTS_EN[distance] : PROMPTS_ID[distance];
  const idx =
    seed !== undefined
      ? Math.abs(seed) % bank.length
      : Math.floor(Math.random() * bank.length);
  return bank[idx];
}

export function getAnimalProfile(id: string): AnimalProfile {
  return ANIMALS.find((a) => a.id === id) ?? ANIMALS[0];
}
