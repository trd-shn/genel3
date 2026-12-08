import CrusherStudio, { type Brand } from '../components/CrusherStudio';
import { Faq } from '../components/ui';
import { MACHINE_SPECS, MACHINES } from '../engine/machines';

function Hero({
  kicker,
  title,
  sub,
  accent,
  stats,
}: {
  kicker: string;
  title: string;
  sub: string;
  accent: string;
  stats: [string, string][];
}) {
  return (
    <div className="mb-5 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
      <div className="max-w-2xl">
        <div className="mb-1.5 text-[11px] font-bold uppercase tracking-[0.2em]" style={{ color: accent }}>
          {kicker}
        </div>
        <h1 className="text-2xl font-black leading-tight tracking-tight text-white md:text-4xl">{title}</h1>
        <p className="mt-2 text-sm leading-relaxed text-zinc-400">{sub}</p>
      </div>
      <div className="flex flex-wrap gap-2">
        {stats.map(([v, l]) => (
          <div key={l} className="rounded-xl border border-white/[0.08] bg-white/[0.03] px-4 py-2 text-center">
            <div className="font-mono text-lg font-black tabular-nums text-white">{v}</div>
            <div className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500">{l}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

function Grid({ items, accent }: { items: [string, string][]; accent: string }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {items.map(([t, d]) => (
        <div key={t} className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-4 transition hover:border-white/15">
          <div className="mb-1 text-sm font-bold" style={{ color: accent }}>
            {t}
          </div>
          <p className="text-sm leading-relaxed text-zinc-400">{d}</p>
        </div>
      ))}
    </div>
  );
}

function H2({ children }: { children: string }) {
  return <h2 className="mb-3 mt-10 text-xl font-black tracking-tight text-white">{children}</h2>;
}

// ---------------- 1. NexusBoxLab ----------------
const NEXUS: Brand = {
  key: 'nexusboxlab',
  accent: '#a3e635',
  machines: [
    'press',
    'gear',
    'hook',
    'revolver',
    'scissors',
    'guillotine',
    'stamp',
    'vtwin',
    'triphammer',
    'metronome',
    'swing',
    'jaw',
    'twin',
    'quad',
  ],
  defaults: {
    machine: 'press',
    backdrop: 'Factory',
    ramStyle: 'Steel',
    ballStyle: 'Glossy',
    effect: 'Confetti',
    sound: 'Pop',
    title: '{target} topa ulaşır mı?',
    watermark: 'NexusBoxLab',
  },
  allowImages: true,
  presets: [
    {
      name: 'Klasik 400T Hidrolik Pres',
      author: 'DokXLab',
      tag: 'Fabrika · Çelik',
      patch: { machine: 'press', arena: 'Ring', ramStyle: 'Steel', ballStyle: 'Glossy', palette: 'Candy', backdrop: 'Factory', effect: 'Confetti', sound: 'Pop' },
    },
    {
      name: 'Neon 6’lı Revolver',
      author: 'Creator 6641',
      tag: 'Gece · Neon',
      patch: { machine: 'revolver', arena: 'Ring', ramStyle: 'Neon', ramColor: '#00f0ff', ballStyle: 'Neon', palette: 'Neon', backdrop: 'Grid', effect: 'Lightning', sound: 'Laser' },
    },
    {
      name: 'Altın Giyotin',
      author: 'Phoenix',
      tag: 'Stüdyo · Altın',
      patch: { machine: 'guillotine', arena: 'Ring', ramStyle: 'Gold', ballStyle: 'Marble', palette: 'Gold', backdrop: 'Studio', effect: 'Sparks', sound: 'Glass' },
    },
    {
      name: 'Kristal Dişli Kırıcı',
      author: 'Serenity',
      tag: 'Altıgen · Kristal',
      patch: { machine: 'gear', arena: 'Hexagon', ramStyle: 'Crystal', ramColor: '#38bdf8', ballStyle: 'Glass', palette: 'Ocean', backdrop: 'Night', effect: 'Bubbles', sound: 'Bubble' },
    },
    {
      name: 'Lav 4-Yönlü Pres',
      author: 'Balole',
      tag: 'Uzay · Lav',
      patch: { machine: 'quad', arena: 'Ring', ramStyle: 'Lava', ballStyle: 'Metal', palette: 'Fire', backdrop: 'Starfield', effect: 'Fireworks', sound: 'Cork' },
    },
    {
      name: 'İkaz Şeritli Dev Makas',
      author: 'DokXLab',
      tag: 'Teknik · Hazard',
      patch: { machine: 'scissors', arena: 'Ring', ramStyle: 'Hazard', ballStyle: 'Flat', palette: 'Rainbow', backdrop: 'Blueprint', effect: 'Shards', sound: 'Snap' },
    },
    {
      name: 'Karbon Tokmak Değirmeni',
      author: 'DokXLab',
      tag: 'Fabrika · Karbon',
      patch: { machine: 'stamp', arena: 'Ring', ramStyle: 'Carbon', ballStyle: 'Glossy', palette: 'Sunset', backdrop: 'Factory', effect: 'Stars', sound: 'Marimba' },
    },
  ],
};

export function NexusModule() {
  const A = NEXUS.accent;
  return (
    <div>
      <Hero
        kicker="01 · NexusBoxLab · nexusboxlab.com"
        title="Tatmin edici fizik videoları üret"
        sub="14 sanayi makinesinden birini seç, canlı olarak özelleştir, TikTok / Reels / Shorts için 1080×1920 kaydet. Sıkışan her top yeni kopyalara bölünür; platform ağzına kadar dolunca basınçtan patlar."
        accent={A}
        stats={[
          ['2.233', 'Üretici'],
          ['12.087', 'Kullanılan Özellik'],
          ['1.080 dk', 'Video Üretildi'],
        ]}
      />
      <CrusherStudio brand={NEXUS} />

      <H2>Neler oluşturabilirsin?</H2>
      <Grid
        accent={A}
        items={[
          ['14 sanayi makinesi', 'Hidrolik presler, vinç kancası, 6’lı revolver, dişli kırıcı, dev makas, V-twin motor ve daha fazlası. Her biri kendi kinematiğiyle ezer.'],
          ['19 platform şekli', 'Klasik halkadan yıldıza, kalbe, altıgene, haça ve dişli çarka kadar. Şekilli arenalar topların ceplerde kalmaması için tambur gibi döner.'],
          ['18 ram / çekiç malzemesi', 'Fırçalı çelik, ayna krom, ikaz şeritli, neon, ahşap, kristal, granit, karbon fiber, altın, bakır, pas, lav, buz, baklava sac.'],
          ['12 top stili', 'Parlak, cam, mermer, neon, piksel, metal, baloncuk, yüzlü, gezegen, emoji ve özel fotoğraf.'],
          ['13 ezilme efekti', 'Her sıkışmada konfeti, kıvılcım, şok dalgası, baloncuk, duman, yıldız, şimşek, havai fişek.'],
          ['14 patlama sesi + makine SFX', 'Pop, mantar tıpa, yumurta çatlaması, cam, marimba, çan, lazer — yanında gerçek hidrolik tıslama ve çelik çarpma sesleri.'],
        ]}
      />

      <H2>Kişiselleştir</H2>
      <Grid
        accent={A}
        items={[
          ['Arkadaşlarının yüzünü ez', 'Toplar sekmesinden herhangi bir fotoğraf yükle — her topun üstünde görünsün ve sıkışınca çoğalsın.'],
          ['Markanı tanıt', 'Ürünün topların üzerinde, logon arka planda (Görünüm → Arka Plan). İzleyicilerin geçemediği reklam klipleri.'],
          ['Tek tıkla 1080×1920 kayıt', 'Tarayıcında doğrudan 9:16 dikey Full HD video kaydet; platform patladığında otomatik indirilir.'],
        ]}
      />

      <H2>Sıkça Sorulan Sorular</H2>
      <div className="space-y-2">
        <Faq
          q="Toplar sıkışmadan patlar mı?"
          a="Hayır. Çift kilitli PBD sıkışma kuralı kullanılır: açık havadaki bir topa makine ne kadar hızlı vurursa vursun arkasında karşı destek yoksa sadece fırlar. Yalnızca duvar, ikinci parça veya sıkışmış top kalabalığı arasında kıstırılan ve yassılaşan toplar patlayıp bölünür."
        />
        <Faq
          q="Kendi fotoğrafımı veya logomu kullanabilir miyim?"
          a="Evet. Toplar sekmesinden toplara, Görünüm sekmesinden arka plana PNG veya JPG görsel yükleyebilirsin. Dosyalar yalnızca kendi tarayıcında işlenir."
        />
        <Faq
          q="Video çıktısı hangi kalitede?"
          a="Doğrudan simülasyon kanvasından 1080 × 1920 piksel (dikey 9:16) ve sesli olarak kaydedilir. Tarayıcına göre MP4 veya WebM olarak iner."
        />
      </div>
    </div>
  );
}

// ---------------- 3. Splitworks (1 Ball vs a Machine) ----------------
const SPLIT: Brand = {
  key: 'splitworks',
  accent: '#f97316',
  machines: ['press', 'gear', 'vtwin', 'stamp', 'scissors', 'triphammer', 'metronome', 'guillotine'],
  defaults: {
    machine: 'press',
    backdrop: 'Studio',
    ramStyle: 'Hazard',
    ballStyle: 'Glossy',
    palette: 'Candy',
    effect: 'Shockwave',
    sound: 'Pop',
    title: '{target} topa ulaşır mı?',
    watermark: '@kanaliniz',
  },
  ballStyles: ['Glossy', 'Flat', 'Glass', 'Neon'],
  palettes: ['Candy', 'Neon', 'Pastel', 'Ocean', 'Sunset', 'Mono'],
  backdrops: ['Studio', 'Factory', 'Night', 'Grid', 'Black'],
  arenas: ['Ring'],
  takeFinder: true,
};

export function SplitworksModule() {
  const A = SPLIT.accent;
  const platforms = [
    { name: 'Instagram', views: '55.3M', pct: 100, median: '22.669', color: '#e1306c' },
    { name: 'TikTok', views: '24.3M', pct: 44, median: '443,5', color: '#25f4ee' },
    { name: 'Facebook', views: '7.4M', pct: 13.4, median: '107k (elle)', color: '#1877f2' },
    { name: 'YouTube Shorts', views: '3.9M', pct: 7.1, median: '1.357', color: '#ff0000' },
  ];
  return (
    <div>
      <Hero
        kicker="03 · Splitworks · 1 Ball vs a Machine · splitworks.app"
        title="90,9M izlenmenin arkasındaki makineler"
        sub="8 klasik makineden birini seç; topları, yerçekimini ve hızı ayarla. Ezilen her top ikiye bölünür, halka dayanamayıp hedefin birkaç top gerisinde patlar. Otomatik Take Bulucu ile 6 viral kriteri geçen seed’i tek tıkla bul."
        accent={A}
        stats={[
          ['90,9M', 'Toplam İzlenme'],
          ['%77,5', 'Sona Kadar İzleme'],
          ['29.618', 'Takipçi'],
          ['168', 'Analiz Edilen Video'],
        ]}
      />
      <CrusherStudio brand={SPLIT} />

      <H2>Kitteki 8 sanayi makinesi</H2>
      <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
        {SPLIT.machines.map((m, i) => (
          <div key={m} className="rounded-xl border border-white/[0.06] bg-white/[0.02] px-3.5 py-2.5">
            <div className="font-mono text-xs font-bold" style={{ color: A }}>
              0{i + 1} · {MACHINE_SPECS[m].code}
            </div>
            <div className="mt-0.5 text-sm font-bold text-zinc-100">{MACHINES[m]}</div>
            <div className="text-[11px] text-zinc-500">{MACHINE_SPECS[m].en} · {MACHINE_SPECS[m].tonnage}T</div>
          </div>
        ))}
      </div>

      <H2>01 · Kanıt — 5 platformda 90,9M izlenme dağılımı</H2>
      <div className="rounded-2xl border border-white/[0.06] bg-white/[0.02] p-4 space-y-3">
        {platforms.map((pl) => (
          <div key={pl.name} className="space-y-1">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-zinc-200">{pl.name}</span>
              <span className="font-mono text-zinc-400">
                <b className="text-white">{pl.views}</b> · medyan {pl.median}
              </span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-zinc-800">
              <div className="h-full rounded-full" style={{ width: `${pl.pct}%`, background: pl.color }} />
            </div>
          </div>
        ))}
      </div>

      <H2>02 · Saha Rehberinden 5 Altın Kural (52 Kural · 19 Bölüm)</H2>
      <div className="space-y-2">
        {[
          ['01', 'Bir formatı en iyi videosuna göre değil, tam bir haftalık medyan izlenmesine göre değerlendir.', 'Tek ölçüm · Sayılmış'],
          ['10', 'İlk karede içinde sayı geçen bir soru sor ve sayıyı cevabı “neredeyse!” olacak şekilde seç.', 'Sayılmış · Ölçülmüş'],
          ['16', 'Her sesin izleyicinin ekranda görebildiği bir nedeni olmalı. Aradaki boşlukları sessiz bırak.', 'Sayılmış · Tek ölçüm'],
          ['29', 'Daha sık paylaşmak hit şansını artırır ama kötü videoyu iyi yapmaz. Hızı kaliteli üretim kapasitene göre belirle.', 'Sayılmış'],
          ['33', 'İlk ay platform geliri bekleme. Takipçi ve abone sayısını takip et; ödeme programları bunu ölçer.', 'Ölçülmüş · Kural kitabı'],
        ].map(([no, rule, grade]) => (
          <div key={no} className="flex flex-col gap-1 rounded-xl border border-white/[0.06] bg-white/[0.02] px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex gap-3 text-sm text-zinc-200">
              <span className="font-mono font-black" style={{ color: A }}>
                K{no}
              </span>
              <span>{rule}</span>
            </div>
            <span className="shrink-0 rounded-md bg-white/5 px-2 py-0.5 font-mono text-[10px] text-zinc-400">
              {grade}
            </span>
          </div>
        ))}
      </div>

      <H2>Otomatik “Take Bulucu”nun 6 Kontrolü</H2>
      <Grid
        accent={A}
        items={[
          ['1 · Hızlı ilk darbe', 'İlk ezilme 0.15 – 1.5 saniye arasında gerçekleşir, izleyici ilk saniyede kancalanır.'],
          ['2 · 5. saniyede çoğalma', '5. saniyede ekranda en az 4 top olur, ritim kopmaz.'],
          ['3 · Uzun sessizlik yok', 'İki ezilme arasındaki boşluk 3 saniyeyi geçmez.'],
          ['4 · Şanslı top kaçışı', 'İlk 8 saniyede en az bir top kapanan boşluktan kıl payı sıyrılır.'],
          ['5 · İdeal süre', 'Halka yaklaşık 14 – 36 saniye arasında ağzına kadar dolup patlar.'],
          ['6 · “Az kaldı” finali', 'Final top sayısı başlıktaki hedefin 15 – 90 top gerisinde kalır (yorum tetikleyici!).'],
        ]}
      />
    </div>
  );
}

// ---------------- 4. BimBall Studio ----------------
const BIM: Brand = {
  key: 'bimball',
  accent: '#38bdf8',
  machines: ['hook', 'gear', 'takeover', 'swing', 'press', 'jaw', 'revolver', 'scissors', 'quad', 'twin'],
  defaults: {
    machine: 'hook',
    backdrop: 'Night',
    ramStyle: 'Neon',
    ramColor: '#38bdf8',
    ballStyle: 'Glossy',
    palette: 'Rainbow',
    effect: 'Sparks',
    sound: 'Marimba',
    title: '{target} topa ulaşır mı?',
    watermark: 'BimBall Studio',
  },
  ballStyles: ['Glossy', 'Flat', 'Emoji', 'Face', 'Neon', 'Glass'],
  seedTools: true,
};

export function BimBallModule() {
  const A = BIM.accent;
  return (
    <div>
      <Hero
        kicker="04 · BimBall Studio · bimball.com"
        title="Dakikalar içinde trend videolar üret"
        sub="Bir top makinesi seç; oynarken renkleri, sesleri ve başlığı canlı değiştir, 1080×1920 60fps sesli video indir. Vinç Kancası (Hook Crush), Sallanan Çekiç (9M+ izlenme) ve Renk Savaşı (Color Takeover) dahil 10 makine."
        accent={A}
        stats={[
          ['10', 'Makine'],
          ['9M+', 'Tek Video İzlenme'],
          ['1.000+', 'İndirilen Video'],
          ['∞', 'Benzersiz Koşu'],
        ]}
      />
      <CrusherStudio brand={BIM} />

      <H2>Trend bir videonun tüm araçları</H2>
      <Grid
        accent={A}
        items={[
          ['Her koşu benzersiz', 'Her yeniden başlatmada yeni seed üretilir. Beğendiğin koşuyu kilitle (🔒) ya da Zar At ile sürpriz makine + stil kombinasyonu yakala.'],
          ['Canlı ayarlar', 'Hız, yerçekimi, sekme, renk ve efekt sürgülerini hareket ettirdiğin anda makine anında tepki verir.'],
          ['Renk Savaşı (Color Takeover)', 'İki renkli pres yarışır: bir presin ezdiği her top o presin renginde doğar. Hangi renk halkayı ele geçirecek?'],
          ['Video içinde gerçek ses', 'Patlama, ezilme, marimba notaları, hidrolik tıslama ve dev final patlaması doğrudan videoya kaydedilir.'],
          ['Temalar ve emoji toplar', 'Parlak, düz mat, yüzlü, neon, cam ve emoji top stilleri + 19 arena şekli.'],
          ['Başlık ve canlı sayaç', '“1.500 topa ulaşır mı?” kancası, canlı sayaç ve hakimiyet çubuğu izleyiciyi sona kadar tutar.'],
        ]}
      />

      <H2>Sıkça Sorulan Sorular</H2>
      <div className="space-y-2">
        <Faq
          q="Aynı koşuyu birebir nasıl tekrar oynatırım?"
          a="Sahnenin üstünde görünen Seed numarasının yanındaki Kilitle butonuna tıkla. Yeniden başlattığında toplar birebir aynı yolu izler. İstediğin bir seed numarasını elle de yazabilirsin."
        />
        <Faq
          q="Color Takeover (Renk Savaşı) modunu nasıl açarım?"
          a="Sağ panelde Makine sekmesinden “Renk Savaşı (VS)” seçeneğine tıkla. Görünüm sekmesinden iki takımın renklerini özelleştirebilirsin."
        />
        <Faq
          q="Video kaydı nasıl çalışır?"
          a="“1080p Video Kaydet” butonuna bas: simülasyon baştan başlar, 1080×1920 çözünürlükte sesli olarak kaydedilir ve platform patladığında dosya otomatik iner."
        />
      </div>
    </div>
  );
}
