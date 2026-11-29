<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class SetInterfaceLocale
{
    public function handle(Request $request, Closure $next): Response
    {
        $locale = $request->cookie('crm_locale');

        if (! in_array($locale, ['ru', 'en'], true)) {
            return $next($request);
        }

        $previous = app()->getLocale();
        app()->setLocale($locale);

        try {
            return $next($request);
        } finally {
            app()->setLocale($previous);
        }
    }
}
