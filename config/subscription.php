<?php

return [
    'brand' => env('BRAND_NAME', 'HMS'),
    'currency' => env('SUBSCRIPTION_CURRENCY', 'NGN'),
    'trial_days' => (int) env('SUBSCRIPTION_TRIAL_DAYS', 14),

    // Full access on every plan; only the billing period differs.
    'plans' => [
        'monthly'   => ['label' => '1 Month',   'months' => 1,  'price' => (float) env('PRICE_MONTHLY', 50000)],
        'quarterly' => ['label' => '3 Months',  'months' => 3,  'price' => (float) env('PRICE_QUARTERLY', 135000)],
        'biannual'  => ['label' => '6 Months',  'months' => 6,  'price' => (float) env('PRICE_BIANNUAL', 255000)],
        'annual'    => ['label' => '12 Months', 'months' => 12, 'price' => (float) env('PRICE_ANNUAL', 480000)],
    ],

    // Bank account customers pay into (set in .env)
    'bank' => [
        'bank_name' => env('BANK_NAME', 'Your Bank Name'),
        'account_name' => env('BANK_ACCOUNT_NAME', 'Your Account Name'),
        'account_number' => env('BANK_ACCOUNT_NUMBER', '0000000000'),
        'instructions' => env('BANK_INSTRUCTIONS', 'Use your payment reference as the transfer narration, then submit the payment details in the app.'),
    ],
];
