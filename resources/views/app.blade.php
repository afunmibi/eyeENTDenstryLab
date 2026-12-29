<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>{{ config('subscription.brand') }}</title>
    <meta name="robots" content="noindex, nofollow">
    <meta name="csrf-token" content="{{ csrf_token() }}">
    <script>window.__APP_BASE__ = @json(rtrim((string) parse_url(config('app.url'), PHP_URL_PATH), '/'));</script>
    @viteReactRefresh
    @vite(['resources/css/app.css', 'resources/js/app.jsx'])
</head>
<body>
    <noscript>This application requires JavaScript.</noscript>
    <div id="root"></div>
</body>
</html>
