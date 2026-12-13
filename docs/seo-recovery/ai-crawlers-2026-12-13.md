# Akses crawler AI ke souvenirlilin.id (13 Des 2026)

Diperiksa di produksi dengan `curl -A "<user-agent>"` terhadap beranda dan satu
artikel, setelah robots.txt fase 3 (#129) aktif. robots.txt tidak punya aturan
khusus crawler AI: semua user-agent mengikuti `User-agent: *` (boleh merayapi
artikel, produk, dan aset; dilarang `?search=`, `?category=`, `/_next/`, `/api/`).

Crawler pencarian (menentukan apakah situs bisa dikutip) dan crawler pelatihan
(menentukan apakah isi situs dipakai melatih model) dilaporkan terpisah. Satu
tidak mewakili yang lain.

## Crawler pencarian

| User-agent       | Fungsi                               | robots.txt | Respons |
| ---------------- | ------------------------------------ | ---------- | ------- |
| Googlebot        | Google Search, AI Overviews, AI Mode | boleh      | 200     |
| Bingbot          | Bing, Microsoft Copilot              | boleh      | 200     |
| OAI-SearchBot    | Kutipan di ChatGPT Search            | boleh      | 200     |
| Claude-SearchBot | Kutipan di fitur pencarian Claude    | boleh      | 200     |
| PerplexityBot    | Perplexity                           | boleh      | 200     |
| Applebot         | Siri, Spotlight, Safari              | boleh      | 200     |

Semua crawler pencarian bisa membaca situs. Tidak ada yang perlu diubah.

## Crawler pelatihan dan pengambilan atas permintaan pengguna

| User-agent      | Fungsi                                           | robots.txt | Respons |
| --------------- | ------------------------------------------------ | ---------- | ------- |
| GPTBot          | Pelatihan model OpenAI                           | boleh      | 200     |
| ClaudeBot       | Pelatihan model Anthropic                        | boleh      | **403** |
| Google-Extended | Pelatihan/grounding Gemini (bukan Google Search) | boleh      | 200     |
| CCBot           | Common Crawl                                     | boleh      | 200     |
| Bytespider      | ByteDance                                        | boleh      | 200     |
| Claude-User     | Claude membuka halaman atas permintaan pengguna  | boleh      | 200     |

**ClaudeBot diblokir di level Cloudflare (403), bukan oleh robots.txt.**
Kemungkinan dari pengaturan Cloudflare "AI Crawl Control" / "Block AI bots"
di zona souvenirlilin.id. Ini hanya memengaruhi pelatihan model Anthropic;
kutipan di Claude (Claude-SearchBot) tetap jalan. Keputusan membuka atau
tetap memblokir adalah soal lisensi konten, bukan visibilitas pencarian.
Kalau ingin konsisten, pilih salah satu: buka ClaudeBot seperti crawler
pelatihan lain, atau blokir semua crawler pelatihan (GPTBot, ClaudeBot,
Google-Extended, CCBot, Bytespider) di robots.txt.

## llms.txt

`/llms.txt` dibuat dari data produk dan artikel (src/pages/llms.txt.ts).
Isinya: deskripsi pabrik stearin dengan fakta yang sudah dikonfirmasi, katalog
per segmen, produk per segmen, produk pendukung (sumbu), 22 artikel kota, 20
artikel terbaru, dan tautan situs ekspor indonesiacandle.com.

Google menyatakan llms.txt tidak dipakai Google Search dan tidak memengaruhi
peringkat. File ini disediakan untuk sistem AI lain yang membacanya, bukan
sebagai faktor SEO.
