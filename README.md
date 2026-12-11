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

**Seçenekler** düğmesinden kart dizilişi, kart boyutu ve titreşim ayarlanır, oda bağlantısı kopyalanır.
Oda sahibi buradan süren oyunu bitirip lobiye dönebilir ya da **Mevcut oturumu sonlandır** ile odayı herkes için kapatabilir.
Diğer oyuncular buradan odadan ayrılabilir; oyun sürüyorsa yerine bilgisayar oynar.

Oyuncular masanın etrafında sandalyelerde oturur: sen en alttasın, sıradaki oyuncu sağında. Sırası gelen oyuncunun simgesi parlar; kart sayısı, çipi ve puanı simgesinin yanında görünür. Yerdeki perler, açan oyuncunun rengiyle gruplanır.

Bu tur çektiğin kartın altında **deste** ya da **yerden** yazar.
Bir kart seçince işlenebileceği perlerin altında kartın nereye gideceği yazar (**◀ Başına**, **Sonuna ▶**, **Küte ekle**, **Jokeri al**).
Biri kart işleyince yerdeki kart parlar, altında kimin hangi kartı eklediği görünür; kayıtta da hangi perin hangi ucuna işlendiği yazar.

Bağlantısı kopan oyuncu sayfayı yeniden açınca kaldığı yerden devam eder.
Uzun süre dönmezse oda sahibi onu **Bota devret** ile bilgisayara bırakabilir. Oyuncu geri gelince kontrolü geri alır.

## Çipler ve cezalar

- Herkes oyuna 50 çiple başlar. Bir el bitince kaybeden her oyuncu eli bitirene 1'er çip verir.
- Atılan kart 5 saniye boyunca alınabilir. Sıradaki oyuncu bedava alır, diğerleri 1 çip öder (kasaya). Öncelik oyun yönündedir, öncelikli oyuncu PAS diyebilir.
- Yerdeki bir pere işlenebilecek kartı atana 20 ceza puanı ve 1 çip kasaya.
- Perdeki jokerin yerine geçen kartı koyan jokeri alır; jokeri yere koyan oyuncuya (peri açan ya da sonradan işleyen) her joker için 20 ceza puanı ve 1 çip kasaya.
- Yeni açılan perlere (ilk açılış dahil) aynı tur kart işlenmez; sonraki turda eklenir.
- Bir turda bir serinin başına en fazla 2, sonuna en fazla 2 kart işlenir.
- Küt perindeki joker ancak kütün 4 rengi de gerçek kartla tamamlanınca alınır (101 kuralı). ♠7 ♥7 Joker kütünden jokeri almak için ♦7 ve ♣7 birlikte seçilip küte dokunulur. Serilerde tek kart yeter.
- Oyun bitince kasadaki çipler en düşük puanlı oyuncuya verilir.

## İnternetten oynamak (herkes farklı yerdeyse)

Klasörü ücretsiz bir Node.js barındırma servisine yükleyin (örneğin Render, Railway, Fly.io):

- Başlatma komutu: `node server.js`
- Port: servis `PORT` ortam değişkenini verir, sunucu onu kullanır.

Odalar `rooms.json` dosyasına kaydedilir. Ücretsiz servislerde sunucu yeniden başlarsa bu dosya silinebilir; o durumda yeni oda kurmak yeterli.
