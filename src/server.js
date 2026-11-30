// [CI-TEST] Commit uji coba pipeline Jenkins - branch reika
// Perubahan ini hanya komentar dan tidak mengubah perilaku aplikasi.
// Tujuan: memastikan Jenkins mendeteksi commit/push baru dari branch reika.
const app = require('./app');

const PORT = Number(process.env.PORT) || 3000;

app.listen(PORT, () => {
  console.log(`Laparin app listening on port ${PORT}`);
});