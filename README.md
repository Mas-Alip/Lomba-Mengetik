# Lomba Ketik Satwa

Game mengetik online multipemain dengan animasi balapan hewan real-time (Firebase Firestore + Canvas2D), siap di-host gratis selamanya di **GitHub Pages (`.github.io`)**.

## Fitur Utama

- **4 Karakter Satwa**: *Si Kancil*, *Kilat Cheetah*, *Kelinci Lincah*, dan *Roket Kura* dengan animasi lari & efek turbo saat kombo menyala.
- **Mode Balap Cepat & Ruang Online (Firestore)**:
  - **Tanpa Login**: Langsung bermain balapan melawan 3 Pelari Bot AI kapan saja.
  - **Masuk dengan Google**: Membuat dan bergabung ke Ruang Online (`Buat Ruang` / `Gabung Ruang` dengan kode ruang), sinkronisasi real-time antar-perangkat via Firebase Firestore, serta menyimpan rekor ke **Papan Skor Global**.
- **Pilihan Bahasa & Jarak**: Mendukung teks Bahasa Indonesia dan English dengan jarak *Pendek*, *Standar*, dan *Maraton*.

## Cara Deploy Gratis ke GitHub Pages (`username.github.io`)

1. Simpan/push perubahan repositori ini ke branch `main` di GitHub Anda.
2. Di repositori GitHub, buka **Settings → Pages**, lalu pada bagian **Build and deployment → Source** pilih **GitHub Actions**.
3. Workflow `.github/workflows/deploy.yml` akan otomatis mem-build dan mempublikasikan game Anda ke URL `.github.io`.
4. **Penting untuk Login Google & Multiplayer Online di `.github.io`**:
   - Buka [Firebase Console](https://console.firebase.google.com/) → pilih proyek Firebase Anda → **Authentication → Settings → Authorized domains** → klik **Add domain** → masukkan domain GitHub Pages Anda (contoh: `username.github.io`).

## Menjalankan Secara Lokal

```bash
npm install
npm run dev
```

Buka `http://localhost:3000` di browser Anda.

## Tes & Build

```bash
npm test
npm run build
```
