<?php

namespace App\Models\Concerns;

use App\Models\Product;
use App\Services\FrontendRevalidator;

/**
 * Model yang datanya tampil di halaman produk (varian, terjemahan, ulasan, dst)
 * memicu revalidate halaman ISR produk induknya setiap disimpan atau dihapus.
 */
trait RevalidatesProductPage
{
    public static function bootRevalidatesProductPage(): void
    {
        $handler = function ($model) {
            $product = $model->productForRevalidation();
            if ($product instanceof Product) {
                FrontendRevalidator::product($product->slug);
            }
        };

        static::saved($handler);
        static::deleted($handler);
    }

    protected function productForRevalidation(): ?Product
    {
        return $this->product;
    }
}
