<?php

namespace App\Models;

use App\Models\Concerns\RevalidatesProductPage;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class ProductReview extends Model
{
    use HasFactory, RevalidatesProductPage;

    protected $fillable = [
        'product_id',
        'user_id',
        'review',
        'rating',
        'is_approved',
        'author_name',
    ];

    public function product()
    {
        return $this->belongsTo(Product::class);
    }

    public function user()
    {
        return $this->belongsTo(User::class);
    }
}
