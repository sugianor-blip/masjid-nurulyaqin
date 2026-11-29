# Website Masjid

## Konfigurasi sebelum online

Panel admin hanya aktif jika variabel lingkungan berikut dipasang pada server PHP:

```text
MASJID_ADMIN_USERNAME=nama-admin
MASJID_ADMIN_PASSWORD_HASH=<hash password PHP>
```

Buat hash password dengan perintah berikut, lalu simpan hasilnya sebagai nilai `MASJID_ADMIN_PASSWORD_HASH`:

```powershell
C:\xampp\php\php.exe -r "echo password_hash('ganti-dengan-password-kuat', PASSWORD_DEFAULT), PHP_EOL;"
```

Tambahkan juga `MASJID_DATA_DIR` dengan path folder **di luar document root** (contoh XAMPP: `C:\\xampp\\masjid-data`). Folder ini berisi `data.json`, backup otomatis, dan catatan rate-limit; jangan pernah diletakkan di `htdocs`.

Jangan memakai akun atau password contoh. Untuk hosting produksi, gunakan HTTPS dan pastikan modul Apache `headers`, `rewrite`, serta aturan `.htaccess` aktif. Backup otomatis dibuat sebelum setiap penyimpanan dan berada di `MASJID_DATA_DIR/backups`; tetap salin folder itu ke penyimpanan terpisah secara berkala.

## Konfigurasi lokal XAMPP

Login juga membutuhkan dua variabel lingkungan di proses Apache. Tambahkan berikut ini ke blok `<IfModule env_module>` pada `C:\xampp\apache\conf\httpd.conf` (gunakan username dan hash milik pengurus), kemudian restart Apache melalui XAMPP Control Panel:

```apache
SetEnv MASJID_ADMIN_USERNAME nama-admin
SetEnv MASJID_ADMIN_PASSWORD_HASH "$2y$...hasil-password_hash..."
SetEnv MASJID_DATA_DIR "C:/xampp/masjid-data"
```

Jangan menyimpan password teks biasa: buat hash dengan perintah pada bagian sebelumnya. Setelah Apache direstart, buka `http://localhost/web-masjid/admin.html` dan masuk menggunakan username serta password yang dipakai saat membuat hash.
