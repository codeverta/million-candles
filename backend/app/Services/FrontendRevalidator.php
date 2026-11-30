<?php

namespace App\Services;

use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Throwable;

/**
 * Memberi tahu Next.js (Vercel) agar membangun ulang halaman ISR produk.
 *
 * Slug dikumpulkan selama satu request lalu dikirim sekali setelah response
 * terkirim, jadi admin tidak menunggu dan satu simpan produk yang menyentuh
 * banyak model (varian, terjemahan, dokumen) hanya memicu satu panggilan.
 */
class FrontendRevalidator
{
    /** @var array<string, true> */
    protected static array $pendingSlugs = [];

    protected static bool $scheduled = false;

    public static function product(?string ...$slugs): void
    {
        foreach ($slugs as $slug) {
            if ($slug) {
                static::$pendingSlugs[$slug] = true;
            }
        }

        if (static::$scheduled || empty(static::$pendingSlugs)) {
            return;
        }

        static::$scheduled = true;
        dispatch(fn () => static::flush())->afterResponse();
    }

    public static function flush(): void
    {
        $slugs = array_keys(static::$pendingSlugs);
        static::$pendingSlugs = [];
        static::$scheduled = false;

        $url = config('services.frontend.url');
        $secret = config('services.frontend.revalidate_secret');

        if (empty($slugs) || ! $url || ! $secret) {
            return;
        }

        try {
            Http::withToken($secret)
                ->timeout(30)
                ->post(rtrim($url, '/') . '/api/revalidate', ['slugs' => $slugs])
                ->throw();
        } catch (Throwable $e) {
            // Jangan gagalkan aksi admin; revalidate harian di Next tetap jalan.
            Log::warning('Revalidate frontend gagal', [
                'slugs' => $slugs,
                'error' => $e->getMessage(),
            ]);
        }
    }
}
