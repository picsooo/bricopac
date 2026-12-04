<?php
// Données du site (chargées par toutes les pages avant app.js)
require __DIR__ . '/lib.php';
header('Content-Type: application/javascript; charset=utf-8');
header('Cache-Control: no-store');
try {
    $s = settings();
    $c = catalog();
    $ship = shipping_table();
    $com = [];
    foreach ($ship as $code => $w) { if ($w['com']) $com[$code] = $w['com']; unset($ship[$code]['com']); }
    $txt = [
        'phone' => [$s['tel'], $s['tel']],
        'addrTxt' => [$s['address_fr'], $s['address_ar']],
        'hours' => [$s['hours_fr'], $s['hours_ar']],
        'footAbout' => [$s['about_fr'], $s['about_ar']],
        'heroT' => [$s['hero_t_fr'], $s['hero_t_ar']],
        'heroP' => [$s['hero_p_fr'], $s['hero_p_ar']],
        'rip' => [$s['rip_fr'], $s['rip_ar']],
        'demoHint' => ['', ''],
    ];
    $data = $c + [
        'api' => 'bp-api/',
        'ship' => $ship,
        'com' => (object)$com,
        'pay' => array_values($s['pay_methods'] ?? ['cod']),
        'shopOn' => !empty($s['shop_pickup']),
        'txt' => $txt,
        'set' => ['tel' => $s['tel'], 'email' => $s['email'], 'fb' => $s['facebook'], 'ig' => $s['instagram'], 'tt' => $s['tiktok'], 'maquette' => !empty($s['maquette'])],
    ];
    echo 'window.BP=' . json_encode($data, JSON_UNESCAPED_UNICODE) . ';';
} catch (Throwable $e) {
    error_log('BP catalog: ' . $e->getMessage());
    echo '/* catalogue indisponible */';
}
