<?php
// Communes par wilaya (pages commande et produit)
require __DIR__ . '/lib.php';
header('Content-Type: application/javascript; charset=utf-8');
header('Cache-Control: no-cache');
try {
    $com = [];
    foreach (shipping_table() as $code => $w) if ($w['com']) $com[$code] = $w['com'];
    // Les listes réglées dans l'admin remplacent la liste officielle de la wilaya concernée (communes.js)
    echo 'window.BP_COM=Object.assign(window.BP_COM||{},' . json_encode((object)$com, JSON_UNESCAPED_UNICODE) . ');';
} catch (Throwable $e) {
    error_log('BP communes: ' . $e->getMessage());
    echo '/* communes indisponibles */';
}
