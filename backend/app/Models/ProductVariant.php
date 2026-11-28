<?php

namespace App\Models;

use App\Models\Concerns\RevalidatesProductPage;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class ProductVariant extends Model
{
    use HasFactory, RevalidatesProductPage;

    public $timestamps = false;
    protected $fillable = [
        'name',
        'product_id',
    ];

    /**
     * Get the product that owns the variant.
     */
    public function product()
    {
        return $this->belongsTo(Product::class);
    }

    /**
     * Get all the options for this variant.
     */
    public function productVariantOption()
    {
        return $this->hasMany(ProductVariantOption::class);
    }
}