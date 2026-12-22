# Mozaik Ustası

Tezgâhtaki taşları sepete topla, aynı renkten üç taş mozaiğin o renkteki hücrelerini boyasın. Sepet (5 yuva) dolarsa seviye biter. Her mozaik bir şehrin bir parçasını kurar: on bir ülkeden on beş şehir, her biri kendi müziğiyle, kendi manzarasıyla ve her şehrin sonunda bir müze eseriyle. Üçlüler puan ve yıldız kazandırır, puanlar loncanın sıralama listesine yazılır. Tamamen çevrimdışı çalışan bir PWA; Capacitor ile mobil uygulamaya sarılmaya hazır.

![Ana ekran](docs/screenshots/home-world-city.png) ![Oyun](docs/screenshots/classic-level-3-play.png)

## Çalıştırma

```bash
npm install
npm run dev        # geliştirme sunucusu
npm test           # Vitest: kurallar, çözücü, boosterlar, kayıt, müzik, 180 seviyenin çözülebilirliği, puan, gökyüzü
npm run lint       # ESLint + Prettier
npm run build      # tip kontrolü + üretim derlemesi (dist/, sw.js dahil)
npm run e2e        # derlemeyi mobil Chromium'da oynatır (önce npm run build)
npm run build:artifact  # claude.ai sayfası için sürüm (dist-artifact/)
```

`npm run e2e` ilk 5 seviyeyi üç ekran boyutunda iki modda da otomatik oynar, bir seviyeyi bilerek kaybedip sonra kazanır, ağ kapalıyken açılışı ve kaydı, reklam arası kuralını, satın almayı, günlük mozaiği, ana şehir seçimini ve şehirlere göre müziği, 8 dilde taşma kontrolünü yapar. Ekran görüntüleri `artifacts/e2e/` altına düşer.

`build:artifact` claude.ai'da oynamak içindir: sayfa service worker'a izin vermediği için çevrimdışı katman yok, font aynı sürümüyle jsDelivr'den gelir, Capacitor yerine web davranışı kullanılır; derleme, pakete bağımlılık kodu girerse durur.

## Çevrimdışı oynamak

Oyun hiçbir zaman ağa çıkmaz; internet yalnızca ilk kurulum için gerekir. Üç yol var:

- **Android uygulaması (APK):** `main` dalına her gönderimde GitHub Actions bir APK üretir (Actions > Android APK > son çalışma > Artifacts > `mozaik-ustasi-android`). Zip'ten çıkan dosyayı telefona kopyalayıp açınca kurulur; "bilinmeyen kaynaklardan yükleme" izni istenir. Uygulama oyunun bütün dosyalarını içinde taşır, internet hiç gerekmez. Bu bir hata ayıklama (debug) imzalı APK'dır; Play Store için ayrı bir imza anahtarı gerekir.
- **Web uygulaması (PWA):** GitHub Pages açılırsa (Settings > Pages > Source: GitHub Actions) `pages.yml` oyunu `https://<kullanıcı>.github.io/Mozaik-Ustasi/` adresine koyar. Telefonda bir kez açıp Ayarlar'daki "Ana ekrana ekle" düğmesiyle (iPhone'da Safari > Paylaş > Ana Ekrana Ekle) eklenen simge internetsiz açılır. Pages kapalıyken iş akışı yayınlamadan durur.
- **Kendi sunucun:** `npm run build` çıktısı (`dist/`) herhangi bir HTTPS sunucuda aynı şekilde çalışır.

Ayarlar ekranı bu cihazda çevrimdışı oynanıp oynanamayacağını yazar. claude.ai sayfası çevrimdışı çalışamaz: sayfanın kendisi internet ister ve service worker'a izin vermez.

Elle Android paketi: Capacitor komut satırı Node 24 ister. `npm run build && npx cap add android && npx @capacitor/assets generate --android && npx cap sync android`, sonra `android/` klasöründe `./gradlew assembleDebug` (JDK 21 ve Android SDK gerekir). Simge ve açılış ekranı kaynakları `assets/` altında, `npm run icons` ile `public/icons/icon.svg`'den üretilir.

## Yapı

```
src/core/       saf oyun mantığı (DOM yok): kurallar, sıralı açılma, çözücü, boosterlar,
                seviye üretimi, ekonomi, kayıt, günlük mozaik, reklam arası kuralı
src/levels/     data/level-001..180.json ve yükleyici
src/scenes/     ekranlar; game/ altında canvas çizimi (GameView) ve oyun akışı (GameScene)
src/ui/         tema (tüm renkler theme.ts), vektör çizimler, bileşenler, stiller
                art/world/: şehirlerin manzarası (dağ, su, tarla, gökyüzü) günün saatine göre
src/services/   AdService, PurchaseService, AnalyticsService ve yerel sahteleri; ses, titreşim, depolama
                audio/music/: şehir temaları (themes.ts), besteci, sentezlenen çalgılar
src/i18n/       tr, en, es, pt, de, fr, ru, ar
src/app/        uygulama kökü, yönlendirme, test kancaları
src/config/     özellik bayrakları (orderedReveal)
tools/          seviye üretici/doğrulayıcı/çözücü, ikon üretici, e2e
build/          service worker şablonu ve önbellek listesini yazan Vite eklentisi
```

## Seviye üretimi

```bash
npm run levels:generate   # 180 seviyeyi yeniden üretir (uzun sürer; numara verilebilir)
npm run levels:verify     # her seviyeyi iki modda çözer ve çözümü kurallarla yeniden oynatır
npm run levels:solve -- 12
```

Üretici önce sıralı açılma kurallarına uyan oynanabilir bir dokunuş sırası kurar, sonra bunu yığınlara dağıtır; ardından bağımsız arama çözücüsü seviyeyi klasik ve orderedReveal modunda ayrı ayrı çözer. İki modda da çözülemeyen aday dosyaya yazılmaz. `analysis` alanı çözücüden gelir: gereken hamle, en düşük sepet tepe değeri, rastgele "sıradan oyuncu" oyunlarındaki kazanma oranı ve tahmini süre. Zorluk dalgası `tools/levelPlan.ts` içinde.

Zorluğun asıl ölçüsü "en düşük sepet tepe değeri": kusursuz oyunun en sıkışık anında sepette kaç yuva dolu. 3 ise dikkatli oyuncu sepette en fazla iki serbest taş tutar ve seviyeyi planlayarak kaybedemez. Bu yüzden 9. seviyeden sonra her normal ve zor seviye için çözücünün 3 ile bitirilemediğini kanıtlaması (yani 4 yuva gerekmesi) aranır; zor seviyeler ayrıca daha uzun ve kazanma bandı daha düşüktür. Kolay seviyeler iki renk eksik, kısa ve sakin kalır.

## Şehirler ve müzik

| Şehir           | Ülke       | Mozaik deseni | Müzik                                                         |
| --------------- | ---------- | ------------- | ------------------------------------------------------------- |
| Truva           | Türkiye    | kilim         | lir arpejleri, Dor dizisi, def                                |
| Efes            | Türkiye    | Roma mozaiği  | aulos (dem borusuyla), Frig dizisi, 3/4 dans, zil             |
| Bizans İstanbul | Türkiye    | opus          | ison ve ilahi, birinci mod, çan, geniş yankı                  |
| Selçuklu Konya  | Türkiye    | Selçuklu      | ney ve def, Uşşak makamı, semai usulü                         |
| Osmanlı İznik   | Türkiye    | İznik         | ud, kanun, darbuka, Hicaz makamı, düyek                       |
| Fes             | Fas        | zellige       | gimbri ostinatosu, karkaba, el çırpma, çağrı-cevap            |
| Lizbon          | Portekiz   | azulejo       | Portekiz gitarı ve viola, fado menor akorları                 |
| Puebla          | Meksika    | talavera      | jarana, marimba (üçlü aralıklarla), 6/8 ile 3/4 arası, tarima |
| Kyoto           | Japonya    | seigaiha      | koto (oshide bükmeleriyle), shakuhachi, Miyako-bushi dizisi   |
| Semerkant       | Özbekistan | girih         | dutar ostinatosu, tanbur, nay, doira, Buzruk makamı           |
| Delft           | Hollanda   | Delft mavisi  | carillon çanları, sokak orgu arpeji, bas, majör               |
| Jaipur          | Hindistan  | jaali         | tanpura dem sesi, sitar (bükmeli), bansuri, tabla, Bhairav    |
| Kahire          | Mısır      | fayans        | ud, kanun, ney, darbuka (maksum), rık, Bayati makamı          |
| İsfahan         | İran       | Fars halısı   | setar, santur, ney, tombak, 3/4, Şur dastgahı                 |
| Cusco           | Peru       | tocapu        | charango, quena, sikus, bombo, çıngırak, Ant pentatoniği      |

Müzik dosya değil: `src/services/audio/music/` her çubuğu tema verisinden o an besteler ve WebAudio ile sentezler (telliler Karplus-Strong, nefesliler gürültülü nefesle, insan sesi formant süzgeciyle). Yazılı ezgiler her çalışta yeniden seçilip süslenir; bunlar gerçek eserlerin kopyası değil, her geleneğin dizisi, çalgısı ve usulüyle yazılmış kısa ezgiler. Türk makamları 12 eşit aralığa yuvarlanmaz, cent olarak yazılır (Hicaz'ın ikinci derecesi, Uşşak'ın yarım bemolü).

## Kararlar

- Phaser yerine düz Canvas 2D + DOM: oyun tek bir sahne ve birkaç menü; motor yüklemeden daha küçük ve kontrolü daha kolay.
- "12. seviyeden sonra reklam arası" ile "ilk 20 seviyede reklam arası yok" çeliştiği için katı olan seçildi: ilk reklam arası 21. seviyeden sonra, en sık 3 seviyede bir, yalnızca reklam hazırsa.
- orderedReveal varsayılan kapalı; Ayarlar ekranında sürüm yazısına 7 kez dokununca açılan geliştirici menüsünden açılır.
- Sepet dolunca "devam et" bir ekstra yuva verir (ödüllü reklam ya da jeton); sepet en fazla 7 yuvaya çıkar.
- Usta eli: orderedReveal'da sıradaki rengi, klasikte sepette en çok bulunan rengi tamamlar.
- Osmanlı şehri "Osmanlı İznik" olarak çizildi.
- 144 seviye, şehir başına 12 seviye: her şehir 12 parçadan kurulur. Yeni kültürler kendi çini geleneğiyle eşlendi: Fas zellige, Portekiz azulejo, Meksika talavera, Japonya seigaiha, Özbekistan girih, Hollanda Delft mavisi, Hindistan jaali.
- Son üç şehir (109-144) oyunun en zor bölümü: kazanma bantları daha dar, araya giren kolay seviye daha az ve yığınlardaki alt taşlar kapalı (yalnızca en üstteki taşın rengi görünür). Kapalı taş kuralı yalnız görüntüyü değiştirir; çözücü ve doğrulama tam bilgiyle çalışır, yani seviyeler yine çözülebilir.
- Oyun hissi: üçlülerde, kombolarda, boosterlarda, kazanınca ve sepet dolunca yumuşak bir ekran sarsıntısı var (ayarlardan kapanır, "hareketi azalt" açıksa hiç olmaz). 3,2 saniye içinde art arda gelen üçlüler kombo sayar; kombo sesi Hicaz dizisinde bir basamak yükselir. Kombo yalnızca his ve gösterim için, jeton vermez.
- Taşların her rengine ayrı bir İznik motifi verildi (lale, karanfil, gül, çintemani, saz yaprağı, yıldız); renk körü modundaki şekiller ayrıca duruyor.
- Ana ekranda şehir kırpılmadan tam görünür; kurulmamış parçalardan yalnızca sıradaki soluk silüet olarak yanıp söner. Şehirler ekranında kilitli şehirler tüm silüetleriyle önizlenir.
- Ana ekranda varılmış herhangi bir şehir seçilebilir (Şehirler ekranı); seçilmezse yeniden kurulan şehir gösterilir. Seviye içindeyken o seviyenin şehrinin müziği çalar.
- Müzik efekt sesinden ayrı bir ayar ve ana ekranda tek dokunuşla kapanır; tarayıcı izin vermeden ses çalınamadığı için ilk dokunuşta başlar.
- Şehir çizimleri düz kâğıt kesiği üslubunda kaldı (resim dosyası yok, hepsi SVG): üstüne taş örgüsü, gölge, su dalgası ve kültüre göre bulut eklendi; kurulmamış parçalar kesik çizgi yerine soluk silüet olarak görünür.
- Altı rengin aynı tahtaya girdiği seviyelerde lacivert taş kobalta çok yakın kaldı; yerine İznik'in mangan moru kullanıldı.
- Sahte mağaza fiyatları sabit USD; gerçek fiyatlar mağazadan gelecek.
- 180 seviye, 15 şehir. Her şehrin 12. seviyesi bir müze seviyesi: mozaik, o ülkenin müzelerindeki bir eserden (Truva'nın çift kulplu kadehi, Efes'in arılı sikkesi, bir İznik tabağı, bir firavun maskesi, bir İnka tuniği gibi) 13x13 çizilmiş bir yorumdur; kazanınca eserin adı ve kısa notu çıkar. Bunlar eserlerin kopyası değil, oyunun karo diline çevrilmiş yorumlarıdır.
- Puan: her üçlü 100, kombo sürerken her basamak +50 (en çok +250); bitirmek +500, booster kullanmadan bitirmek +500. Yıldız da var: kazanmak 1, üçlü başına 110 puanın üstü 2, 150'nin üstü 3 yıldız. İkisi birden seçildi çünkü puan sıralamayı, yıldız tekrar oynamayı besliyor.
- Sıralama listesi çevrimdışı: oyuncu 22 hayali lonca ustasıyla yarışır, sayfada bunun yerel bir liste olduğu yazar. Gerçek bir sıralama sunucu ister, prototip ağa çıkmaz.
- Kombo süresi sepetin solundaki ahşap çerçeveli kum saatinde akar; son saniyelerde kum kızarır, cam parlar ve titrer, süre bitince kum saati ters döner ve kombo sıfırlanır. Kum saatinin köşesindeki yıldız madalyon kombo sayısını gösterir; her basamağın rengi ayrı (×2 turkuaz, ×3 kobalt, ×4 safran ve dönen ışınlar, ×5 ve üstü mercan), "Kombo" yazısı da aynı renkte bir kurdele üstünde çıkar.
- Ses ve müzik düzeyi Ayarlar'daki iki kaydırıcıyla, açma-kapama Mola panelinden de yapılır.
- Arka plan resim dosyası değil: her şehrin dağları, suyu, tarlaları, ağaçları ve yapıları SVG olarak tam ekran boyunda boyanır, boyut değişince yeniden boyanır. Gökyüzü cihazın saatine uyar: güneş 40° kuzey enlemine (İstanbul, Madrid) göre gerçek konumunda durur, sabah solda doğar, öğlen yükselir, akşam sağda batar; renkler şafaktan gündüze, gün batımına ve geceye yumuşakça geçer, gece ay gerçek evresiyle görünür. Öğle vakti saatle 12:50 kabul edildi, yaz saati uygulanıyorsa bir saat sonra. Gökyüzü dört dakikada bir (güneşin yaklaşık bir derecesi) yumuşak bir geçişle yeniden boyanır. Ayarlar'dan kapatılınca hep gündüzdür. Ekran görüntüleri için `?sky=dawn|day|dusk|night` ya da `?at=18:20` adres eki kullanılabilir.
- Geniş ekranlarda (470 px üstü) telefon sütununun iki yanında şehrin manzarası açılır.

## Bilinen eksikler

- Arapça metinler çevrili ve sayfa `dir="rtl"` ile açılıyor, fakat ayna düzenin (ikon yönleri, canvas içindeki "Sıradaki" şeridi) ayrıca gözden geçirilmesi gerekiyor; ayrı iş.
- Gerçek reklam, satın alma ve analitik SDK'sı yok; olaylar yerel kuyrukta bekler, hiçbir yere gönderilmez. Sahte "satın alımları geri yükle" boş döner.
- orderedReveal oyuncu modeli için belirgin biçimde daha zor (180 seviyede ortalama kazanma oranı klasik/sıralı: kolay 0.63/0.39, normal 0.08/0.01, zor 0.04/0.01). Tüm seviyeler iki modda da çözülebilir, ama zorluk dalgası klasik moda göre ayarlandı.
- Zorluk gerçek oyuncu verisiyle ayarlanmadı. "Sıradan oyuncu" modeli ileriyi planlamaz, gerçek oyuncunun kazanma oranı bundan yüksek olur; zor seviyeler bu modelde normallerden çok az zor, asıl farkları uzunluk. Bantlar ve sepet hedefi `tools/levelPlan.ts` içinde.
- es, pt, de, fr, ru, ar çevirileri ana dili konuşan biri tarafından gözden geçirilmeli.
- Android projesi depoda tutulmuyor, her derlemede `npx cap add android` ile yeniden üretiliyor (Capacitor yükseltmelerinde eski kalmasın diye). APK GitHub Actions'ta derleniyor ama gerçek bir telefonda denenmedi. iOS paketi yok (Xcode ve Apple hesabı gerekir).
- Müzik kulakla dinlenerek ayarlanmadı. Her çalgının akordu ölçüldü (±3 cent), temaların ses düzeyi, sessiz anları ve taşmaları tarayıcıda çevrimdışı render edilerek ölçüldü; gerçek bir telefonda hoparlörden dinleyip çalgı tınılarını ve karışımı ince ayarlamak gerekiyor.
