<?php

test('the home page redirects to the CRM workspace', function () {
    $this->get('/')->assertRedirect(route('crm'));
});

test('the CRM workspace requires a signed in user', function () {
    $this->get(route('crm'))->assertRedirect(route('filament.admin.auth.login'));
});

test('the CRM uses Russian by default and accepts a saved English preference', function () {
    $this->withoutVite();
    $this->actingAs(\App\Models\User::factory()->create());

    $this->get(route('crm'))->assertOk()->assertSee('<html lang="ru">', false);

    $this->withUnencryptedCookie('crm_locale', 'en')
        ->get(route('crm'))->assertOk()->assertSee('<html lang="en">', false);

    $this->withUnencryptedCookie('crm_locale', 'de')
        ->get(route('crm'))->assertOk()->assertSee('<html lang="ru">', false);
});
