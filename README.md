# Mozaik Ustası

Tezgâhtaki taşları sepete topla, aynı renkten üç taş mozaiğin o renkteki hücrelerini boyasın. Sepet (5 yuva) dolarsa seviye biter. Tamamen çevrimdışı çalışan bir PWA; Capacitor ile mobil uygulamaya sarılmaya hazır.

![Oyun](docs/screenshots/classic-level-3-play.png)

## Çalıştırma

```bash
npm install
npm run dev        # geliştirme sunucusu
npm test           # Vitest: kurallar, çözücü, boosterlar, kayıt, 60 seviyenin çözülebilirliği
npm run lint       # ESLint + Prettier
npm run build      # tip kontrolü + üretim derlemesi (dist/, sw.js dahil)
npm run e2e        # derlemeyi mobil Chromium'da oynatır (önce npm run build)
npm run build:artifact  # claude.ai sayfası için sürüm (dist-artifact/)
```

`npm run e2e` ilk 5 seviyeyi üç ekran boyutunda iki modda da otomatik oynar, bir seviyeyi bilerek kaybedip sonra kazanır, ağ kapalıyken açılışı ve kaydı, reklam arası kuralını, satın almayı, günlük mozaiği ve 8 dilde taşma kontrolünü yapar. Ekran görüntüleri `artifacts/e2e/` altına düşer.

`build:artifact` claude.ai'da oynamak içindir: sayfa service worker'a izin vermediği için çevrimdışı katman yok, font aynı sürümüyle jsDelivr'den gelir, Capacitor yerine web davranışı kullanılır; derleme, pakete bağımlılık kodu girerse durur.

Mobil paket: `npx cap add android` / `npx cap add ios`, sonra `npm run build && npx cap sync`.

## Yapı

```
src/core/       saf oyun mantığı (DOM yok): kurallar, sıralı açılma, çözücü, boosterlar,
                seviye üretimi, ekonomi, kayıt, günlük mozaik, reklam arası kuralı
src/levels/     data/level-001..060.json ve yükleyici
src/scenes/     ekranlar; game/ altında canvas çizimi (GameView) ve oyun akışı (GameScene)
src/ui/         tema (tüm renkler theme.ts), vektör çizimler, bileşenler, stiller
src/services/   AdService, PurchaseService, AnalyticsService ve yerel sahteleri; ses, titreşim, depolama
src/i18n/       tr, en, es, pt, de, fr, ru, ar
src/app/        uygulama kökü, yönlendirme, test kancaları
src/config/     özellik bayrakları (orderedReveal)
tools/          seviye üretici/doğrulayıcı/çözücü, ikon üretici, e2e
build/          service worker şablonu ve önbellek listesini yazan Vite eklentisi
```

## Seviye üretimi

```bash
npm run levels:generate   # 60 seviyeyi yeniden üretir
npm run levels:verify     # her seviyeyi iki modda çözer ve çözümü kurallarla yeniden oynatır
npm run levels:solve -- 12
```

Üretici önce sıralı açılma kurallarına uyan oynanabilir bir dokunuş sırası kurar, sonra bunu yığınlara dağıtır; ardından bağımsız arama çözücüsü seviyeyi klasik ve orderedReveal modunda ayrı ayrı çözer. İki modda da çözülemeyen aday dosyaya yazılmaz. `analysis` alanı çözücüden gelir: gereken hamle, en düşük sepet tepe değeri, rastgele "sıradan oyuncu" oyunlarındaki kazanma oranı ve tahmini süre. Zorluk dalgası `tools/levelPlan.ts` içinde.

Zorluğun asıl ölçüsü "en düşük sepet tepe değeri": kusursuz oyunun en sıkışık anında sepette kaç yuva dolu. 3 ise dikkatli oyuncu sepette en fazla iki serbest taş tutar ve seviyeyi planlayarak kaybedemez. Bu yüzden 9. seviyeden sonra her normal ve zor seviye için çözücünün 3 ile bitirilemediğini kanıtlaması (yani 4 yuva gerekmesi) aranır; zor seviyeler ayrıca daha uzun ve kazanma bandı daha düşüktür. Kolay seviyeler iki renk eksik, kısa ve sakin kalır.

## Kararlar

- Phaser yerine düz Canvas 2D + DOM: oyun tek bir sahne ve birkaç menü; motor yüklemeden daha küçük ve kontrolü daha kolay.
- "12. seviyeden sonra reklam arası" ile "ilk 20 seviyede reklam arası yok" çeliştiği için katı olan seçildi: ilk reklam arası 21. seviyeden sonra, en sık 3 seviyede bir, yalnızca reklam hazırsa.
- orderedReveal varsayılan kapalı; Ayarlar ekranında sürüm yazısına 7 kez dokununca açılan geliştirici menüsünden açılır.
- Sepet dolunca "devam et" bir ekstra yuva verir (ödüllü reklam ya da jeton); sepet en fazla 7 yuvaya çıkar.
- Usta eli: orderedReveal'da sıradaki rengi, klasikte sepette en çok bulunan rengi tamamlar.
- Osmanlı şehri "Osmanlı İznik" olarak çizildi.
- 60 seviye, şehir başına 12 seviye: her şehir 12 parçadan kurulur.
- Sahte mağaza fiyatları sabit USD; gerçek fiyatlar mağazadan gelecek.

## Bilinen eksikler

- Arapça metinler çevrili ve sayfa `dir="rtl"` ile açılıyor, fakat ayna düzenin (ikon yönleri, canvas içindeki "Sıradaki" şeridi) ayrıca gözden geçirilmesi gerekiyor; ayrı iş.
- Gerçek reklam, satın alma ve analitik SDK'sı yok; olaylar yerel kuyrukta bekler, hiçbir yere gönderilmez. Sahte "satın alımları geri yükle" boş döner.
- orderedReveal oyuncu modeli için belirgin biçimde daha zor (ortalama kazanma oranı klasik/sıralı: kolay 0.67/0.56, normal 0.10/0.03, zor 0.08/0.03). Tüm seviyeler iki modda da çözülebilir, ama zorluk dalgası klasik moda göre ayarlandı.
- Zorluk gerçek oyuncu verisiyle ayarlanmadı. "Sıradan oyuncu" modeli ileriyi planlamaz, gerçek oyuncunun kazanma oranı bundan yüksek olur; zor seviyeler bu modelde normallerden çok az zor, asıl farkları uzunluk. Bantlar ve sepet hedefi `tools/levelPlan.ts` içinde.
- es, pt, de, fr, ru, ar çevirileri ana dili konuşan biri tarafından gözden geçirilmeli.
- iOS/Android proje klasörleri oluşturulmadı; müzik yok, yalnızca sentezlenmiş efektler var.
