<?php

use Illuminate\Support\Facades\Route;

Route::get('/', function () {
    return view('landing');
});

Route::get('/sitemap.xml', function () {
    $url = rtrim(config('app.url'), '/');
    $pages = [['/', '1.0'], ['/register', '0.8'], ['/login', '0.4']];
    $xml = '<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">';
    foreach ($pages as [$path, $prio]) {
        $xml .= "<url><loc>{$url}{$path}</loc><lastmod>" . now()->toDateString() . "</lastmod><priority>{$prio}</priority></url>";
    }
    return response($xml . '</urlset>', 200, ['Content-Type' => 'application/xml']);
});

// Plain-text summary for AI assistants / answer engines (llmstxt.org convention)
Route::get('/llms.txt', function () {
    $brand = \App\Support\SubscriptionConfig::globalSettings()['platform_name'];
    $url = rtrim(config('app.url'), '/');
    $cur = config('subscription.currency');
    $lines = ["# {$brand}", '',
        "> Cloud hospital management software (HMS) for eye, ENT, dental, cardiology, psychiatry, physiotherapy and radiotherapy clinics, with laboratory, radiology, pharmacy, queue and billing modules.", '',
        '## Key facts',
        '- Multi-clinic SaaS: each clinic is an isolated workspace.',
        '- ' . \App\Support\SubscriptionConfig::trialDays() . '-day free trial with full access, no card required.',
        '- Subscription periods: 1, 3, 6 or 12 months, paid by bank transfer.',
    ];
    foreach (\App\Http\Controllers\Api\SubscriptionController::plans() as $p) {
        $lines[] = "- {$p['label']}: {$cur} " . number_format($p['price']);
    }
    $lines = array_merge($lines, ['', '## Pages', "- [Home & pricing]({$url}/)", "- [Register a clinic]({$url}/register)", "- [Sign in]({$url}/login)"]);
    return response(implode("\n", $lines) . "\n", 200, ['Content-Type' => 'text/plain; charset=utf-8']);
});

Route::get('/robots.txt', function () {
    $url = rtrim(config('app.url'), '/');
    $bots = ['GPTBot', 'OAI-SearchBot', 'ChatGPT-User', 'PerplexityBot', 'ClaudeBot', 'Google-Extended'];
    $out = "User-agent: *\nAllow: /\nDisallow: /api/\nDisallow: /dashboard\nDisallow: /super-admin\nDisallow: /subscription\n\n# AI search / answer-engine crawlers are welcome\n";
    foreach ($bots as $b) { $out .= "User-agent: {$b}\nAllow: /\n"; }
    $out .= "\nSitemap: {$url}/sitemap.xml\n";
    return response($out, 200, ['Content-Type' => 'text/plain']);
});
// Everything else is the authenticated React app (not indexable)
Route::get('/{any}', function () {
    return view('app');
})->where('any', '^(?!api).+$');

