@php
    $globalSettings = \App\Support\SubscriptionConfig::globalSettings();
    $brand = $globalSettings['platform_name'];
    $cur = config('subscription.currency');
    $sym = $cur === 'NGN' ? '₦' : ($cur . ' ');
    $plans = \App\Http\Controllers\Api\SubscriptionController::plans();
    $trial = \App\Support\SubscriptionConfig::trialDays();
    $url = rtrim(config('app.url'), '/');
    $title = "$brand – Hospital Management Software for Eye, ENT & Dental Clinics";
    $desc = "Cloud HMS for eye, ENT, dental, cardiology and physiotherapy clinics: patient records, lab, radiology, pharmacy, billing and queues. $trial-day free trial, then pay monthly, quarterly, 6-monthly or yearly by bank transfer.";
    $faq = [
        ['Is there a free trial?', "Yes. Every clinic gets a $trial-day free trial with full access to every module. No card is required."],
        ['How do I pay for a subscription?', 'Choose 1, 3, 6 or 12 months and pay by bank transfer. Submit the transfer details in the app and access is extended as soon as the payment is confirmed.'],
        ['Is my clinic data separate from other clinics?', 'Yes. Each clinic is an isolated workspace; staff only ever see their own clinic\'s patients, visits, lab results and invoices.'],
        ['Which specialties are supported?', 'Eye, ENT, dental, cardiology, psychiatry, physiotherapy and radiotherapy clinics, plus laboratory, radiology and pharmacy departments.'],
        ['Does it work on phones and tablets?', 'Yes. The interface is fully responsive and works in any modern browser.'],
        ['What happens if my subscription expires?', 'Your data is kept safe. You can still sign in to renew, and full access returns once payment is confirmed.'],
    ];
    $ld = [
        '@context' => 'https://schema.org',
        '@graph' => [
            ['@type' => 'Organization', '@id' => "$url/#org", 'name' => $brand, 'url' => $url],
            ['@type' => 'WebSite', '@id' => "$url/#website", 'url' => $url, 'name' => $brand, 'publisher' => ['@id' => "$url/#org"]],
            [
                '@type' => 'SoftwareApplication', 'name' => $brand, 'applicationCategory' => 'HealthApplication',
                'operatingSystem' => 'Web', 'url' => $url, 'description' => $desc,
                'offers' => array_map(fn ($p) => [
                    '@type' => 'Offer', 'name' => $p['label'] . ' subscription', 'price' => (string) $p['price'],
                    'priceCurrency' => $cur, 'availability' => 'https://schema.org/InStock', 'url' => "$url/#pricing",
                ], $plans),
            ],
            [
                '@type' => 'FAQPage',
                'mainEntity' => array_map(fn ($f) => ['@type' => 'Question', 'name' => $f[0], 'acceptedAnswer' => ['@type' => 'Answer', 'text' => $f[1]]], $faq),
            ],
        ],
    ];
    $features = [
        ['bi-eye', 'Eye, ENT & Dental', 'Structured exam records for every specialty clinic, linked to the patient chart.'],
        ['bi-flask', 'Laboratory & Radiology', 'Order tests, record results and notify the doctor automatically.'],
        ['bi-capsule', 'Pharmacy & Stock', 'Prescriptions, dispensing and low-stock alerts in one place.'],
        ['bi-receipt', 'Billing & Reports', 'Invoices, payments and revenue reports per department.'],
        ['bi-list-ol', 'Queues & Appointments', 'Keep waiting rooms moving with department queues and scheduling.'],
        ['bi-shield-check', 'Private by design', 'Every clinic is a separate, isolated workspace with role-based access.'],
    ];
@endphp
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>{{ $title }}</title>
    <meta name="description" content="{{ $desc }}">
    <link rel="canonical" href="{{ $url }}/">
    <meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1">
    <meta name="theme-color" content="#2563eb">
    <meta property="og:type" content="website">
    <meta property="og:site_name" content="{{ $brand }}">
    <meta property="og:title" content="{{ $title }}">
    <meta property="og:description" content="{{ $desc }}">
    <meta property="og:url" content="{{ $url }}/">
    <meta name="twitter:card" content="summary_large_image">
    <meta name="twitter:title" content="{{ $title }}">
    <meta name="twitter:description" content="{{ $desc }}">
    <link rel="icon" href="/favicon.ico">
    <script type="application/ld+json">{!! json_encode($ld, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE) !!}</script>
    <style>
        :root{--b:#2563eb;--d:#0f172a;--m:#475569;--bg:#f8fafc}
        *{box-sizing:border-box}html,body{overflow-x:hidden;max-width:100%}
        body{margin:0;font:16px/1.6 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color:var(--d);background:#fff}
        a{color:var(--b)}img,svg{max-width:100%}
        .wrap{max-width:1120px;margin:0 auto;padding:0 20px}
        header.nav{position:sticky;top:0;background:#fffffff2;backdrop-filter:blur(6px);border-bottom:1px solid #e2e8f0;z-index:20}
        header.nav .wrap{display:flex;align-items:center;justify-content:space-between;min-height:64px;gap:12px}
        .logo{font-weight:800;font-size:1.15rem;color:var(--d);text-decoration:none;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:58vw}
        nav.desktop-nav{display:flex;align-items:center;gap:16px}
        nav.desktop-nav a.l{color:var(--m);text-decoration:none;font-weight:500}
        nav.desktop-nav a.l:hover{color:var(--d)}
        .menu-btn{display:none;background:#fff;border:1px solid #cbd5e1;border-radius:8px;padding:8px 11px;font-size:1.15rem;line-height:1;color:var(--d);cursor:pointer;min-height:40px;min-width:40px}
        .mobile-drawer{display:none;border-top:1px solid #e2e8f0;background:#fff;padding:12px 20px 18px}
        .mobile-drawer.open{display:flex;flex-direction:column;gap:10px}
        .mobile-drawer a{text-decoration:none;font-weight:600;color:var(--d);padding:8px 4px;border-bottom:1px solid #f1f5f9}
        .mobile-drawer a:last-child{border-bottom:0;text-align:center}
        .btn{display:inline-block;padding:.7rem 1.2rem;border-radius:.6rem;font-weight:600;text-decoration:none;border:2px solid var(--b);color:var(--b);text-align:center}
        .btn.p{background:var(--b);color:#fff}
        .hero{background:linear-gradient(180deg,#eff6ff,#fff);padding:72px 0 56px;text-align:center}
        h1{font-size:clamp(1.8rem,5vw,3.2rem);line-height:1.15;margin:0 0 16px}
        .hero p{max-width:680px;margin:0 auto 28px;color:var(--m);font-size:clamp(1rem,2.4vw,1.15rem)}
        .cta{display:flex;gap:12px;justify-content:center;flex-wrap:wrap}
        section{padding:64px 0}section.alt{background:var(--bg)}
        h2{font-size:clamp(1.45rem,3.5vw,2.1rem);margin:0 0 8px;text-align:center}
        .sub{text-align:center;color:var(--m);margin:0 auto 36px;max-width:640px}
        .grid{display:grid;gap:20px;grid-template-columns:repeat(auto-fit,minmax(min(240px,100%),1fr))}
        .card{background:#fff;border:1px solid #e2e8f0;border-radius:14px;padding:22px;display:flex;flex-direction:column}
        .card h3{margin:.2rem 0 .4rem;font-size:1.1rem}.card p{margin:0;color:var(--m)}
        .price{font-size:clamp(1.6rem,4vw,2rem);font-weight:800;margin:.4rem 0;word-break:break-word}.pm{color:var(--m);font-size:.9rem}
        .card.best{border:2px solid var(--b);position:relative}
        .tag{position:absolute;top:-12px;right:16px;background:var(--b);color:#fff;font-size:.75rem;padding:2px 10px;border-radius:99px;font-weight:700}
        .ok{color:#16a34a;font-weight:600;font-size:.9rem}
        details{background:#fff;border:1px solid #e2e8f0;border-radius:12px;padding:14px 18px;margin-bottom:10px}
        summary{cursor:pointer;font-weight:600}details p{color:var(--m);margin:.6rem 0 0}
        footer{padding:32px 0;border-top:1px solid #e2e8f0;color:var(--m);font-size:.9rem;text-align:center}
        .ico{font-size:1.6rem}
        @media(max-width:768px){
            nav.desktop-nav a.l{display:none}
            .menu-btn{display:inline-flex;align-items:center;justify-content:center}
            .hero{padding:48px 0 40px}
            section{padding:44px 0}
        }
        @media(max-width:480px){
            .wrap{padding:0 16px}
            nav.desktop-nav .btn{padding:.45rem .75rem;font-size:.85rem}
            .cta .btn{width:100%}
        }
    </style>
</head>
<body>
<header class="nav">
    <div class="wrap">
        <a class="logo" href="{{ url('/') }}">🏥 {{ $brand }}</a>
        <nav class="desktop-nav" aria-label="Primary">
            <a class="l" href="#features">Features</a>
            <a class="l" href="#pricing">Pricing</a>
            <a class="l" href="#faq">FAQ</a>
            <a class="l" href="{{ url('/login') }}">Sign in</a>
            <a class="btn p" href="{{ url('/register') }}">Start free trial</a>
            <button type="button" class="menu-btn" id="mobileMenuBtn" aria-label="Toggle menu" aria-expanded="false" aria-controls="mobileDrawer">☰</button>
        </nav>
    </div>
    <div class="mobile-drawer" id="mobileDrawer" aria-label="Mobile navigation">
        <a href="#features">Features</a>
        <a href="#pricing">Pricing</a>
        <a href="#faq">FAQ</a>
        <a href="{{ url('/login') }}">Sign in</a>
        <a class="btn p" href="{{ url('/register') }}">Start free trial</a>
    </div>
</header>

<main>
    <div class="hero">
        <div class="wrap">
            <h1>Hospital management software built for eye, ENT &amp; dental clinics</h1>
            <p>Run patient records, specialty exams, lab, radiology, pharmacy, queues and billing from one secure cloud workspace. Start with a {{ $trial }}-day free trial.</p>
            <div class="cta">
                <a class="btn p" href="{{ url('/register') }}">Start your free trial</a>
                <a class="btn" href="#pricing">See pricing</a>
            </div>
        </div>
    </div>

    <section id="features">
        <div class="wrap">
            <h2>Everything your clinic needs</h2>
            <p class="sub">One system for the front desk, doctors, lab, pharmacy and finance teams.</p>
            <div class="grid">
                @foreach ($features as $f)
                    <article class="card">
                        <div class="ico" aria-hidden="true">{{ ['bi-eye'=>'👁️','bi-flask'=>'🧪','bi-capsule'=>'💊','bi-receipt'=>'🧾','bi-list-ol'=>'📋','bi-shield-check'=>'🔒'][$f[0]] }}</div>
                        <h3>{{ $f[1] }}</h3>
                        <p>{{ $f[2] }}</p>
                    </article>
                @endforeach
            </div>
        </div>
    </section>

    <section id="pricing" class="alt">
        <div class="wrap">
            <h2>Simple subscription pricing</h2>
            <p class="sub">Every plan includes all modules and unlimited support. Pick the billing period that suits you and pay by bank transfer.</p>
            <div class="grid">
                @foreach ($plans as $p)
                    <article class="card {{ $p['key'] === 'annual' ? 'best' : '' }}">
                        @if ($p['key'] === 'annual')<span class="tag">Best value</span>@endif
                        <h3>{{ $p['label'] }}</h3>
                        <div class="price">{{ $sym }}{{ number_format($p['price']) }}</div>
                        <div class="pm">{{ $sym }}{{ number_format($p['per_month']) }} per month</div>
                        @if ($p['savings'] > 0)<div class="ok">Save {{ $sym }}{{ number_format($p['savings']) }}</div>@endif
                        <p style="margin-top:14px"><a class="btn {{ $p['key'] === 'annual' ? 'p' : '' }}" href="{{ url('/register') }}">Start {{ $trial }}-day trial</a></p>
                    </article>
                @endforeach
            </div>
        </div>
    </section>

    <section id="faq">
        <div class="wrap" style="max-width:760px">
            <h2>Frequently asked questions</h2>
            <p class="sub">Quick answers before you start.</p>
            @foreach ($faq as $f)
                <details><summary>{{ $f[0] }}</summary><p>{{ $f[1] }}</p></details>
            @endforeach
        </div>
    </section>
</main>

<footer>
    <div class="wrap">&copy; {{ date('Y') }} {{ $brand }} &middot; <a href="{{ url('/login') }}">Sign in</a> &middot; <a href="{{ url('/register') }}">Register your clinic</a></div>
</footer>
<script>
(function(){
  var btn=document.getElementById('mobileMenuBtn'),drawer=document.getElementById('mobileDrawer');
  if(!btn||!drawer)return;
  btn.addEventListener('click',function(){
    var open=drawer.classList.toggle('open');
    btn.setAttribute('aria-expanded',open?'true':'false');
    btn.textContent=open?'✕':'☰';
  });
  drawer.querySelectorAll('a').forEach(function(a){
    a.addEventListener('click',function(){
      drawer.classList.remove('open');
      btn.setAttribute('aria-expanded','false');
      btn.textContent='☰';
    });
  });
})();
</script>
</body>
</html>
