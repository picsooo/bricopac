<?php
// Webminds Admin — noyau (base de données, schéma, données de départ, outils)
declare(strict_types=1);
error_reporting(E_ALL);
ini_set('display_errors', '0');

const BP_STATUSES = ['new', 'confirmed', 'preparing', 'shipped', 'delivered', 'cancelled'];

function bp_cfg(): array {
    static $c = null;
    if ($c === null) $c = require __DIR__ . '/config.php';
    return $c;
}

function db(): PDO {
    static $pdo = null;
    if ($pdo) return $pdo;
    $c = bp_cfg();
    if ($c['driver'] === 'mysql') {
        $pdo = new PDO("mysql:host={$c['mysql_host']};dbname={$c['mysql_db']};charset=utf8mb4", $c['mysql_user'], $c['mysql_pass']);
    } else {
        $dir = dirname($c['sqlite_file']);
        if (!is_dir($dir)) mkdir($dir, 0755, true);
        $pdo = new PDO('sqlite:' . $c['sqlite_file']);
        $pdo->exec('PRAGMA foreign_keys = ON');
        $pdo->exec('PRAGMA journal_mode = WAL');
    }
    $pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
    $pdo->setAttribute(PDO::ATTR_DEFAULT_FETCH_MODE, PDO::FETCH_ASSOC);
    bp_install($pdo);
    return $pdo;
}

function is_mysql(): bool { return bp_cfg()['driver'] === 'mysql'; }

function bp_install(PDO $pdo): void {
    $exists = false;
    try { $pdo->query('SELECT 1 FROM bp_settings LIMIT 1'); $exists = true; } catch (Throwable $e) {}
    if ($exists) return;
    $ai = is_mysql() ? 'INT AUTO_INCREMENT PRIMARY KEY' : 'INTEGER PRIMARY KEY AUTOINCREMENT';
    $txt = is_mysql() ? 'MEDIUMTEXT' : 'TEXT';
    $eng = is_mysql() ? ' ENGINE=InnoDB DEFAULT CHARSET=utf8mb4' : '';
    $sql = [
        "CREATE TABLE bp_settings (k VARCHAR(64) PRIMARY KEY, v $txt)$eng",
        "CREATE TABLE bp_admins (id $ai, username VARCHAR(64) UNIQUE, pass VARCHAR(255), created INT)$eng",
        "CREATE TABLE bp_categories (id VARCHAR(40) PRIMARY KEY, name_fr VARCHAR(190), name_ar VARCHAR(190), nav_fr VARCHAR(100), nav_ar VARCHAR(100), img VARCHAR(255), subs $txt, sort INT DEFAULT 0, active INT DEFAULT 1)$eng",
        "CREATE TABLE bp_brands (id $ai, name VARCHAR(100) UNIQUE, sort INT DEFAULT 0)$eng",
        "CREATE TABLE bp_products (id VARCHAR(40) PRIMARY KEY, cat VARCHAR(40), sub VARCHAR(40), brand VARCHAR(100), name_fr VARCHAR(255), name_ar VARCHAR(255), imgs $txt, unit VARCHAR(10), opts $txt, specs $txt, trades $txt, filters $txt, top INT DEFAULT 0, nw INT DEFAULT 0, deal $txt, active INT DEFAULT 1, sort INT DEFAULT 0, created INT)$eng",
        "CREATE TABLE bp_variants (id $ai, product_id VARCHAR(40), ref VARCHAR(60) UNIQUE, options $txt, price INT, stock INT, img VARCHAR(255), sort INT DEFAULT 0)$eng",
        "CREATE TABLE bp_wilayas (code INT PRIMARY KEY, name_fr VARCHAR(100), name_ar VARCHAR(100), active INT DEFAULT 1, home_price INT NULL, desk_price INT NULL, delay_fr VARCHAR(60), delay_ar VARCHAR(60), communes $txt)$eng",
        "CREATE TABLE bp_orders (id $ai, num VARCHAR(20) UNIQUE, created INT, updated INT, status VARCHAR(20), name VARCHAR(190), tel VARCHAR(30), email VARCHAR(190), wilaya INT, commune VARCHAR(100), addr VARCHAR(255), mode VARCHAR(10), pay VARCHAR(10), paid INT DEFAULT 0, note $txt, admin_note $txt, subtotal INT, shipping INT, total INT, history $txt)$eng",
        "CREATE TABLE bp_order_items (id $ai, order_id INT, product_id VARCHAR(40), ref VARCHAR(60), name VARCHAR(255), options VARCHAR(255), qty INT, price INT, total INT)$eng",
        "CREATE INDEX bp_oi_order ON bp_order_items(order_id)",
        "CREATE INDEX bp_var_prod ON bp_variants(product_id)",
        "CREATE INDEX bp_ord_created ON bp_orders(created)",
    ];
    foreach ($sql as $q) $pdo->exec($q);
    bp_seed($pdo);
}

function bp_seed(PDO $pdo): void {
    $S = json_decode(file_get_contents(__DIR__ . '/seed.json'), true);
    $pdo->beginTransaction();
    $ins = $pdo->prepare('INSERT INTO bp_categories (id,name_fr,name_ar,nav_fr,nav_ar,img,subs,sort,active) VALUES (?,?,?,?,?,?,?,?,1)');
    foreach ($S['cats'] as $i => $c) {
        $subs = array_map(fn($s) => ['id' => $s[0], 'fr' => $s[1], 'ar' => $s[2]], $c['subs']);
        $ins->execute([$c['id'], $c['fr'], $c['ar'], $c['nav']['fr'] ?? '', $c['nav']['ar'] ?? '', $c['img'], json_encode($subs, JSON_UNESCAPED_UNICODE), $i]);
    }
    $ins = $pdo->prepare('INSERT INTO bp_brands (name,sort) VALUES (?,?)');
    foreach ($S['brands'] as $i => $b) $ins->execute([$b, $i]);
    $insP = $pdo->prepare('INSERT INTO bp_products (id,cat,sub,brand,name_fr,name_ar,imgs,unit,opts,specs,trades,filters,top,nw,deal,active,sort,created) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,1,?,?)');
    $insV = $pdo->prepare('INSERT INTO bp_variants (product_id,ref,options,price,stock,img,sort) VALUES (?,?,?,?,?,?,?)');
    foreach ($S['products'] as $i => $p) {
        $deal = null;
        if (!empty($p['deal'])) {
            $deal = ['base' => $p['base'] ?? '', 'old' => $p['old'] ?? null, 'st' => $p['st'] ?? ['', ''], 'why' => $p['why'] ?? [], 'det' => $p['det'] ?? ['', ''], 'gar' => $p['gar'] ?? ['', '']];
        }
        $specs = array_map(fn($s) => ['lfr' => $s[0], 'lar' => $s[1], 'vfr' => $s[2], 'var' => $s[3]], $p['specs'] ?? []);
        $insP->execute([$p['id'], $p['cat'], $p['sub'] ?? '', $p['brand'], $p['fr'], $p['ar'], json_encode($p['imgs']), $p['unit'], json_encode($p['opts'] ?? []),
            json_encode($specs, JSON_UNESCAPED_UNICODE), json_encode($p['trade'] ?? []), json_encode($p['f'] ?? new stdClass()), empty($p['top']) ? 0 : 1, empty($p['nw']) ? 0 : 1,
            $deal ? json_encode($deal, JSON_UNESCAPED_UNICODE) : null, $i, time() - (count($S['products']) - $i) * 3600]);
        foreach ($p['skus'] as $j => $s) $insV->execute([$p['id'], $s['ref'], json_encode($s['o'] ?: new stdClass()), $s['p'], $s['s'], $s['img'] ?? null, $j]);
    }
    $ins = $pdo->prepare('INSERT INTO bp_wilayas (code,name_fr,name_ar,active,home_price,desk_price,delay_fr,delay_ar,communes) VALUES (?,?,?,1,?,?,?,?,?)');
    foreach ($S['wilayas'] as $w) {
        $com = array_map(fn($c) => ['fr' => $c[0], 'ar' => $c[1]], $w['communes']);
        $ins->execute([$w['code'], $w['fr'], $w['ar'], $w['home'], $w['desk'], $w['dfr'], $w['dar'], json_encode($com, JSON_UNESCAPED_UNICODE)]);
    }
    $settings = [
        'shop_name' => 'BRICOPAC',
        'tel' => '0770 26 38 35',
        'email' => 'contact@bricopac.com',
        'address_fr' => '34 rue Mohammed Hadj Ahmed, Hydra, Alger', 'address_ar' => '34 شارع محمد حاج أحمد، حيدرة، الجزائر',
        'hours_fr' => 'Sam – Jeu : 8 h 30 – 18 h', 'hours_ar' => 'السبت – الخميس: 8:30 – 18:00',
        'about_fr' => 'Votre magasin de quincaillerie, outillage, électricité et plomberie à Hydra, Alger. Pour les particuliers et les professionnels.',
        'about_ar' => 'متجركم للخردوات والأدوات والكهرباء والسباكة في حيدرة، الجزائر. للأفراد والمهنيين.',
        'hero_t_fr' => 'Équipez tous vos projets', 'hero_t_ar' => 'جهّز كل مشاريعك',
        'hero_p_fr' => 'Électricité, outillage, quincaillerie, plomberie et plus encore.', 'hero_p_ar' => 'كهرباء، أدوات، خردوات، سباكة والمزيد.',
        'rip_fr' => 'RIP BRICOPAC : communiqué après validation', 'rip_ar' => 'RIP بريكوباك: يرسل بعد التأكيد',
        'facebook' => 'https://www.facebook.com/Bricopac.dz/', 'instagram' => 'https://www.instagram.com/Bricopac.dz/', 'tiktok' => 'https://www.tiktok.com/@bricopac_dz',
        'pay_methods' => ['cod', 'bm'],
        'shop_pickup' => true,
        'low_stock' => 5,
        'maquette' => false,
        'order_prefix' => 'BP',
    ];
    $ins = $pdo->prepare('INSERT INTO bp_settings (k,v) VALUES (?,?)');
    foreach ($settings as $k => $v) $ins->execute([$k, json_encode($v, JSON_UNESCAPED_UNICODE)]);
    $c = bp_cfg();
    $pdo->prepare('INSERT INTO bp_admins (username,pass,created) VALUES (?,?,?)')->execute([$c['admin_user'], password_hash($c['admin_pass'], PASSWORD_DEFAULT), time()]);
    $pdo->commit();
}

function settings(): array {
    $out = [];
    foreach (db()->query('SELECT k,v FROM bp_settings') as $r) $out[$r['k']] = json_decode($r['v'], true);
    return $out;
}

function set_setting(string $k, $v): void {
    $pdo = db();
    $pdo->prepare('DELETE FROM bp_settings WHERE k=?')->execute([$k]);
    $pdo->prepare('INSERT INTO bp_settings (k,v) VALUES (?,?)')->execute([$k, json_encode($v, JSON_UNESCAPED_UNICODE)]);
}

function jd($s, $def = []) { if (!is_string($s) || $s === '') return $def; $d = json_decode($s, true); return $d ?? $def; }

function json_out($data, int $code = 200): void {
    http_response_code($code);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');
    header('X-Content-Type-Options: nosniff');
    echo json_encode($data, JSON_UNESCAPED_UNICODE);
    exit;
}

function fail(string $msg, int $code = 400): void { json_out(['ok' => false, 'error' => $msg], $code); }

function body(): array {
    $raw = file_get_contents('php://input');
    $d = json_decode($raw ?: '[]', true);
    return is_array($d) ? $d : [];
}

function norm_tel(string $t): string { return preg_replace('/\D+/', '', $t); }

/** Catalogue au format attendu par le site (app.js). */
function catalog(bool $withInactive = false): array {
    $pdo = db();
    $cats = [];
    foreach ($pdo->query('SELECT * FROM bp_categories ORDER BY sort, name_fr') as $c) {
        if (!$withInactive && !$c['active']) continue;
        $cat = ['id' => $c['id'], 'fr' => $c['name_fr'], 'ar' => $c['name_ar'], 'img' => $c['img'],
            'subs' => array_map(fn($s) => [$s['id'], $s['fr'], $s['ar']], jd($c['subs']))];
        if ($c['nav_fr'] !== '' && $c['nav_fr'] !== null) $cat['nav'] = ['fr' => $c['nav_fr'], 'ar' => $c['nav_ar'] ?: $c['nav_fr']];
        $cats[] = $cat;
    }
    $brands = array_column($pdo->query('SELECT name FROM bp_brands ORDER BY sort, name')->fetchAll(), 'name');
    $vars = [];
    foreach ($pdo->query('SELECT * FROM bp_variants ORDER BY sort, id') as $v) {
        $s = ['o' => (object)jd($v['options']), 'ref' => $v['ref'], 'p' => (int)$v['price'], 's' => max(0, (int)$v['stock'])];
        if ($v['img']) $s['img'] = $v['img'];
        $vars[$v['product_id']][] = $s;
    }
    $prods = [];
    foreach ($pdo->query('SELECT * FROM bp_products ORDER BY sort, created') as $p) {
        if (!$withInactive && !$p['active']) continue;
        if (empty($vars[$p['id']])) continue;
        $o = ['id' => $p['id'], 'cat' => $p['cat'], 'sub' => $p['sub'], 'brand' => $p['brand'], 'fr' => $p['name_fr'], 'ar' => $p['name_ar'],
            'imgs' => jd($p['imgs']) ?: ['elec'], 'unit' => $p['unit'], 'opts' => jd($p['opts']), 'skus' => $vars[$p['id']],
            'specs' => array_map(fn($s) => [$s['lfr'], $s['lar'], $s['vfr'], $s['var']], jd($p['specs'])), 'trade' => jd($p['trades'])];
        $f = jd($p['filters']);
        if ($f) $o['f'] = $f;
        if ($p['top']) $o['top'] = 1;
        if ($p['nw']) $o['nw'] = 1;
        $d = jd($p['deal'], null);
        if ($d) { $o['deal'] = 1; $o['base'] = $d['base'] ?? ''; if (!empty($d['old'])) $o['old'] = (int)$d['old']; $o['st'] = $d['st']; $o['why'] = $d['why']; $o['det'] = $d['det']; $o['gar'] = $d['gar']; }
        $prods[] = $o;
    }
    return ['cats' => $cats, 'brands' => $brands, 'products' => $prods];
}

/** Options des variantes (longueur, couleur…) : modifiables dans l'admin */
function opt_defs(): array {
    $s = settings();
    if (!empty($s['opt_defs']) && is_array($s['opt_defs'])) return $s['opt_defs'];
    $seed = json_decode((string)file_get_contents(__DIR__ . '/seed.json'), true);
    return $seed['opts'] ?? [];
}

/** Force les listes de valeurs en objets JSON (clés « 0 », « 1 »… comprises) */
function opt_defs_obj(array $d): array {
    foreach ($d as $k => $o) $d[$k]['v'] = (object)($o['v'] ?? []);
    return $d;
}

/** Options pour le site : complète les valeurs utilisées par les produits mais absentes de la liste */
function opt_defs_public(array $products): array {
    $d = opt_defs();
    foreach ($products as $p) {
        foreach ($p['opts'] as $k) {
            if (!isset($d[$k])) $d[$k] = ['fr' => $k, 'ar' => $k, 'v' => []];
            if (is_object($d[$k]['v'])) $d[$k]['v'] = (array)$d[$k]['v'];
            foreach ($p['skus'] as $sk) {
                $v = $sk['o']->$k ?? null;
                if ($v !== null && $v !== '' && !isset($d[$k]['v'][$v])) $d[$k]['v'][$v] = [(string)$v, (string)$v];
            }
        }
    }
    return opt_defs_obj($d);
}

/** Liste officielle des communes (58 wilayas) : [code => [[fr, ar], ...]] */
function default_communes(): array {
    static $c = null;
    if ($c === null) { $c = json_decode((string)@file_get_contents(__DIR__ . '/communes-dz.json'), true) ?: []; }
    return $c;
}

/** Une seule fois : remplit chaque wilaya avec toutes ses communes (si sa liste est plus courte). */
function bp_migrate_communes(): void {
    $s = settings();
    if (!empty($s['mig_communes_1'])) return;
    $all = default_communes(); if (!$all) return;
    $pdo = db();
    $up = $pdo->prepare('UPDATE bp_wilayas SET communes=? WHERE code=?');
    foreach ($pdo->query('SELECT code, communes FROM bp_wilayas')->fetchAll() as $w) {
        $list = $all[(string)$w['code']] ?? [];
        if (count(jd($w['communes'])) < count($list))
            $up->execute([json_encode(array_map(fn($c) => ['fr' => $c[0], 'ar' => $c[1]], $list), JSON_UNESCAPED_UNICODE), (int)$w['code']]);
    }
    set_setting('mig_communes_1', true);
}

/** Livraison : [code => ['on'=>bool,'home'=>int|null,'desk'=>int|null,'dfr','dar']] */
function shipping_table(): array {
    bp_migrate_communes();
    $t = [];
    foreach (db()->query('SELECT * FROM bp_wilayas ORDER BY code') as $w) {
        $t[(int)$w['code']] = ['on' => (bool)$w['active'], 'home' => $w['home_price'] === null ? null : (int)$w['home_price'],
            'desk' => $w['desk_price'] === null ? null : (int)$w['desk_price'], 'dfr' => $w['delay_fr'], 'dar' => $w['delay_ar'],
            'com' => array_map(fn($c) => [$c['fr'], $c['ar']], jd($w['communes']))];
    }
    return $t;
}

function ship_price(array $table, int $w, string $mode, bool $pickup): ?int {
    if (!isset($table[$w]) || !$table[$w]['on']) return null;
    if ($mode === 'shop') return $pickup ? 0 : null;
    if ($mode === 'desk') return $table[$w]['desk'];
    if ($mode === 'home') return $table[$w]['home'];
    return null;
}
