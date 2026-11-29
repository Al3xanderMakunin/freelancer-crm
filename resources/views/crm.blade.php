<!DOCTYPE html>
<html lang="{{ app()->getLocale() === 'en' ? 'en' : 'ru' }}">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="csrf-token" content="{{ csrf_token() }}">
    <title>Freelancer CRM</title>
    <link rel="icon" href="{{ asset('favicon.svg') }}">
    @viteReactRefresh
    @vite('resources/js/crm/main.tsx')
</head>
<body>
    <div id="crm" data-timezone="{{ config('app.timezone') }}" data-user="{{ auth()->user()->name }}"
        data-logout="{{ route('filament.admin.auth.logout', absolute: false) }}"
        data-settings="{{ \App\Filament\Pages\Settings::getUrl() }}"
        data-tokens="{{ \App\Filament\Pages\ApiTokens::getUrl() }}"></div>
    <noscript>{{ app()->getLocale() === 'en' ? 'Enable JavaScript to use Freelancer CRM.' : 'Включите JavaScript, чтобы пользоваться Freelancer CRM.' }}</noscript>
</body>
</html>
