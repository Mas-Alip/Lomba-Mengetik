# Lomba Ketik Satwa

Game mengetik online multipemain dengan animasi balapan hewan real-time (WebSockets + Canvas2D).

## Fitur Utama

- **4 Karakter Satwa**: *Si Kancil*, *Kilat Cheetah*, *Kelinci Lincah*, dan *Roket Kura* dengan animasi lari & efek turbo saat kombo menyala.
- **Mode Multipemain Real-Time**: **Balap Cepat** (langsung bertanding dengan pemain lain/bot), **Buat Ruang** (dapatkan kode ruang untuk dibagikan ke teman), dan **Gabung Ruang**.
- **Pilihan Bahasa & Jarak**: Mendukung teks Bahasa Indonesia dan English dengan jarak *Pendek*, *Standar*, dan *Maraton*.
- **Statistik & Podium**: Menghitung KPM (WPM), akurasi, kombo, suara efek ketikan, serta menyimpan rekor pribadi di browser.

## Menjalankan Secara Lokal

```bash
npm install
npm run dev
```

Buka `http://localhost:3000` di browser Anda.

## Build Produksi & Tes

```bash
npm run build
npm start
```

Untuk menjalankan unit test logika game:

```bash
npx tsx --test src/game/typingEngine.test.ts src/game/roomManager.test.ts
```
