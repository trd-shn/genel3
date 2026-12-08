# Fizik Simülasyon Merkezi

Farklı yapay zekalara yaptırılan 15 fizik / ezme makinesi simülasyonu, **görünüşlerine göre 6 gruba** ayrıldı ve
hepsi **tek bir kontrol panelinden** yönetilecek şekilde tek sitede toplandı.

**Canlı site (GitHub Pages):** https://trd-shn.github.io/genel3/

## Gruplar

| # | Grup | Varyantlar (orijinal zip) |
|---|------|---------------------------|
| 1 | Dairesel Arena · Basınç Göstergeli | `v1-nexusboxlab` (ok.zip), `v2-physics-lab-suite` (ok (1).zip), `v3-nexusboxlab-klasik` (ok2.zip) |
| 2 | NX Stüdyo · Alt Makine Şeridi | `v1-nexusboxlab` (ok (8).zip), `v2-fiziklab-5-modul` (ok (9).zip), `v3-fizik-studyosu-5x` (ok (10).zip) |
| 3 | Endüstriyel Suite · 3 Sütun | `v1-nexus-industrial` (ok (4).zip), `v2-nexus-industrial-b` (ok (6).zip), `v3-triple-physics-lab` (ok3 (1).zip) |
| 4 | Forge · Meydan Okuma | `v1-simforge-5lab` (develop-physics-simulation-platform.zip), `v2-forge-lab-3in1` (ok (2).zip), `v3-forge-lab-3modul` (ok3.zip) |
| 5 | Fizik Makine Lab · Büyük Başlık | `v1-physics-machine-lab-en` (ok (3).zip), `v2-fizik-makine-lab-tr` (ok (5).zip) |
| 6 | Crush Lab · Dikey Video | `v1-crush-lab-dikey` (ok (7).zip) |

## Kullanım (mobil öncelikli)

Ekranda sadece sahne var; uygulamaların kendi panelleri gizli. Ekranda görünen = kaydedilen video.

Alt menü: **Liste** · **Yeniden** · **Oynat/Duraklat** · **Kayıt** · **Ayarlar** (hız, oran 9:16/1:1/4:5/16:9, kalite 720p/1080p/1440p, ses, patlat).
Sahnede sağa/sola kaydırınca sonraki/önceki simülasyon açılır.

Kayıt: tarayıcı destekliyorsa H.264 `.mp4` (telefon galerisi ve sosyal medya doğrudan açar), yoksa `.webm`. Telefonda paylaş menüsü açılır.

Masaüstü kısayolları: `Boşluk` duraklat · `R` yeniden · `B` patlat · `K` kayıt · `M` ses · `←` `→` önceki/sonraki.

## Klasör yapısı

```
apps/
  catalog.json                  # grup ve varyant listesi (başlık/açıklama burada)
  <grup>/<varyant>/             # her simülasyonun kaynak kodu (React + Vite)
hub/                            # ana sayfa, kontrol paneli, köprü, küçük resimler
scripts/build.mjs               # hepsini derler -> site/
.github/workflows/pages.yml     # push'ta derleyip GitHub Actions ile Pages'e yayınlar
```

## Yerelde çalıştırma

```bash
npm ci
npm run build      # site/ klasörünü üretir
npm run preview    # http://localhost:8080
```

Yeni simülasyon eklemek: kaynağı `apps/<grup>/<yeni-varyant>/` altına koy, `apps/catalog.json` içine ekle, push et.
