# Amerikano (çevrimiçi)

Arkadaşlarla telefondan oynanan Amerikano kart oyunu. 4-8 kişi; boş koltuklara bilgisayar oturur.
Hiçbir ek paket gerekmez, sadece Node.js 18 veya üstü.

## Çalıştırma

```bash
node server.js
```

Sunucu açılınca iki adres yazar:

- `http://localhost:3000`: kendi bilgisayarından açmak için
- `http://192.168.x.x:3000`: aynı Wi-Fi'daki telefonlar için

## Nasıl oynanır

1. Biri **Oda kur**'a basar. 4 harfli bir oda kodu ve paylaşım bağlantısı çıkar.
2. Arkadaşlar bağlantıyı açar (ya da kodu girer) ve adını yazıp **Katıl**'a basar.
3. Oda sahibi oyuncu sayısını seçer, eksik koltuklara bilgisayar oturur. **Oyunu başlat**'a basar.
4. Her el bitince oda sahibi **Sonraki el**'e basar.

Bağlantısı kopan oyuncu sayfayı yeniden açınca kaldığı yerden devam eder.
Uzun süre dönmezse oda sahibi onu **Bota devret** ile bilgisayara bırakabilir. Oyuncu geri gelince kontrolü geri alır.

## İnternetten oynamak (herkes farklı yerdeyse)

Klasörü ücretsiz bir Node.js barındırma servisine yükleyin (örneğin Render, Railway, Fly.io):

- Başlatma komutu: `node server.js`
- Port: servis `PORT` ortam değişkenini verir, sunucu onu kullanır.

Odalar `rooms.json` dosyasına kaydedilir. Ücretsiz servislerde sunucu yeniden başlarsa bu dosya silinebilir; o durumda yeni oda kurmak yeterli.
