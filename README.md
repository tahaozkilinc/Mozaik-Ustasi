# Mozaik Master

Tezgâhtaki taşları sepete topla, aynı renkten üç taş mozaiğin o renkteki hücrelerini boyasın. Sepet (5 yuva) dolarsa seviye biter. 648 seviye: her üç mozaik bir şehrin bir parçasını kurar (ilki temelini atar, üçüncüsü bitirir); on dört ülkeden on sekiz şehir, her biri kendi müziğiyle, kendi manzarasıyla ve her şehrin sonunda bir müze eseriyle. Son üç şehirde mozaikler şehrin simge yapılarının silüetlerini çizer. Ana ekranda bulutlar akar, kuşlar uçar, şehrin kapısından biri çıkıp dolaşır. Üçlüler puan ve yıldız kazandırır, puanlar loncanın sıralama listesine yazılır. 38. seviyeden itibaren dört özel taş gelir: altın, mühürlü, çatlak ve gizemli. Enerji oyunu saatlik bir ritme bağlar (her seviye 1 enerji, 12 dakikada 1 geri gelir, en çok 5). Günlük hediye, yıldız sandığı, usta serisi ve telefonda kurulan hatırlatmalar (enerji doldu, her 24 saatte günün hediyesi) oyuncuyu geri çağırır. 13 dil. iOS ve Android uygulaması (Capacitor); oyun internetsiz oynanır, yalnızca reklamlar bağlantı ister.

![Ana ekran](docs/screenshots/home-world-city.png) ![Oyun](docs/screenshots/classic-level-3-play.png)

## Çalıştırma

```bash
npm install
npm run dev        # geliştirme sunucusu
npm test           # Vitest: kurallar, çözücü, boosterlar, kayıt, müzik, 648 seviyenin çözülebilirliği, puan, gökyüzü, ödüller
npm run lint       # ESLint + Prettier
npm run build      # tip kontrolü + üretim derlemesi (dist/, sw.js dahil)
npm run e2e        # derlemeyi mobil Chromium'da oynatır (önce npm run build)
npm run build:artifact  # claude.ai sayfası için sürüm (dist-artifact/)
npm run build:native    # telefon uygulamasının sayfası (dist/, geliştirme araçları olmadan)
```

`npm run e2e` ilk 5 seviyeyi üç ekran boyutunda iki modda da otomatik oynar, bir seviyeyi bilerek kaybedip sonra kazanır, ağ kapalıyken açılışı ve kaydı, reklam arası kuralını, satın almayı, günlük mozaiği, ana şehir seçimini ve şehirlere göre müziği, günlük hediyeyi, yıldız sandığını, usta serisini ve zor seviye uyarısını, özel taşları (altının ödemesi, mühürlü taşın dokunuşu reddetmesi, çatlağın kırılıp onarılması), 13 dilde taşma kontrolünü (tanıtım kartı dahil), içerik güvenlik politikasını ve telefon derlemesinde geliştirme araçlarının olmadığını denetler. Ekran görüntüleri `artifacts/e2e/` altına düşer.

`build:artifact` claude.ai'da oynamak içindir: sayfa service worker'a izin vermediği için çevrimdışı katman yok, font aynı sürümüyle jsDelivr'den gelir, Capacitor yerine web davranışı kullanılır; derleme, pakete bağımlılık kodu girerse durur.

## Telefon uygulaması

Oyun web'de yayınlanmayacak; `dist/` yalnızca geliştirme ve testler içindir. Telefon derlemesi (`npm run build:native`) ayrı bir moddur: geliştirici menüsü, test kancaları, sahte mağaza ve service worker derlemeye hiç girmez. Uygulama oyunun bütün dosyalarını içinde taşır, internetsiz oynanır.

GitHub Actions her `main` gönderiminde iki uygulamayı da derler, içini denetler ve emülatörde başlatır:

- **Android** (`android.yml`): Sürüm (release) derlemesi; kod küçültülmüş (R8), hata ayıklanamaz. Test derlemesi Google'ın test reklamlarını gösterir ve hata ayıklama anahtarıyla imzalanır: telefona kurmak için Actions > Android > son çalışma > Artifacts > `mozaik-ustasi-android`. Mağaza derlemesi `v1.0.0` gibi bir etiketle (ya da elle, "store" işaretlenerek) çalışır, gerçek reklamları ve yükleme anahtarını kullanır, Google Play için `.aab` da üretir; gereken bir gizli bilgi eksikse durur.
- **iOS** (`ios.yml`): Simülatör için derler, içini denetler ve bir iPhone simülatöründe başlatır. App Store derlemesi Android'deki gibi `v1.0.0` etiketiyle (ya da elle, "store" işaretlenerek) çalışır: gerçek reklamlarla derler, Apple'ın bulutta tuttuğu dağıtım sertifikasıyla App Store Connect API anahtarı üzerinden imzalar ve App Store Connect'e (TestFlight) yükler; gereken bir gizli bilgi eksikse durur. İncelemeye gönderme kararı App Store Connect'te verilir. Etiket her mağaza gönderiminde yalnızca bir kez kullanılır ve `package.json` sürümüyle aynı olmalı; derleme numarası çalışma numarasından gelir (12. çalışma 121, yeniden denenirse 122). Mac'te elle derlemek de mümkün: `npm ci && npm run build:native && npx cap add ios && npx @capacitor/assets generate --ios && npx tsx tools/native/configure-ios.ts && npx cap sync ios`, sonra `npx cap open ios`, Xcode'da Product > Archive.

Android ve iOS klasörleri depoda tutulmaz; her derlemede `npx cap add` ile yeniden üretilir ve `tools/native/configure-*.ts` güvenlik ayarlarını her seferinde uygular. Capacitor şablonu bir gün değişirse bu betikler derlemeyi durdurur, testleri de Capacitor'ın kendi şablonları üzerinde çalışır. Capacitor komut satırı Node 24 ister. Simge ve açılış ekranları `assets/` altında, `npm run icons` ile üretilir; çizim `tools/iconArt.ts` içinde: altın çerçeveli tek bir mozaik, krem zemin üzerinde 7x7 büyük parlak taştan bir İznik lalesi (kırmızı taç, safran damar, yeşil sap ve yapraklar), altında "Mozaik Master" yazar. Az ve büyük taş, simgenin ana ekranda küçükken de okunmasını sağlar. Yazı Lilita One yazı tipinden çizgiye çevrilir (opentype.js), böylece simge her yerde aynı görünür.

## Mağaza sayfası ve destek sitesi

- App Store sayfasını doldurmak: ekran görüntüleri yalnızca onları tutan geçici bir `store-art` dalına konur, sonra Actions > App Store page çalıştırılır; yükleme bitince dal silinebilir, depo kopyaları böylece hafif kalır (`tools/store/upload.ts`). İş App Store Connect API'siyle boş metin alanlarını İngilizce ve Türkçe doldurur, dolu alanlara dokunmaz ("replace texts" işaretlenirse `tools/store/listing.ts`'ten farklı olan her metni yazar); destek ve gizlilik bağlantılarını her zaman listing'deki adrese çeker; kategoriyi (Games > Puzzle, Casual; ikinci kategori Entertainment), telif hakkı satırını (yıl + geliştirici hesabının sahibinin adı, ya da `COPYRIGHT_HOLDER` depo değişkeni), içerik haklarını (üçüncü taraf içerik yok) ve inceleme bilgilerini (giriş gerekmez, inceleme notu) boşsa doldurur; iPhone 6.3", iPhone 6.9" ve iPad 13" ekran görüntülerini iki dilde yükler (o yuvalardaki eskilerin yerine); işlenmiş en yeni build'i sürüme seçer. Önce "dry run" ile çalıştırılır: yalnızca bakar ve ne değişeceğini yazar. Header ve arama sonucu görselleri de aynı iş akışıyla App Asset Library API'si üzerinden her dile yerleştirilir (`creative` seçeneği); sayfadaki görsel bizimkinden farklıysa yenisiyle değiştirilir. App Privacy'nin API'si yoktur, "No, we do not collect data" cevabı elle verilir. İşin kaydı herkese açık olduğundan hesap sahibinin adı ve inceleme iletişim bilgileri kayda yazılmaz.
- `npm run store`: App Store görsellerini üretir. Önce oyunun reklamsız web derlemesini kurar, gerçek seviyeleri çözücünün hamleleriyle oynayıp ekranları çeker (`tools/store/capture.ts`), sonra bunları başlıklı ekran görüntülerine, başlık (header) ve arama sonucu görsellerine dizer (`tools/store/compose.ts`) ve App Store Connect rehberini PDF olarak yazar (`tools/store/guide.ts`). Çıktı `artifacts/store/out/` altında: iPhone 6.3" (1206 x 2622), iPhone 6.9" (1320 x 2868), iPad 13" (2064 x 2752) ekran görüntüleri İngilizce ve Türkçe; header 3840 x 1646; arama sonucu 3840 x 2560 ve 1920 x 1280, hepsi PNG. Ad, simge ve yazılar Apple'ın "art safe area" kutusunun içinde durur; telefonlar ve taşlar kutunun dışında, kırpılabilecek süs olarak kalır. Her görselde oyunun adı (simge ve "Mozaik Master") yazar. Telefonlar gerçek iPhone gibi çizilir: Dynamic Island, saat ve pil durum çubuğu, ana ekran çizgisi ve yan tuşlar. Ekranlar çekilirken sayfaya telefonun güvenli alanı verilir, oyunun düğmeleri böylece telefondaki gibi durum çubuğunun altında kalır; durum çubuğu koyu ekranlarda kendiliğinden beyaz olur.
- Ürün sayfası metinleri (ad, alt başlık, tanıtım metni, açıklama, anahtar kelimeler, URL'ler) `tools/store/listing.ts` içinde; testi Apple'ın uzunluk sınırlarını ve anahtar kelimelerin addaki kelimeleri tekrarlamadığını denetler.
- Destek sitesi (`tools/site/`): ana sayfa, destek ve gizlilik politikası, İngilizce ve Türkçe. `website` iş akışı (`site.yml`) GitHub Pages'e yayınlar: `https://tahaozkilinc.github.io/Mozaik-Ustasi/`. Destek e-postası ve mağaza bağlantıları depo değişkenlerinden gelir (`SUPPORT_EMAIL`, `APP_STORE_URL`, `PLAY_STORE_URL`); hiçbiri koda yazılmaz. E-posta yoksa destek sayfası GitHub'daki destek talebi formunu (`.github/ISSUE_TEMPLATE/support.yml`) gösterir. Yerelde: `npm run site`, çıktı `dist-site/`. Aynı komut destek ve gizlilik metnini `docs/` altına Markdown belgeleri olarak da yazar (`docs/support.md`, `docs/privacy.md`, `docs/tr/destek.md`, `docs/tr/gizlilik.md`); App Store bağlantıları bunlara gider, GitHub onları sayfa olarak gösterir. Bir test, belgelerin site metniyle aynı kaldığını denetler.

## Güvenlik

- **Sayfa:** İçerik güvenlik politikası (CSP) yalnızca oyunun kendi betiklerini çalıştırır: satır içi ya da dışarıdan betik, eval, iframe, form ve dış ağ isteği yok. Sayfa uygulamanın içinden güvenli bir adresle (`https://localhost`, iOS'ta `capacitor://localhost`) yüklenir, başka bir sayfaya gidemez; WebView incelemesi ve Capacitor günlükleri kapalı (yerel hata ayıklama için `MOZAIK_WEBVIEW_DEBUG=1`).
- **Android:** Yedekleme kapalı (bulut yedeği ve yeni telefona aktarım dahil), düz HTTP kapalı, yalnızca sistemin sertifika otoritelerine güvenilir (kullanıcının eklediği sertifikayla trafik dinlenemez), sürüm derlemesi küçültülmüş ve hata ayıklanamaz. Yükleme anahtarı depoda değil, GitHub gizli bilgisindedir; derleme sırasında geçici bir dosyaya açılır ve hemen silinir.
- **iOS:** App Transport Security istisnasız açık (yalnızca HTTPS), reklam kimliği için Apple'ın izin penceresi 13 dilde. iPhone yalnızca dikey; iPad dört yöne döner ve ekranı başka uygulamayla paylaşabilir.
- **Oyun verisi:** Telefon derlemesi kayıttaki geliştirici alanlarını (bütün seviyelerin kilidi, deneme bayrakları) ve elle yazılmış "reklamlar kaldırıldı" bilgisini yok sayar; sahte mağaza yoktur, gerçek ödeme bağlanana kadar mağaza "yakında" der. Böylece kayıt dosyası değiştirilerek reklamlar kapatılamaz, bir şey bedavaya alınamaz.
- **Bağımlılıklar:** GitHub Actions adımları sürüm etiketine değil, değişmez commit kimliğine sabitli; her derleme, uygulamaya giren paketlerde bilinen yüksek önemli açık varsa durur (`npm audit --omit=dev`); Dependabot her hafta güvenlik güncellemesi önerir.
- **Derleme denetimi:** Android derlemesi APK hata ayıklanabilirse, yedekleme ya da düz HTTP açıksa, tam zamanlı alarm izni istiyorsa, AdMob kimliği ya da CSP eksikse, test kancaları ya da service worker içerdeyse, mağaza derlemesi hata ayıklama anahtarıyla imzalıysa durur. Emülatörde uygulamanın çöktüğünü, WebView'in incelenebildiğini ve yedeklemenin açıldığını da denetler. iOS derlemesi de aynı içerik denetiminden geçer.

## Reklamlar (AdMob)

Ödüllü reklam güçlendirici ve "devam et" için, geçiş reklamı seviye sonunda (21. seviyeden sonra, en sık 3 seviyede bir) çıkar. Sağlayıcı Google AdMob (`@capacitor-community/admob`).

- Hiçbir reklam izin adımından önce istenmez: gerekli bölgelerde (AB, İngiltere vb.) Google'ın onay formu, iOS'ta ardından Apple'ın izleme izni. "Hayır" denince de reklam çıkar, yalnızca kişiselleştirilmez. Ayarlar'da, yasa gerektiriyorsa "Reklam gizlilik seçenekleri" düğmesi görünür.
- Ödül yalnızca reklam sonuna kadar izlenince ve reklam kapanınca verilir; erken kapatılan reklam ödül vermez, bir reklam iki kez ödül veremez. Reklam çalarken oyun sesi durur.
- Bağlantı yokken reklam yüklenemez, ilgili teklifler gizlenir, oyun aynen oynanır. Başarısız yükleme her seferinde daha uzun bekler (en sık 5 dakikada bir); bağlantı gelince hemen yeniden dener.
- İçerik derecesi "ebeveyn rehberliği" (ParentalGuidance), oyun çocuklara yönelik olarak işaretlenmedi.
- Test derlemeleri, gizli bilgiler tanımlı olsa bile her zaman Google'ın test reklamlarını gösterir: kendi gerçek reklamına dokunmak AdMob hesabının kapanmasına yol açabilir. Gerçek reklamlar yalnızca mağaza derlemesinde ve bütün kimlikler doğruysa çıkar.

Bağlamak için:

1. AdMob'da iki uygulama (Android, iOS) ve her birinde iki reklam birimi aç: Ödüllü (Rewarded) ve Geçiş (Interstitial).
2. GitHub deposunda Settings > Secrets and variables > Actions altında şu gizli bilgileri ekle: `ADMOB_ANDROID_APP_ID` (`ca-app-pub-…~…`), `ADMOB_ANDROID_REWARDED`, `ADMOB_ANDROID_INTERSTITIAL` (`ca-app-pub-…/…`); iOS için de aynı üçü `IOS` ile. Mac'te iOS mağaza derlemesi için aynı değerler ortam değişkeni olarak verilir, birim kimliklerinin başında `VITE_` ile, ayrıca `ADS_LIVE=1` ve `VITE_ADS_LIVE=1`.
3. Android yükleme anahtarı: `keytool -genkeypair -v -keystore upload.jks -keyalg RSA -keysize 4096 -validity 10000 -alias upload`, sonra `base64 -w0 upload.jks` çıktısını `ANDROID_KEYSTORE_BASE64`, parolaları `ANDROID_KEYSTORE_PASSWORD` ve `ANDROID_KEY_PASSWORD`, takma adı `ANDROID_KEY_ALIAS` olarak ekle. Anahtar dosyasını ve parolaları güvenli bir yerde ayrıca sakla, depoya koyma.
4. App Store: App Store Connect'te Users and Access > Integrations > App Store Connect API altında Admin yetkili bir takım anahtarı (Team Key) oluştur ve `.p8` dosyasını indir (yalnızca bir kez indirilebilir). GitHub'a `APP_STORE_CONNECT_KEY` (`.p8` dosyasının tamamı, BEGIN ve END satırlarıyla), `APP_STORE_CONNECT_KEY_ID` (anahtarın Key ID'si), `APP_STORE_CONNECT_ISSUER_ID` (sayfanın üstündeki Issuer ID) ve `APPLE_TEAM_ID` (developer.apple.com > Account > Membership details > Team ID) ekle. App Store Connect'te `com.mozaikustasi.game` paket kimliğiyle uygulama kaydı önceden açılmış olmalı. iOS'un üç AdMob gizli bilgisi hiç yoksa App Store derlemesi reklamsız çıkar: AdMob eklentisi ve Google'ın reklam kütüphanesi uygulamaya girmez, izleme izni sorulmaz, oyun reklam tekliflerini gizler. Üçü birden eklenince sonraki derleme gerçek reklamlarla çıkar; yalnızca bir kısmı eklenmişse derleme durur.
5. `git tag v1.0.0 && git push origin v1.0.0` iki mağaza derlemesini de başlatır. Sonraki gönderimlerde önce `package.json` sürümü artırılır (`npm version 1.0.1 --no-git-tag-version`), sonra aynı numarayla etiket atılır.
6. Mağaza formları: Google Play'de reklam kimliği (AD_ID) kullanımını ve "reklam içerir" seçeneğini, App Store Connect'te AdMob'un topladığı verileri (cihaz kimliği, reklam verisi, ürün etkileşimi) bildir. İki mağaza da bir gizlilik politikası adresi ister.

## Yapı

```
src/core/       saf oyun mantığı (DOM yok): kurallar, sıralı açılma, çözücü, boosterlar,
                seviye üretimi, ekonomi, kayıt, günlük mozaik, reklam arası kuralı
src/levels/     data/level-001..648.json ve yükleyici
src/scenes/     ekranlar; game/ altında canvas çizimi (GameView) ve oyun akışı (GameScene)
src/ui/         tema (tüm renkler theme.ts), vektör çizimler, bileşenler, stiller
                art/world/: şehirlerin manzarası (dağ, su, tarla, gökyüzü) günün saatine göre
src/services/   AdService, PurchaseService, AnalyticsService ve yerel sahteleri; ses, titreşim, depolama
                audio/music/: şehir temaları (themes.ts), besteci, sentezlenen çalgılar
src/i18n/       tr, en, es, pt, de, fr, it, ru, ar, ja, ko, zh, id
src/app/        uygulama kökü, yönlendirme, test kancaları
src/config/     özellik bayrakları (orderedReveal)
tools/          seviye üretici/doğrulayıcı/çözücü, ikon üretici, e2e
build/          service worker, CSP ve claude.ai derlemesi için Vite eklentileri
```

## Seviye üretimi

```bash
npm run levels:generate   # 648 seviyeyi yeniden üretir (çok uzun sürer; numara verilebilir; GitHub'da 32 parçaya bölünmüş hâli: Levels iş akışı)
npm run levels:verify     # her seviyeyi iki modda çözer ve çözümü kurallarla yeniden oynatır
npm run levels:solve -- 12
npx tsx tools/playtest.ts 1 48   # iki oyuncu modeliyle seviye başına kazanma oranı
```

Üretici önce sıralı açılma kurallarına uyan oynanabilir bir dokunuş sırası kurar, sonra bunu yığınlara dağıtır; ardından bağımsız arama çözücüsü seviyeyi klasik ve orderedReveal modunda ayrı ayrı çözer. İki modda da çözülemeyen aday dosyaya yazılmaz. `analysis` alanı çözücüden gelir: gereken hamle, en düşük sepet tepe değeri, iki oyuncu modelinin kazanma oranı ve tahmini süre. "Sıradan oyuncu" ileriyi hiç planlamaz; "dikkatli oyuncu" (`src/core/players.ts`) ekranda görüneni görür (en üstteki taş ve altındaki üç taş, kapalı seviyelerde yalnız en üstteki), sepeti dolduracak dokunuştan kaçınır, topladığı rengi açacak yığını seçer ve yirmi dokunuşta bir dalgın bir dokunuş yapar. Zorluk dalgası dikkatli oyuncunun ilk denemede kazanma oranına göre kurulur: kolay seviyeler neredeyse hep, normaller çoğunlukla kazanılır, zorlar yarı yarıya ya da daha az. Bantlar `tools/levelPlan.ts` içinde.

Özel taşlar üretim sırasında yerleştirilir ve aynı kazanan dokunuş sırası onlarla da kazanmalıdır: mühür yalnızca o taşa gelinmeden yeterince üçlü bitmiş yere konur, çatlak taşın süresi kazanan sırada alındığı dokunuştan birkaç dokunuş fazlasıdır. Çözücü ve dikkatli oyuncu modeli de kuralları bilir: mühürlü taşa dokunmaz, süresi azalan çatlağı öne alır, gizemli taşı görmez. Altın taşların yarısı (yukarı yuvarlanarak) en baştan üstte görünür, kalanı yığınlarda gizli kalır.

Zorluğun asıl ölçüsü "en düşük sepet tepe değeri": kusursuz oyunun en sıkışık anında sepette kaç yuva dolu. 3 ise dikkatli oyuncu sepette en fazla iki serbest taş tutar ve seviyeyi planlayarak kaybedemez. Bu yüzden 9. seviyeden sonra her normal ve zor seviye için çözücünün 3 ile bitirilemediğini kanıtlaması (yani 4 yuva gerekmesi) aranır; zor seviyeler ayrıca daha uzun ve kazanma bandı daha düşüktür. Kolay seviyeler iki renk eksik, kısa ve sakin kalır.

## Şehirler ve müzik

![Ravenna: uçan kuşlar ve kapıdan çıkan yürüyüşçü](docs/screenshots/home-ravenna-life.png) ![Granada: Comares kulesinin silüeti](docs/screenshots/silhouette-granada.png)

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
| Ravenna         | İtalya     | altın mozaik  | organum demi, düz ilahi, lir, çan                             |
| Granada         | İspanya    | kesme çini    | ud, palmas, darbuka, Frig dizisi, Endülüs kadansı             |
| Yogyakarta      | Endonezya  | batik         | saron, bonang, suling, kendang, gong, slendro dizisi          |

Müzik dosya değil: `src/services/audio/music/` her çubuğu tema verisinden o an besteler ve WebAudio ile sentezler (telliler Karplus-Strong, nefesliler gürültülü nefesle, insan sesi formant süzgeciyle). Yazılı ezgiler her çalışta yeniden seçilip süslenir; bunlar gerçek eserlerin kopyası değil, her geleneğin dizisi, çalgısı ve usulüyle yazılmış kısa ezgiler. Türk makamları 12 eşit aralığa yuvarlanmaz, cent olarak yazılır (Hicaz'ın ikinci derecesi, Uşşak'ın yarım bemolü).

## Kararlar

- Uygulamanın adı her dilde ve ana ekranda "Mozaik Master": App Store'daki adla telefonda simgenin altında yazan ad aynı olsun diye (Apple 2.3.8). Depo adı ve paket kimliği (`com.mozaikustasi.game`) değişmedi; paket kimliği App Store kaydına bağlı.
- Simgenin mozaiği için seviyelerden biri değil, özel çizilmiş 7x7 bir İznik lalesi seçildi: oyundaki en küçük mozaik bile 9x9 ve simge boyutunda kalabalık duruyor. Zemin krem tutuldu, mavi zemin arka planla birleşip deseni okunmaz yapıyordu. Lale, oyunun İznik ve Türk çinisi kökünü tek bakışta anlatır. Simgedeki yazı daha kalın ve kenarlı Lilita One ile yazıldı ki küçükken de okunsun; mağaza görsellerindeki başlıklar El Messiri ile kaldı.
- Header ve arama görsellerinde 16:9 "universal" boyut (5244 x 2950) kullanılmadı: güvenli alanı çok küçük ve yalnızca PNG kabul ediyor; her yer için Apple'ın kendi boyutu (header 3840 x 1646, arama 3840 x 2560) çizildi.
- Türkçe mağaza metninde İngilizce kelime yok (anahtar kelimeler dahil); bir test bunu denetler.
- Simgede oyunun adı yazar (isteğe göre). Apple simgede yazıyı önermez ama yasaklamaz; ana ekranda ad simgenin altında ayrıca görünür. Android'in yuvarlak kesimlerinde yazı kesilmesin diye uyarlanabilir simgede çizim güvenli dairenin içine küçültüldü. Mağaza görsellerinde ve sitede adın yanında duran simge yazısız sürümdür, ad iki kez yazmasın diye.
- Mağaza görselleri oyundan çekilen gerçek ekranlardır; reklamsız derlemeden çekildikleri için App Store'daki uygulamayla aynı görünürler. Lider tablosu ekranı kullanılmadı, çünkü yeni bir oyuncuda puanlar boş görünüyor; sahte puan yazmak yerine gün batımında Kyoto seçildi.
- Destek sitesi kişisel e-posta yayınlamaz: adres yalnızca `SUPPORT_EMAIL` değişkeni verilirse görünür, yoksa GitHub destek formu iletişim yolu olur. GitHub Pages'i açmak depo ayarı gerektirir ve henüz açılmadı; App Store'un destek ve gizlilik bağlantıları bu yüzden GitHub'ın gösterdiği `docs/` belgelerine gider, hiçbir ayar beklemeden çalışırlar. Pazarlama adresi (isteğe bağlı) boş bırakıldı. Pages açılırsa site aynı metinle yayına girer.
- Mağaza kapalı yazısı ("Mağaza yakında açılacak...") reklamlardan söz etmiyor: reklamsız iOS derlemesinde de doğru olsun diye.
- Phaser yerine düz Canvas 2D + DOM: oyun tek bir sahne ve birkaç menü; motor yüklemeden daha küçük ve kontrolü daha kolay.
- "12. seviyeden sonra reklam arası" ile "ilk 20 seviyede reklam arası yok" çeliştiği için katı olan seçildi: ilk reklam arası 21. seviyeden sonra, en sık 3 seviyede bir, yalnızca reklam hazırsa.
- orderedReveal varsayılan kapalı; Ayarlar ekranında sürüm yazısına 7 kez dokununca açılan geliştirici menüsünden açılır.
- Taş, parmak ekrana değince değil kalkınca alınır: dokunulan taş hafifçe içeri basar, parmak taştan kayıp başka yerde kalkarsa hiçbir şey olmaz; yanlış dokunuş böylece geri alınabilir.
- Sepet dolunca "devam et" bir ekstra yuva verir (ödüllü reklam ya da jeton); sepet en fazla 7 yuvaya çıkar. Kırılan çatlak ya da alınacak taş kalmaması da aynı düğmeyle onarılır (bkz. Özel taşlar).
- Usta eli: orderedReveal'da sıradaki rengi, klasikte sepette en çok bulunan rengi tamamlar.
- Osmanlı şehri "Osmanlı İznik" olarak çizildi.
- Şehir başına 36 seviye: her şehir 12 parçadan kurulur, her parça üç mozaikle; ilk mozaik parçanın temelini atar (ana ekranda yarısı görünür), üçüncüsü bitirir. Böylece her kazanç şehirde görünür bir şey değiştirir. Yeni kültürler kendi çini geleneğiyle eşlendi: Fas zellige, Portekiz azulejo, Meksika talavera, Japonya seigaiha, Özbekistan girih, Hollanda Delft mavisi, Hindistan jaali, İtalya altın mozaik (tessera), İspanya kesme çini (alicatado), Endonezya batik.
- Son dokuz şehir (325-648, Semerkant'tan Yogyakarta'ya) oyunun en zor bölümü: kazanma bantları daha dar, araya giren kolay seviye daha az ve yığınlardaki alt taşlar kapalı (yalnızca en üstteki taşın rengi görünür). Kapalı taş kuralı yalnız görüntüyü değiştirir; çözücü ve doğrulama tam bilgiyle çalışır, yani seviyeler yine çözülebilir.
- Oyun hissi: üçlülerde, kombolarda, boosterlarda, kazanınca ve sepet dolunca yumuşak bir ekran sarsıntısı var (ayarlardan kapanır, "hareketi azalt" açıksa hiç olmaz). 3,2 saniye içinde art arda gelen üçlüler kombo sayar; kombo sesi Hicaz dizisinde bir basamak yükselir. Kombo yalnızca his ve gösterim için, jeton vermez.
- Taşların her rengine ayrı bir İznik motifi verildi (lale, karanfil, gül, çintemani, saz yaprağı, yıldız); renk körü modundaki şekiller ayrıca duruyor.
- Ana ekranda şehir kırpılmadan tam görünür; kurulmamış parçalardan yalnızca sıradaki soluk silüet olarak yanıp söner. Şehirler ekranında kilitli şehirler tüm silüetleriyle önizlenir.
- Ana ekranda varılmış herhangi bir şehir seçilebilir (Şehirler ekranı); seçilmezse yeniden kurulan şehir gösterilir. Seviye içindeyken o seviyenin şehrinin müziği çalar.
- Müzik efekt sesinden ayrı bir ayar ve ana ekranda tek dokunuşla kapanır; tarayıcı izin vermeden ses çalınamadığı için ilk dokunuşta başlar.
- Şehir çizimleri düz kâğıt kesiği üslubunda kaldı (resim dosyası yok, hepsi SVG): üstüne taş örgüsü, gölge, su dalgası ve kültüre göre bulut eklendi; kurulmamış parçalar kesik çizgi yerine soluk silüet olarak görünür.
- Altı rengin aynı tahtaya girdiği seviyelerde lacivert taş kobalta çok yakın kaldı; yerine İznik'in mangan moru kullanıldı.
- Sahte mağaza fiyatları sabit USD; gerçek fiyatlar mağazadan gelecek.
- 648 seviye, 18 şehir. Her şehrin son (36.) seviyesi bir müze seviyesi: mozaik, o ülkenin müzelerindeki bir eserden (Truva'nın çift kulplu kadehi, Efes'in arılı sikkesi, bir İznik tabağı, bir firavun maskesi, bir İnka tuniği, Ravenna'nın su içen güvercinleri, Elhamra'nın kanatlı vazosu, bir gamelan gongu gibi) 13x13 çizilmiş bir yorumdur; kazanınca eserin adı ve kısa notu çıkar. Bunlar eserlerin kopyası değil, oyunun karo diline çevrilmiş yorumlarıdır.
- Puan: her üçlü 100, kombo sürerken her basamak +50 (en çok +250); bitirmek +500, booster kullanmadan bitirmek +500. Yıldız da var: kazanmak 1, üçlü başına 110 puanın üstü 2, 150'nin üstü 3 yıldız. İkisi birden seçildi çünkü puan sıralamayı, yıldız tekrar oynamayı besliyor.
- Sıralama listesi çevrimdışı: oyuncu 22 hayali lonca ustasıyla yarışır, sayfada bunun yerel bir liste olduğu yazar. Gerçek bir sıralama sunucu ister, prototip ağa çıkmaz.
- Kombo süresi sepetin solundaki ahşap çerçeveli kum saatinde akar; son saniyelerde kum kızarır, cam parlar ve titrer, süre bitince kum saati ters döner ve kombo sıfırlanır. Kum saatinin köşesindeki yıldız madalyon kombo sayısını gösterir; her basamağın rengi ayrı (×2 turkuaz, ×3 kobalt, ×4 safran ve dönen ışınlar, ×5 ve üstü mercan), "Kombo" yazısı da aynı renkte bir kurdele üstünde çıkar.
- Ses ve müzik düzeyi Ayarlar'daki iki kaydırıcıyla, açma-kapama Mola panelinden de yapılır.
- Arka plan resim dosyası değil: her şehrin dağları, suyu, tarlaları, ağaçları ve yapıları SVG olarak tam ekran boyunda boyanır, boyut değişince yeniden boyanır. Gökyüzü cihazın saatine uyar: güneş 40° kuzey enlemine (İstanbul, Madrid) göre gerçek konumunda durur, sabah solda doğar, öğlen yükselir, akşam sağda batar; renkler şafaktan gündüze, gün batımına ve geceye yumuşakça geçer, gece ay gerçek evresiyle görünür. Öğle vakti saatle 12:50 kabul edildi, yaz saati uygulanıyorsa bir saat sonra. Gökyüzü dört dakikada bir (güneşin yaklaşık bir derecesi) yumuşak bir geçişle yeniden boyanır. Ayarlar'dan kapatılınca hep gündüzdür. Ekran görüntüleri için `?sky=dawn|day|dusk|night` ya da `?at=18:20` adres eki kullanılabilir.
- Geniş ekranlarda (470 px üstü) telefon sütununun iki yanında şehrin manzarası açılır.
- Tabletler ve açık katlanır telefonlar: oyun her ekranda aynı sütun düzenini kullanır, yalnızca büyüklüğü değişir (`src/ui/stage.ts`). 470 px'ten geniş pencerede sütun en az 430x720 mantıksal piksel tutar ve ekranın yüksekliğine ölçeklenir. Dik tutulan tablette sütun en çok 600 piksele kadar genişleyip ekranı kenardan kenara doldurur; yatayda ortada durur, iki yanda şehrin manzarası açılır. Kısa pencerelerde (yatay telefonda bölünmüş ekran, alçak masaüstü penceresi) sütun küçülür ama en az 0,6 ölçekte kalır. Böylece iPad, Android tablet ya da katlanır telefonda başka bir oyun görünmez; aynı oyun ekrana göre büyür. Telefonlarda hiçbir şey değişmez.
- Ekran yönü: iPhone ve Android telefonlar dikey kalır. iPad, Android tabletler ve açık katlanır telefonlar (en kısa kenarı 600 dp ve üstü) dört yöne döner. Android 16'dan itibaren büyük ekranlarda yön kilidi zaten yok sayılıyor, iPadOS 26'da da tam ekran zorunluluğu (UIRequiresFullScreen) kaldırıldı; kilitlemek yerine düzen her yöne uyduruldu. Android'de karar `MainActivity` içinde verilir, katlanır telefon açılıp kapanınca yeniden verilir.
- Pencereler (kazanma, mola, ipucu): içerik ekrana sığmazsa panel önce sıkılaşır, sonra küçük boşlukları ve süsleri bırakır; en küçük telefonda (360x640) ve en uzun dillerde de düğmeler kaydırmadan görünür.
- Akıcılık: oyun tahtasındaki mozaik bir kez ayrı bir tuvale çizilip her karede kopyalanır; yalnızca o an yerleşen ve yanıp sönen hücreler yeniden çizilir. Kare başına betik süresi yarıya indi (3x telefonda 2,1'den 0,9 ms'ye, iPad Pro'da 2,6'dan 1,4 ms'ye). Oyun tuvali ekran yoğunluğu ile ölçeğin çarpımını 3 ile sınırlar; büyük tablet 3x bir telefondan fazla piksel boyamaz.
- Zorluk dalgası her şehirde aynı ritmi izler: kolay bir seviyeyle açılır, iki-üç normalden sonra bir zor gelir, zordan sonra hep kolay bir nefes seviyesi gelir. Zor seviye ana ekrandaki oyna düğmesinde alevle işaretlenir ve seviye "Zor seviye" kartıyla açılır; oyuncu sürprizle değil hazırlıkla girer.
- Usta serisi: yeni bir seviyeyi kaybetmeden art arda kazanmak seriyi büyütür; seri o seviyede ücretsiz booster verir (1 seri: geri al, 2: karıştır da, 3 ve üstü: ekstra yuva da). Ücretsiz boosterlar önce harcanır, stoktan düşmez. Seri yalnızca vazgeçince kırılır (yeniden dene, ana ekran ya da ilk hamleden sonra moladan çıkmak); kaybedip reklamla ya da jetonla devam etmek seriyi korur. Eski seviyeleri ve günlük mozaiği tekrar oynamak seriyi etkilemez.
- Yıldız sandığı: her 30 yıldızda bir sandık açılır, içindekiler önceden gösterilir (jeton ve booster, dört sandıkta bir döner). Yıldızlar en iyi sonuçtan sayıldığı için eski seviyeleri daha iyi oynamak da sandığı doldurur.
- Günlük hediye: yedi günlük takvim, gün geçtikçe büyür, yedinci gün usta eli verir. Bir gün atlanırsa birinci güne döner. Hediye yalnız uygulama açıldıktan sonraki ilk ana ekranda kendiliğinden açılır, bir seviyeden dönünce açılmaz.
- Kaybedince panel mozaiğin yüzde kaçının boyandığını gösterir; %70'in üstünde "Çok az kaldı!" der. Seri varsa vazgeçmenin onu sıfırlayacağı yazar.
- Dünya pazarı için: dört özel taş şehir şehir tanıtıldı (her biri kendi seviyesinde tek başına, tanıtım seviyesi kendi kademesinden kolay tutuldu), boosterlar teker teker açılıyor, kaybetme sebebi panelde söyleniyor ve devam etmek o sebebi onarıyor; dil sayısı 8'den 13'e çıktı (Asya ve İtalya/Endonezya pazarları). Uzaktan bildirim, gerçek sıralama sunucusu ve uygulama içi satın alma sunucu ya da mağaza hesabı istediği için bu turda yapılmadı.
- 648 seviye ve 13 dil tek pakette (yaklaşık 1,75 MB JavaScript, sıkıştırılmış 276 KB). İşlemci 6 kat yavaşlatılınca (düşük segment telefon benzeri) oyna düğmesi yaklaşık 1,1 saniyede görünüyor; bu yüzden veriyi parça parça yükleme yapılmadı. Vite büyük JSON dosyalarını zaten `JSON.parse` metni olarak paketliyor.
- Ana ekranda dar telefonlarda (420 px altı) üstteki "Mozaik Master" yazısı gizlenir; şehrin adı ve parça izi kırpılmadan kalır.
- Silüetler: Ravenna, Granada ve Yogyakarta'da (541-648) her parçanın son mozaiği şehrin bir simge yapısının silüeti (çan kulesi, San Vitale, Comares kulesi, nal kemer, Borobudur stupası, Prambanan kulesi, yanardağ gibi; şehir başına dört yapı, 33 seviye). Gökyüzü seviyeden seviyeye şafak, gündüz, gün batımı ve gece arasında döner, parçaların yarısında çizim aynalanır. Seviye daha az renk isterse önce parıltı göğe, sonra ayrıntı silüete katılır; silüet her durumda okunur. Bunlar 13x13 özgün piksel çizimler, fotoğraf ya da kopya değil. Günlük mozaik silüet çizmez.
- Giriş animasyonu: oyun her açılışta yaklaşık 3 saniyelik bir girişle başlar. İkondaki kobalt gökyüzü açılır, lale mozaiği altın çerçevesine çini çini çapraz bir dalgayla dizilir (önce krem zemin, sonra lale), sırlı yüzeyden bir parıltı geçer, "Mozaik Master" harf harf yükselir, altında altın bir çizgi açılır ve perde ana ekrana kalkar. Ana ekran bu sırada arkada çizilir, bekleme eklenmez. Ekrana dokunmak girişi hemen geçer; "hareketi azalt" açıksa yalnızca hazır logo görünür ve kısa bir solmayla kaybolur. Tarayıcı testleri ve mağaza çekimleri test bayrağıyla girişi atlar (`?intro=1` geri açar). Yazı, ikondaki Lilita One yazısının harf harf çizgiye çevrilmiş hâlidir (`tools/make-wordmark.ts`), böylece uygulamaya ikinci bir yazı tipi eklenmedi. Lale mozaiğinin verisi ikonla ortak (`src/ui/intro/logoMosaic.ts`), ikisi hep aynı kalır.
- Şehir arka planları yeniden çizildi: oyun ekranındaki ön plan artık düz şeritler değil, sise doğru açılan dört kat yumuşak tepe; her katın tepesine güneş vuruyor, çukurlarında sis toplanıyor. Ağaçlar her şehrin kendi bitkisi (zeytin, servi, sedir, fıstık çamı, hurma) ve güneşe bakan yüzleri aydınlık. Kahire ile Semerkant'ta tepe yerine kum tepeleri ve vahalar var. Bulut kümeleri tek bir gövde gibi gölgeleniyor, Delft ve Lizbon'un iri bulutları küçüldü. Ana ekrandaki şehir parçaları ışık alan hacimler gibi duruyor (üst sağ kenarda parıltı, alt solda gölge, ince koyu kontur); henüz kurulmamış parçalar soluk bir leke yerine şantiyedeki plan gibi beyaz kontur ve hafif dolguyla görünüyor. Uçurtmalar yalnızca Jaipur'un şehir çiziminde kaldı, gökyüzündeki kopyaları kırlangıç oldu.
- Ana ekrandaki hayat: iki küçük kuş sürüsü arada bir gökyüzünü kanat çırparak geçer, şehrin kapısı kurulmuşsa oradan biri çıkıp kısa bir yürüyüş yapar (Truva'da kapıdan ata doğru, Bizans'ta iskelede, Delft ve İsfahan'da köprüde). Bulutlar gibi bunlar da yalnızca transform ve opacity ile oynayan küçük HTML katmanlar; arkadaki dünya ve şehir çizimi onlar için yeniden boyanmaz. İşlemci 6 kat yavaşlatılınca ana ekran 60 fps'te kalıyor, uzun kare yok. Gece kuşlar uçmaz, "hareketi azalt" açıksa ikisi de görünmez.
- "Truvada ad çok saçma yerde" isteği "at" (tahta at) olarak okundu: at surun üstündeydi, şimdi kapıya bakarak ovada duruyor. Bütün şehir sahneleri tek tek incelendi; havada duran ya da suyun içinde kalan ayrıntılar (Efes'in servi ve çeşmesi, Konya'nın uçan evi, Kahire'nin devesi, İsfahan'ın çay tezgâhı, Jaipur'un roket gibi duran kulesi, Kyoto'nun beyaz top gibi çiçekleri) düzeltildi.
- Ayarlar'daki kaydırıcılar "Ses seviyesi" ve "Müzik seviyesi" adını aldı; çevrimdışı oyun satırı Ayarlar'dan kaldırıldı (oyun yine internetsiz oynanır).
- AdMob hesabı hazır olmadan iOS'a çıkabilmek için App Store derlemesi AdMob gizli bilgileri yoksa reklamsız yapılır (Android mağaza derlemesi hâlâ AdMob ister). Reklamsız sürümde App Store Connect'in gizlilik formuna "veri toplanmıyor" yazılır; reklamlı sürüme geçerken form AdMob'un verileriyle güncellenmeli.
- App Store'a ilk gönderim için sürüm `1.0.0` yapıldı (Ayarlar'da da bu yazar). TestFlight'a her `main` gönderiminde değil yalnızca sürüm etiketinde yüklenir: Apple her yüklemeyi işler ve Mac derleme süresi kısıtlı.
- Bölüm sayısı 432'den 648'e çıktı: her taş parçası artık üç mozaikle kurulur (temel, duvar, bitiş), şehir başına 36 seviye. Zorluk dalgası, özel taşların geliş seviyeleri ve büyüme hızları şehir uzunluğuna göre ölçeklendi; her şehir yine kendi yeni taşını getirir (altın 38, mühür 74, çatlak 110, gizemli 218, kapalı taşlar 325). Seviyeler GitHub Actions'ta 32 paralel işte üretildi (`.github/workflows/levels.yml`) ve hepsi yine çözücüyle doğrulandı. Kayıt sürümü 2 oldu: 1.0'da (iki mozaikli) oynanmış bir kayıt açılınca her parçanın ilk mozaiği ilk, son mozaiği son kalır, biten parça bitmiş kalır, yıldızlar ve puanlar yeni numaralarına taşınır; kimse bina ya da yıldız kaybetmez.
- Enerji: her kampanya seviyesine başlamak 1 enerji harcar; en çok 5 enerji, 12 dakikada bir geri gelir, yani boş çubuk bir saatte dolar ("saatlik sınır"). İlk 10 seviye (öğretici ve Truva'nın başı) ve günün mozaiği ücretsiz; kaybedince "devam et" yeni enerji istemez, "tekrar dene" ister. Biten enerji 100 jetonla (oyunda kazanılan jeton, gerçek para değil) hemen doldurulabilir; Çarşı'da da aynı satır var. Çubuk ana ekranda 9. seviyeden itibaren görünür. Telefonun saati geri alınırsa enerji ne gelir ne gider; ileri alınırsa enerji dolar (internetsiz oyunda saati doğrulayacak bir sunucu yok, bu bilerek kabul edildi).
- Giriş sesi: giriş animasyonu artık sesli. Gökyüzü açılırken yumuşak bir dem, çiniler çapraz çapraz yerine oturdukça her çaprazda bir cam tını (Hicaz dizisinde yükselen, kazanma ezgisiyle aynı renk), isim yükselirken sıcak bir akor, parıltıyla bir çan ve altın çizgiyle alçak bir taş vuruşu. Hepsi WebAudio ile uygulama içinde üretilir, dosya yok. Ses ayarı kapalıysa sessiz, ses seviyesi ayarını izler; dokunup geçince ses de hemen söner. Telefon uygulamasında ilk dokunuştan önce de çalar; tarayıcı izin vermezse sessiz kalır (geç başlayıp görüntüden kopmasın diye).

## Özel taşlar

Her biri kendi seviyesinde, yalnız başına ve gösterilen bir kartla tanıtılır; kart bir kez görülünce bir daha çıkmaz.

![Mühürlü taş kartı](docs/screenshots/tip-seal.png) ![Çatlak taş](docs/screenshots/crack-urgent.png) ![Altın taşlarla kazanç](docs/screenshots/gold-win.png) ![Taş kırıldı](docs/screenshots/fail-cracked.png)

| Taş     | İlk seviye                  | Kural                                                                                                                                         |
| ------- | --------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| Altın   | 38 (Efes)                   | Bir üçlüde bitince kazanınca 3 jeton daha öder. Tekrar oynanan seviyede diğer ödül gibi dörtte birine düşer.                                  |
| Mühürlü | 74 (Bizans)                 | Mühürdeki sayı kadar üçlü daha bitmeden alınamaz. Dokununca mühür sallanır, şerit ne kadar kaldığını söyler.                                  |
| Çatlak  | 110 (Konya)                 | Her dokunuş sayısını bir azaltır; sıfıra inmeden alınmazsa kırılır ve seviye kaybedilir. Altta duran çatlağın sayısı yığının üstünde görünür. |
| Gizemli | 218-324 (Fes'in ortasından) | Rengi yığının en üstüne gelene kadar saklıdır. Semerkant'tan sonra bütün alt taşlar zaten kapalı olduğu için orada kullanılmaz.               |

Kaybedince devam etmek (ödüllü reklam ya da 120 jeton) ne bitirdiyse onu onarır: sepet dolduysa bir yuva, taş kırıldıysa çatlakları onarıp 6 dokunuş süre, alınacak taş kalmadıysa üstteki mühürleri kırar. Panel başlığı da sebebe göre değişir. Karıştırma, çatlak taşları kendi renklerinin erken alınacağı yerlere, mühürlüleri geç alınacağı yerlere koyar; böylece karıştırma bir seviyeyi kazanılamaz hale getirmez.

Boosterlar da teker teker açılır (geri al 3, karıştır 5, ekstra yuva 8, usta eli 11. seviyede), her biri açıldığı seviyede bir kartla anlatılır; kilitli düğme kilit işaretiyle soluk durur.

## Hatırlatmalar

Yalnızca telefon uygulamasında ve yalnızca oyuncu "evet" derse: beşinci seviyeden sonra ana ekranda bir kez sorulur, "evet" denirse telefonun kendi izin penceresi açılır ("şimdi değil" o tek sistem iznini harcamaz). Ayarlar'dan açılıp kapanır. Hatırlatmalar telefonda kurulur, hiçbir sunucuya gitmez: enerji dolunca "Enerjin yeniden doldu!" (dolduğu an gece denk gelirse sabah 9'da), ayrıldıktan 24, 48 ve 72 saat sonra günün hediyesi ve mozaiği (aynı saatte; 21:00'den geç ise o akşam 20:30'da, 09:00'dan erkense 09:00'da), dolu yıldız sandığı (üç saat sonra, gündüzse) ve sessiz günlerden sonra (5. ve 7. akşam) bekleyen mozaik. Enerji bittiğinde açılan kartta "Dolunca haber ver" düğmesi de aynı izni ister. Oyuncu uygulamaya dönünce hepsi silinir, ayrılırken son duruma göre yeniden kurulur; gece hiç kurulmaz. Android'de tam zamanlı alarm izni bilerek kaldırıldı (Google Play bunu alarm ve takvim uygulamalarına bırakıyor); hatırlatma birkaç dakika kayabilir.

## Bilinen eksikler

- Arapça ekranlar sağdan sola aynalanıyor (düzen flex ve grid, `dir` ile dönüyor); oyun tahtası ve sayılar ise her dilde aynı yönde çiziliyor. Ana dili Arapça olan biri gözden geçirmeli.
- Gerçek ödeme (App Store / Google Play) ve analitik SDK'sı yok: telefon derlemesinde mağaza kapalı, web derlemesindeki sahte satın alma yalnızca geliştirme içindir. Analitik olaylar yerel kuyrukta bekler, hiçbir yere gönderilmez. Ödüllü reklamların sunucu tarafı doğrulaması (SSV) yok, çünkü oyunun sunucusu yok; ödüller yalnızca cihazdaki oyunu etkiler.
- orderedReveal belirgin biçimde daha zor. Tüm seviyeler iki modda da çözülebilir, ama zorluk dalgası klasik moda göre ayarlandı.
- Zorluk gerçek oyuncu verisiyle ayarlanmadı. "Dikkatli oyuncu" modeli insanın ne kadar ileri baktığına dair bir tahmin; gerçek oyuncu verisi gelince bantlar (`tools/levelPlan.ts`) buna göre kaydırılmalı. Seri, sandık ve hediye miktarları da tahmin; elde tutma verisiyle ayarlanmalı.
- es, pt, de, fr, it, ru, ar, ja, ko, zh, id çevirileri ana dili konuşan biri tarafından gözden geçirilmeli. Çince yalnız Basitleştirilmiş (zh); Tayvan ve Hong Kong cihazları da onu görür. Japonca, Korece ve Çince için yazı tipi cihazın kendi yazı tipine düşer (El Messiri bu alfabeleri içermez).
- Hatırlatmalar emülatörde denenmedi; gerçek bir telefonda izin penceresi, saat ve bildirim ikonu kontrol edilmeli. Uzaktan bildirim (push) yok, sunucu gerektirir.
- Özel taşların sayıları (altın jetonu, mühür ve çatlak sıklığı, onarımın 6 dokunuşu, booster açılış seviyeleri) tahmin; oyuncu verisiyle ayarlanmalı.
- Mühür, oynanabilecek yığınları azalttığı için dikkatli oyuncu modeline işi kolaylaştırıyor: 75-310 arasındaki birkaç zor seviye (ör. 76, 157, 243) hedef bandın üstünde, 0,6-0,75 kazanma oranında kaldı; üretici bunlar için daha uzun aradı ama banda daha yakın bir tahta bulamadı. Yine de her bölümde zor seviyeler normallerden açıkça zor (testler bunu denetliyor). Ortalamalar (kolay, normal, zor): 7-180: 0,99, 0,76, 0,56; 181-324: 0,95, 0,74, 0,48; 325-540: 0,95, 0,58, 0,35; 541-648: 0,91, 0,56, 0,37. Son bölümlerde birkaç normal seviye (ör. 340, 434, 519) normal bandın altında, zora yakın kaldı.
- Uygulamalar emülatörde ve simülatörde başlatılıyor ama gerçek bir telefonda ya da tablette denenmedi; tablet, katlanır ve bölünmüş ekran düzenleri tarayıcıda o ekran boyutlarıyla denendi. Ekran döndürme davranışı gerçek bir iPad'de ve Android tablette kontrol edilmeli. iOS App Store derlemesi ve yüklemesi henüz hiç çalıştırılmadı; ilk etiketli çalışmada denenecek. Kök (root) / jailbreak tespiti ve Play Integrity / App Attest yok: bunlar bir sunucu ister ve yalnızca cihazdaki oyunu koruyacaktı.
- Müzik kulakla dinlenerek ayarlanmadı. Her çalgının akordu ölçüldü (±3 cent), temaların ses düzeyi, sessiz anları ve taşmaları tarayıcıda çevrimdışı render edilerek ölçüldü; gerçek bir telefonda hoparlörden dinleyip çalgı tınılarını ve karışımı ince ayarlamak gerekiyor.
