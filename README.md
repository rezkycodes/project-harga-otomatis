# project-harga-otomatis

Mengisi kolom **Harga** otomatis di GitHub Project: `Harga = Point × 350.000`
(1.0 point = Rp 350.000, 2.0 point = Rp 700.000, dst).

GitHub Projects tidak punya kolom rumus, jadi workflow GitHub Actions ini membaca
kolom **Point** tiap 5 menit lalu menulis **Harga** yang sesuai. Item dengan Point
kosong dibiarkan. Harga yang sudah benar tidak ditulis ulang. Jadwal GitHub bisa
telat beberapa menit; untuk menjalankan segera, buka tab Actions lalu **Run workflow**.

## Pasang (sekali saja)

1. Buat token klasik di GitHub → Settings → Developer settings → Personal access tokens
   → Tokens (classic), dengan scope **`project`**. Kalau item project berasal dari issue
   di repo privat, centang juga **`repo`**, kalau tidak item-nya tidak terbaca (log akan
   menampilkan "tidak terbaca" dan workflow gagal).
2. Di repo ini: Settings → Secrets and variables → Actions → **New repository secret**,
   nama `GH_PROJECT_TOKEN`, isi dengan token tadi.
3. Project yang diurus adalah project milik pemilik repo dengan nomor **2**
   (Satu Akses Fitur V3). Untuk project lain, buat Actions variable `GH_PROJECT_NUMBER`.

Project harus punya field Number bernama `Point` dan `Harga`.

## Catatan

- Tarif ada di `src/harga.ts` (`HARGA_PER_POINT`).
- GitHub mematikan workflow terjadwal di repo publik yang tidak ada aktivitas 60 hari.
  Kalau berhenti, aktifkan lagi dari tab Actions.
- Tes: `bun test`.
