<?php
// API de l'espace d'administration (connexion obligatoire sauf login)
require __DIR__ . '/lib.php';

$secure = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') || (($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '') === 'https');
session_name('bpadm');
session_set_cookie_params(['lifetime' => 0, 'path' => '/', 'httponly' => true, 'samesite' => 'Strict', 'secure' => $secure]);
session_start();

// Protection CSRF : requêtes JSON avec en-tête personnalisé uniquement
if (($_SERVER['HTTP_X_BP'] ?? '') !== '1') fail('Requête refusée', 403);

$a = (string)($_GET['a'] ?? '');
$b = ($_SERVER['REQUEST_METHOD'] === 'POST' && empty($_FILES)) ? body() : [];

if ($a === 'login') {
    $_SESSION['fails'] = $_SESSION['fails'] ?? 0;
    if ($_SESSION['fails'] >= 5 && ($_SESSION['fail_t'] ?? 0) > time() - 300) fail('Trop de tentatives. Réessayez dans 5 minutes.', 429);
    rate_limit('adm', 15, 900); // 15 tentatives / 15 min par IP (en plus du compteur de session)
    $st = db()->prepare('SELECT * FROM bp_admins WHERE username=?');
    $st->execute([trim((string)($b['user'] ?? ''))]);
    $u = $st->fetch();
    if (!$u || !password_verify((string)($b['pass'] ?? ''), $u['pass'])) {
        $_SESSION['fails']++; $_SESSION['fail_t'] = time(); usleep(600000);
        fail('Identifiant ou mot de passe incorrect', 401);
    }
    session_regenerate_id(true);
    $_SESSION = ['uid' => (int)$u['id'], 'user' => $u['username']];
    json_out(['ok' => true, 'user' => $u['username']]);
}
if ($a === 'logout') { $_SESSION = []; session_destroy(); json_out(['ok' => true]); }
if (empty($_SESSION['uid'])) fail('Non connecté', 401);
if ($a === 'me') json_out(['ok' => true, 'user' => $_SESSION['user']]);

$pdo = db();
$J = fn($v) => json_encode($v, JSON_UNESCAPED_UNICODE);
$slug = function (string $s): string {
    $s = strtolower(trim(iconv('UTF-8', 'ASCII//TRANSLIT//IGNORE', $s) ?: $s));
    return trim(preg_replace('/[^a-z0-9]+/', '-', $s), '-');
};

switch ($a) {

// ---------------------------------------------------------------- Statistiques
case 'stats': {
    $now = time();
    $day0 = strtotime('today');
    $month0 = strtotime(date('Y-m-01'));
    $ok = "status<>'cancelled'";
    $one = fn($q, $p = []) => (function () use ($pdo, $q, $p) { $s = $pdo->prepare($q); $s->execute($p); return $s->fetch(); })();
    $today = $one("SELECT COUNT(*) n, COALESCE(SUM(total),0) ca FROM bp_orders WHERE $ok AND created>=?", [$day0]);
    $month = $one("SELECT COUNT(*) n, COALESCE(SUM(total),0) ca FROM bp_orders WHERE $ok AND created>=?", [$month0]);
    $all = $one("SELECT COUNT(*) n, COALESCE(SUM(total),0) ca FROM bp_orders WHERE $ok");
    $status = [];
    foreach ($pdo->query('SELECT status, COUNT(*) n FROM bp_orders GROUP BY status') as $r) $status[$r['status']] = (int)$r['n'];
    $days = [];
    $st = $pdo->prepare("SELECT created, total FROM bp_orders WHERE $ok AND created>=?");
    $st->execute([$day0 - 29 * 86400]);
    for ($i = 29; $i >= 0; $i--) $days[date('Y-m-d', $day0 - $i * 86400)] = ['n' => 0, 'ca' => 0];
    foreach ($st as $r) { $k = date('Y-m-d', (int)$r['created']); if (isset($days[$k])) { $days[$k]['n']++; $days[$k]['ca'] += (int)$r['total']; } }
    $top = $pdo->query("SELECT i.product_id, MAX(i.name) name, SUM(i.qty) q, SUM(i.total) ca FROM bp_order_items i JOIN bp_orders o ON o.id=i.order_id WHERE o.$ok GROUP BY i.product_id ORDER BY ca DESC LIMIT 6")->fetchAll();
    $wil = $pdo->query("SELECT o.wilaya, w.name_fr, COUNT(*) n, SUM(o.total) ca FROM bp_orders o LEFT JOIN bp_wilayas w ON w.code=o.wilaya WHERE o.$ok GROUP BY o.wilaya, w.name_fr ORDER BY n DESC LIMIT 8")->fetchAll();
    $low = (int)(settings()['low_stock'] ?? 5);
    $st = $pdo->prepare('SELECT v.ref, v.stock, v.options, p.name_fr, p.id pid FROM bp_variants v JOIN bp_products p ON p.id=v.product_id WHERE p.active=1 AND v.stock<=? ORDER BY v.stock, p.name_fr LIMIT 20');
    $st->execute([$low]);
    $pay = [];
    foreach ($pdo->query("SELECT pay, COUNT(*) n FROM bp_orders WHERE $ok GROUP BY pay") as $r) $pay[$r['pay']] = (int)$r['n'];
    json_out(['ok' => true, 'today' => $today, 'month' => $month, 'all' => $all, 'avg' => $all['n'] ? round($all['ca'] / $all['n']) : 0,
        'status' => $status, 'days' => $days, 'top' => $top, 'wilayas' => $wil, 'low' => $st->fetchAll(), 'lowLimit' => $low, 'pay' => $pay,
        'products' => (int)$pdo->query('SELECT COUNT(*) FROM bp_products')->fetchColumn()]);
}

// ---------------------------------------------------------------- Catalogue (lecture)
case 'catalog': {
    $prods = $pdo->query('SELECT * FROM bp_products ORDER BY sort, created DESC')->fetchAll();
    $vars = [];
    foreach ($pdo->query('SELECT * FROM bp_variants ORDER BY sort, id') as $v) { $v['options'] = jd($v['options']); $vars[$v['product_id']][] = $v; }
    foreach ($prods as &$p) {
        foreach (['imgs', 'opts', 'specs', 'trades', 'filters'] as $k) $p[$k] = jd($p[$k]);
        $p['deal'] = jd($p['deal'], null);
        $p['variants'] = $vars[$p['id']] ?? [];
    }
    unset($p);
    $cats = $pdo->query('SELECT * FROM bp_categories ORDER BY sort, name_fr')->fetchAll();
    foreach ($cats as &$c) $c['subs'] = jd($c['subs']);
    unset($c);
    $seed = json_decode(file_get_contents(__DIR__ . '/seed.json'), true);
    json_out(['ok' => true, 'products' => $prods, 'cats' => $cats, 'brands' => $pdo->query('SELECT * FROM bp_brands ORDER BY sort, name')->fetchAll(),
        'opts' => opt_defs_obj(opt_defs()), 'units' => $seed['units'], 'trades' => $seed['trades']]);
}

// ---------------------------------------------------------------- Produits
case 'product_save': {
    $p = $b;
    $id = $slug((string)($p['id'] ?? '')) ?: $slug((string)($p['name_fr'] ?? ''));
    if ($id === '' || trim((string)($p['name_fr'] ?? '')) === '') fail('Le nom du produit est obligatoire');
    $isNew = !empty($p['_new']);
    if ($isNew) {
        $base = $id; $i = 2;
        $chk = $pdo->prepare('SELECT 1 FROM bp_products WHERE id=?');
        while (true) { $chk->execute([$id]); if (!$chk->fetch()) break; $id = $base . '-' . $i++; }
    }
    $ck = $pdo->prepare('SELECT 1 FROM bp_categories WHERE id=?'); $ck->execute([(string)($p['cat'] ?? '')]);
    if (!$ck->fetch()) fail('Choisissez une catégorie existante');
    $vars = $p['variants'] ?? [];
    if (!$vars) fail('Ajoutez au moins une variante (référence, prix, stock)');
    $refs = [];
    foreach ($vars as $v) {
        $r = trim((string)($v['ref'] ?? ''));
        if ($r === '') fail('Chaque variante doit avoir une référence');
        if (isset($refs[$r])) fail("Référence en double : $r");
        $refs[$r] = 1;
        $chk = $pdo->prepare('SELECT product_id FROM bp_variants WHERE ref=? AND product_id<>?');
        $chk->execute([$r, $id]);
        if ($chk->fetch()) fail("La référence $r est déjà utilisée par un autre produit");
    }
    $opts = array_values(array_filter((array)($p['opts'] ?? []), 'is_string'));
    $deal = !empty($p['deal']) ? $p['deal'] : null;
    $vals = [(string)$p['cat'], (string)($p['sub'] ?? ''), (string)($p['brand'] ?? ''), trim((string)$p['name_fr']), trim((string)($p['name_ar'] ?? '')),
        $J(array_values((array)($p['imgs'] ?? []))), in_array($p['unit'] ?? 'pc', ['pc', 'm', 'box', 'kit', 'lot'], true) ? $p['unit'] : 'pc', $J($opts),
        $J(array_values((array)($p['specs'] ?? []))), $J(array_values((array)($p['trades'] ?? []))), $J((object)($p['filters'] ?? [])),
        empty($p['top']) ? 0 : 1, empty($p['nw']) ? 0 : 1, $deal ? $J($deal) : null, isset($p['active']) && !$p['active'] ? 0 : 1, (int)($p['sort'] ?? 0)];
    $pdo->beginTransaction();
    if ($isNew) {
        $pdo->prepare('INSERT INTO bp_products (cat,sub,brand,name_fr,name_ar,imgs,unit,opts,specs,trades,filters,top,nw,deal,active,sort,id,created) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)')
            ->execute(array_merge($vals, [$id, time()]));
    } else {
        $pdo->prepare('UPDATE bp_products SET cat=?,sub=?,brand=?,name_fr=?,name_ar=?,imgs=?,unit=?,opts=?,specs=?,trades=?,filters=?,top=?,nw=?,deal=?,active=?,sort=? WHERE id=?')
            ->execute(array_merge($vals, [$id]));
    }
    $keep = [];
    foreach ($vars as $i => $v) {
        $o = [];
        foreach ($opts as $k) if (isset($v['options'][$k]) && $v['options'][$k] !== '') $o[$k] = (string)$v['options'][$k];
        $row = [$J((object)$o), max(0, (int)($v['price'] ?? 0)), (int)($v['stock'] ?? 0), ($v['img'] ?? '') ?: null, $i];
        $ref = trim((string)$v['ref']);
        $keep[] = $ref;
        $up = $pdo->prepare('UPDATE bp_variants SET options=?,price=?,stock=?,img=?,sort=? WHERE ref=? AND product_id=?');
        $up->execute(array_merge($row, [$ref, $id]));
        if ($up->rowCount() === 0) {
            $ex = $pdo->prepare('SELECT 1 FROM bp_variants WHERE ref=? AND product_id=?'); $ex->execute([$ref, $id]);
            if (!$ex->fetch()) $pdo->prepare('INSERT INTO bp_variants (options,price,stock,img,sort,ref,product_id) VALUES (?,?,?,?,?,?,?)')->execute(array_merge($row, [$ref, $id]));
        }
    }
    $in = implode(',', array_fill(0, count($keep), '?'));
    $pdo->prepare("DELETE FROM bp_variants WHERE product_id=? AND ref NOT IN ($in)")->execute(array_merge([$id], $keep));
    $pdo->commit();
    json_out(['ok' => true, 'id' => $id]);
}
case 'opts_save': {
    // Options des variantes : {cle: {fr, ar, v: {valeur: [fr, ar, couleur?]}}}
    $out = [];
    foreach ((array)($b['opts'] ?? []) as $k => $o) {
        $k = $slug((string)$k);
        $fr = trim((string)($o['fr'] ?? ''));
        if ($k === '' || $fr === '') continue;
        $vals = [];
        foreach ((array)($o['v'] ?? []) as $vk => $v) {
            $vk = trim((string)$vk);
            $vfr = trim((string)($v[0] ?? ''));
            if ($vk === '' || $vfr === '') continue;
            $row = [$vfr, trim((string)($v[1] ?? '')) ?: $vfr];
            $col = trim((string)($v[2] ?? ''));
            if ($col !== '' && preg_match('/^#[0-9a-fA-F]{3,6}$/', $col)) $row[] = $col;
            $vals[$vk] = $row;
        }
        $out[$k] = ['fr' => $fr, 'ar' => trim((string)($o['ar'] ?? '')) ?: $fr, 'v' => (object)$vals];
    }
    if (!$out) fail('Gardez au moins une option');
    set_setting('opt_defs', $out);
    json_out(['ok' => true, 'opts' => $out]);
}
case 'product_delete': {
    $id = (string)($b['id'] ?? '');
    $pdo->prepare('DELETE FROM bp_variants WHERE product_id=?')->execute([$id]);
    $pdo->prepare('DELETE FROM bp_products WHERE id=?')->execute([$id]);
    json_out(['ok' => true]);
}
case 'stock_set': {
    $st = $pdo->prepare('UPDATE bp_variants SET stock=? WHERE ref=?');
    $st->execute([max(0, (int)($b['stock'] ?? 0)), (string)($b['ref'] ?? '')]);
    json_out(['ok' => true]);
}

// ---------------------------------------------------------------- Catégories & marques
case 'cat_save': {
    $c = $b;
    $id = $slug((string)($c['id'] ?? '')) ?: $slug((string)($c['name_fr'] ?? ''));
    if ($id === '' || trim((string)($c['name_fr'] ?? '')) === '') fail('Le nom de la catégorie est obligatoire');
    $subs = [];
    foreach ((array)($c['subs'] ?? []) as $s) {
        if (trim((string)($s['fr'] ?? '')) === '') continue;
        $subs[] = ['id' => $slug((string)($s['id'] ?? '')) ?: $slug((string)$s['fr']), 'fr' => trim((string)$s['fr']), 'ar' => trim((string)($s['ar'] ?? ''))];
    }
    $vals = [trim((string)$c['name_fr']), trim((string)($c['name_ar'] ?? '')), trim((string)($c['nav_fr'] ?? '')), trim((string)($c['nav_ar'] ?? '')), (string)($c['img'] ?? 'elec'), $J($subs), (int)($c['sort'] ?? 0), isset($c['active']) && !$c['active'] ? 0 : 1, $id];
    $ex = $pdo->prepare('SELECT 1 FROM bp_categories WHERE id=?'); $ex->execute([$id]);
    if ($ex->fetch()) {
        if (!empty($c['_new'])) fail('Une catégorie avec cet identifiant existe déjà');
        $pdo->prepare('UPDATE bp_categories SET name_fr=?,name_ar=?,nav_fr=?,nav_ar=?,img=?,subs=?,sort=?,active=? WHERE id=?')->execute($vals);
    } else {
        $pdo->prepare('INSERT INTO bp_categories (name_fr,name_ar,nav_fr,nav_ar,img,subs,sort,active,id) VALUES (?,?,?,?,?,?,?,?,?)')->execute($vals);
    }
    json_out(['ok' => true, 'id' => $id]);
}
case 'cat_delete': {
    $id = (string)($b['id'] ?? '');
    $n = $pdo->prepare('SELECT COUNT(*) FROM bp_products WHERE cat=?'); $n->execute([$id]);
    if ($n->fetchColumn() > 0) fail('Impossible : des produits utilisent encore cette catégorie');
    $pdo->prepare('DELETE FROM bp_categories WHERE id=?')->execute([$id]);
    json_out(['ok' => true]);
}
case 'brands_save': {
    $names = array_values(array_unique(array_filter(array_map(fn($x) => trim((string)$x), (array)($b['brands'] ?? [])))));
    $pdo->beginTransaction();
    $pdo->exec('DELETE FROM bp_brands');
    $ins = $pdo->prepare('INSERT INTO bp_brands (name,sort) VALUES (?,?)');
    foreach ($names as $i => $n) $ins->execute([$n, $i]);
    $pdo->commit();
    json_out(['ok' => true]);
}

// ---------------------------------------------------------------- Comptes clients
case 'customers': {
    $rows = $pdo->query('SELECT c.id,c.name,c.tel,c.email,c.addr,c.created,(SELECT COUNT(*) FROM bp_orders o WHERE o.customer_id=c.id OR o.tel=c.tel) n,(SELECT COALESCE(SUM(total),0) FROM bp_orders o WHERE (o.customer_id=c.id OR o.tel=c.tel) AND o.status<>\'cancelled\') ca FROM bp_customers c ORDER BY c.created DESC LIMIT 500')->fetchAll();
    json_out(['ok' => true, 'customers' => $rows]);
}
case 'customer_delete': {
    $pdo->prepare('DELETE FROM bp_customers WHERE id=?')->execute([(int)($b['id'] ?? 0)]);
    json_out(['ok' => true]);
}

// ---------------------------------------------------------------- Location (matériel)
case 'rentals': {
    $rows = $pdo->query('SELECT * FROM bp_rentals ORDER BY sort, name_fr')->fetchAll();
    foreach ($rows as &$r) foreach (['specs', 'acc', 'units'] as $k) $r[$k] = jd($r[$k]);
    unset($r);
    json_out(['ok' => true, 'rentals' => $rows]);
}
case 'rental_save': {
    $r = $b;
    $id = $slug((string)($r['id'] ?? '')) ?: $slug((string)($r['name_fr'] ?? ''));
    if ($id === '' || trim((string)($r['name_fr'] ?? '')) === '') fail('Le nom du matériel est obligatoire');
    $isNew = !empty($r['_new']);
    if ($isNew) { $base = $id; $i = 2; $chk = $pdo->prepare('SELECT 1 FROM bp_rentals WHERE id=?'); while (true) { $chk->execute([$id]); if (!$chk->fetch()) break; $id = $base . '-' . $i++; } }
    $units = []; $seen = [];
    foreach ((array)($r['units'] ?? []) as $u) { $uid = mb_substr(trim((string)($u['id'] ?? '')), 0, 40); if ($uid === '' || isset($seen[$uid])) continue; $seen[$uid] = 1; $units[] = ['id' => $uid, 'mt' => !empty($u['mt']) ? 1 : 0]; }
    if (!$units) fail('Ajoutez au moins une unité (ex. MP-01)');
    $n = fn($k) => max(0, (int)($r[$k] ?? 0));
    if (!$n('d')) fail('Indiquez le prix par jour');
    $specs = array_values(array_filter(array_map(fn($s) => [trim((string)($s[0] ?? '')), trim((string)($s[1] ?? '')), trim((string)($s[2] ?? '')), trim((string)($s[3] ?? ''))], (array)($r['specs'] ?? [])), fn($s) => $s[0] !== ''));
    $acc = array_values(array_filter(array_map(fn($a) => [trim((string)($a[0] ?? '')), trim((string)($a[1] ?? ''))], (array)($r['acc'] ?? [])), fn($a) => $a[0] !== ''));
    $vals = [trim((string)$r['name_fr']), trim((string)($r['name_ar'] ?? '')), (string)($r['img'] ?? ''), (string)($r['svg'] ?? ''), $n('d'), $n('we') ?: 2 * $n('d'), $n('w') ?: 5 * $n('d'), $n('cau'), $J($specs), $J($acc), $J($units), isset($r['active']) && !$r['active'] ? 0 : 1, (int)($r['sort'] ?? 0), $id];
    $ex = $pdo->prepare('SELECT 1 FROM bp_rentals WHERE id=?'); $ex->execute([$id]);
    if ($ex->fetch() && !$isNew) $pdo->prepare('UPDATE bp_rentals SET name_fr=?,name_ar=?,img=?,svg=?,d=?,we=?,w=?,cau=?,specs=?,acc=?,units=?,active=?,sort=? WHERE id=?')->execute($vals);
    else $pdo->prepare('INSERT INTO bp_rentals (name_fr,name_ar,img,svg,d,we,w,cau,specs,acc,units,active,sort,id) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)')->execute($vals);
    json_out(['ok' => true, 'id' => $id]);
}
case 'rental_delete': {
    $pdo->prepare('DELETE FROM bp_rentals WHERE id=?')->execute([(string)($b['id'] ?? '')]);
    json_out(['ok' => true]);
}

// ---------------------------------------------------------------- Demandes (location, devis pro)
case 'requests': {
    $type = (string)($_GET['type'] ?? '');
    $w = $type !== '' ? ' WHERE type=' . $pdo->quote($type) : '';
    $rows = $pdo->query("SELECT r.*, l.name_fr AS rental_name FROM bp_requests r LEFT JOIN bp_rentals l ON l.id=r.rental_id$w ORDER BY r.created DESC LIMIT 300")->fetchAll();
    foreach ($rows as &$r) $r['data'] = jd($r['data']);
    unset($r);
    $cnt = $pdo->query("SELECT type, COUNT(*) n FROM bp_requests WHERE status='new' GROUP BY type")->fetchAll();
    json_out(['ok' => true, 'requests' => $rows, 'new' => array_column($cnt, 'n', 'type')]);
}
case 'request_update': {
    $st = (string)($b['status'] ?? '');
    if (!in_array($st, ['new', 'confirmed', 'ongoing', 'done', 'cancelled'], true)) fail('Statut invalide');
    $id = (int)($b['id'] ?? 0);
    $q = $pdo->prepare('SELECT * FROM bp_requests WHERE id=?'); $q->execute([$id]); $r = $q->fetch();
    if (!$r) fail('Demande introuvable', 404);
    if ($r['type'] === 'rent' && in_array($st, BP_RENT_BUSY, true) && !in_array($r['status'], BP_RENT_BUSY, true)) {
        $pad = fn($d, $n) => (new DateTimeImmutable($d))->modify("$n day")->format('Y-m-d');
        $c = $pdo->prepare('SELECT ref FROM bp_requests WHERE id<>? AND type=\'rent\' AND status IN (\'confirmed\',\'ongoing\') AND rental_id=? AND unit=? AND d_from<=? AND d_to>=?');
        $c->execute([$id, $r['rental_id'], $r['unit'], $pad($r['d_to'], '+1'), $pad($r['d_from'], '-1')]);
        if ($x = $c->fetchColumn()) fail("L'unité {$r['unit']} est déjà réservée sur ces dates (demande $x)");
    }
    $pdo->prepare('UPDATE bp_requests SET status=?, admin_note=? WHERE id=?')->execute([$st, mb_substr((string)($b['admin_note'] ?? $r['admin_note']), 0, 2000), $id]);
    json_out(['ok' => true]);
}
case 'request_delete': {
    $pdo->prepare('DELETE FROM bp_requests WHERE id=?')->execute([(int)($b['id'] ?? 0)]);
    json_out(['ok' => true]);
}
case 'request_file': {
    $q = $pdo->prepare('SELECT data FROM bp_requests WHERE id=?'); $q->execute([(int)($_GET['id'] ?? 0)]);
    $d = jd((string)$q->fetchColumn());
    $f = basename((string)($d['file'] ?? ''));
    $path = dirname(bp_cfg()['sqlite_file']) . '/files/' . $f;
    if ($f === '' || !is_file($path)) fail('Fichier introuvable', 404);
    header('Content-Type: application/octet-stream');
    header('Content-Disposition: attachment; filename="' . preg_replace('/[^\w.\- ]+/u', '_', (string)($d['file_name'] ?: $f)) . '"');
    header('X-Content-Type-Options: nosniff');
    readfile($path);
    exit;
}

// ---------------------------------------------------------------- Livraison
case 'wilayas': {
    bp_migrate_communes();
    $rows = $pdo->query('SELECT * FROM bp_wilayas ORDER BY code')->fetchAll();
    foreach ($rows as &$r) $r['communes'] = jd($r['communes']);
    unset($r);
    json_out(['ok' => true, 'wilayas' => $rows]);
}
case 'wilayas_save': {
    $up = $pdo->prepare('UPDATE bp_wilayas SET active=?, home_price=?, desk_price=?, delay_fr=?, delay_ar=?, communes=? WHERE code=?');
    $nz = fn($v) => ($v === '' || $v === null) ? null : max(0, (int)$v);
    $pdo->beginTransaction();
    foreach ((array)($b['wilayas'] ?? []) as $w) {
        $com = [];
        foreach ((array)($w['communes'] ?? []) as $c) if (trim((string)($c['fr'] ?? '')) !== '') $com[] = ['fr' => trim((string)$c['fr']), 'ar' => trim((string)($c['ar'] ?? ''))];
        $up->execute([empty($w['active']) ? 0 : 1, $nz($w['home_price'] ?? null), $nz($w['desk_price'] ?? null), (string)($w['delay_fr'] ?? ''), (string)($w['delay_ar'] ?? ''), $J($com), (int)$w['code']]);
    }
    $pdo->commit();
    json_out(['ok' => true]);
}

// ---------------------------------------------------------------- Commandes
case 'orders': {
    $where = ['1=1']; $p = [];
    $st = (string)($_GET['status'] ?? '');
    if ($st !== '' && in_array($st, BP_STATUSES, true)) { $where[] = 'status=?'; $p[] = $st; }
    $q = trim((string)($_GET['q'] ?? ''));
    if ($q !== '') { $where[] = '(num LIKE ? OR name LIKE ? OR tel LIKE ?)'; array_push($p, "%$q%", "%$q%", '%' . norm_tel($q) . '%'); }
    $page = max(1, (int)($_GET['page'] ?? 1));
    $w = implode(' AND ', $where);
    $cnt = $pdo->prepare("SELECT COUNT(*) FROM bp_orders WHERE $w"); $cnt->execute($p);
    $s = $pdo->prepare("SELECT o.*, wl.name_fr wilaya_name FROM bp_orders o LEFT JOIN bp_wilayas wl ON wl.code=o.wilaya WHERE $w ORDER BY o.created DESC LIMIT 30 OFFSET " . (($page - 1) * 30));
    $s->execute($p);
    json_out(['ok' => true, 'orders' => $s->fetchAll(), 'total' => (int)$cnt->fetchColumn(), 'page' => $page]);
}
case 'order': {
    $s = $pdo->prepare('SELECT o.*, wl.name_fr wilaya_name FROM bp_orders o LEFT JOIN bp_wilayas wl ON wl.code=o.wilaya WHERE o.id=?');
    $s->execute([(int)($_GET['id'] ?? 0)]);
    $o = $s->fetch();
    if (!$o) fail('Commande introuvable', 404);
    $o['history'] = jd($o['history']);
    $i = $pdo->prepare('SELECT * FROM bp_order_items WHERE order_id=?'); $i->execute([$o['id']]);
    $o['items'] = $i->fetchAll();
    json_out(['ok' => true, 'order' => $o]);
}
case 'order_update': {
    $id = (int)($b['id'] ?? 0);
    $s = $pdo->prepare('SELECT * FROM bp_orders WHERE id=?'); $s->execute([$id]);
    $o = $s->fetch();
    if (!$o) fail('Commande introuvable', 404);
    $new = (string)($b['status'] ?? $o['status']);
    if (!in_array($new, BP_STATUSES, true)) fail('Statut invalide');
    $pdo->beginTransaction();
    // Annulation => remise en stock ; réactivation => on retire à nouveau
    if ($new !== $o['status'] && ($new === 'cancelled' || $o['status'] === 'cancelled')) {
        $sign = $new === 'cancelled' ? 1 : -1;
        $it = $pdo->prepare('SELECT ref, qty FROM bp_order_items WHERE order_id=?'); $it->execute([$id]);
        $up = $pdo->prepare('UPDATE bp_variants SET stock=stock+? WHERE ref=?');
        foreach ($it->fetchAll() as $r) $up->execute([$sign * (int)$r['qty'], $r['ref']]);
    }
    $h = jd($o['history']);
    if ($new !== $o['status']) $h[] = ['s' => $new, 't' => time(), 'u' => $_SESSION['user']];
    $pdo->prepare('UPDATE bp_orders SET status=?, paid=?, admin_note=?, history=?, updated=? WHERE id=?')
        ->execute([$new, empty($b['paid']) ? 0 : 1, mb_substr((string)($b['admin_note'] ?? $o['admin_note']), 0, 2000), $J($h), time(), $id]);
    $pdo->commit();
    json_out(['ok' => true]);
}
case 'order_delete': {
    $id = (int)($b['id'] ?? 0);
    $s = $pdo->prepare('SELECT status FROM bp_orders WHERE id=?'); $s->execute([$id]);
    $st = $s->fetchColumn();
    if ($st === false) fail('Commande introuvable', 404);
    if ($st !== 'cancelled') fail("Annulez d'abord la commande (le stock sera remis), puis supprimez-la");
    $pdo->prepare('DELETE FROM bp_order_items WHERE order_id=?')->execute([$id]);
    $pdo->prepare('DELETE FROM bp_orders WHERE id=?')->execute([$id]);
    json_out(['ok' => true]);
}
case 'orders_csv': {
    header('Content-Type: text/csv; charset=utf-8');
    header('Content-Disposition: attachment; filename="commandes-' . date('Y-m-d') . '.csv"');
    $out = fopen('php://output', 'w');
    fwrite($out, "\xEF\xBB\xBF");
    fputcsv($out, ['N°', 'Date', 'Statut', 'Client', 'Téléphone', 'Wilaya', 'Commune', 'Adresse', 'Livraison', 'Paiement', 'Payé', 'Sous-total', 'Livraison (DA)', 'Total'], ';');
    foreach ($pdo->query('SELECT * FROM bp_orders ORDER BY created DESC') as $o)
        fputcsv($out, [$o['num'], date('d/m/Y H:i', (int)$o['created']), $o['status'], $o['name'], $o['tel'], $o['wilaya'], $o['commune'], $o['addr'], $o['mode'], $o['pay'], $o['paid'] ? 'oui' : 'non', $o['subtotal'], $o['shipping'], $o['total']], ';');
    exit;
}

// ---------------------------------------------------------------- Réglages
case 'settings': json_out(['ok' => true, 'settings' => settings(), 'pages' => info_pages()]);
case 'notify_test': {
    $to = notify_recipients();
    if (!$to) fail("Aucune adresse de notification n'est réglée");
    $ok = bp_notify('Test des notifications BRICOPAC', ['badge' => 'E-mail de test', 'title' => 'Les notifications fonctionnent ✔',
        'intro' => "Ceci est un e-mail de test envoyé depuis l'espace admin. Les nouvelles commandes, demandes de location et demandes de devis arriveront à ces adresses, avec cette présentation.",
        'rows' => ['Destinataires' => implode(', ', $to), 'Envoyé le' => date('d/m/Y à H:i')], 'link' => 'admin/#settings', 'cta' => "Ouvrir l'espace admin"]);
    if (!$ok) fail("Le serveur n'a pas pu envoyer l'e-mail");
    json_out(['ok' => true, 'to' => $to]);
}
case 'pages_save': {
    $cur = info_pages(); $out = [];
    foreach ($cur as $k => $v) {
        $n = $b['pages'][$k] ?? null;
        if (!$n) { $out[$k] = $v; continue; }
        $t = fn($x, $l) => mb_substr(trim((string)$x), 0, $l);
        $out[$k] = ['t' => [$t($n['t'][0] ?? '', 120) ?: $v['t'][0], $t($n['t'][1] ?? '', 120) ?: $v['t'][1]], 'c' => [$t($n['c'][0] ?? '', 20000), $t($n['c'][1] ?? '', 20000)]];
    }
    set_setting('pages', $out);
    json_out(['ok' => true]);
}
case 'settings_save': {
    $allowed = ['shop_name', 'tel', 'email', 'address_fr', 'address_ar', 'hours_fr', 'hours_ar', 'about_fr', 'about_ar', 'hero_t_fr', 'hero_t_ar', 'hero_p_fr', 'hero_p_ar',
        'rip_fr', 'rip_ar', 'facebook', 'instagram', 'tiktok', 'pay_methods', 'shop_pickup', 'low_stock', 'maquette', 'order_prefix', 'notify_email'];
    foreach ($b as $k => $v) {
        if (!in_array($k, $allowed, true)) continue;
        if ($k === 'pay_methods') $v = array_values(array_intersect(['cod', 'cib', 'edh', 'bm'], (array)$v));
        if (in_array($k, ['shop_pickup', 'maquette'], true)) $v = (bool)$v;
        if ($k === 'low_stock') $v = max(0, (int)$v);
        if ($k === 'notify_email') { $L = array_filter(array_map('trim', preg_split('/[,;\s]+/', (string)$v))); foreach ($L as $x) if (!filter_var($x, FILTER_VALIDATE_EMAIL)) fail("Adresse e-mail invalide : $x"); $v = implode(', ', $L); }
        if (is_string($v)) $v = mb_substr(trim($v), 0, 1000);
        set_setting($k, $v);
    }
    json_out(['ok' => true]);
}
case 'password': {
    $st = $pdo->prepare('SELECT * FROM bp_admins WHERE id=?'); $st->execute([$_SESSION['uid']]);
    $u = $st->fetch();
    if (!password_verify((string)($b['old'] ?? ''), $u['pass'])) fail('Mot de passe actuel incorrect');
    $new = (string)($b['new'] ?? '');
    if (mb_strlen($new) < 8) fail('Le nouveau mot de passe doit faire au moins 8 caractères');
    $pdo->prepare('UPDATE bp_admins SET pass=? WHERE id=?')->execute([password_hash($new, PASSWORD_DEFAULT), $u['id']]);
    json_out(['ok' => true]);
}

// ---------------------------------------------------------------- Images
case 'upload': {
    if (empty($_FILES['f']) || $_FILES['f']['error'] !== UPLOAD_ERR_OK) fail("Échec de l'envoi de l'image");
    if ($_FILES['f']['size'] > 8 * 1024 * 1024) fail('Image trop lourde (8 Mo max)');
    $info = @getimagesize($_FILES['f']['tmp_name']);
    $types = [IMAGETYPE_JPEG => 'jpg', IMAGETYPE_PNG => 'png', IMAGETYPE_WEBP => 'webp'];
    if (!$info || !isset($types[$info[2]])) fail('Format accepté : JPG, PNG ou WEBP');
    $dir = dirname(__DIR__) . '/uploads';
    if (!is_dir($dir)) mkdir($dir, 0755, true);
    $name = date('ymd') . '-' . bin2hex(random_bytes(5));
    $saved = null;
    // Redimensionne (1200 px max) et convertit en WEBP si GD est disponible
    if (function_exists('imagecreatefromstring') && function_exists('imagewebp')) {
        $src = @imagecreatefromstring(file_get_contents($_FILES['f']['tmp_name']));
        if ($src) {
            [$w, $h] = [imagesx($src), imagesy($src)];
            $r = min(1, 1200 / max($w, $h));
            $dst = imagecreatetruecolor((int)round($w * $r), (int)round($h * $r));
            imagealphablending($dst, false); imagesavealpha($dst, true);
            imagecopyresampled($dst, $src, 0, 0, 0, 0, imagesx($dst), imagesy($dst), $w, $h);
            if (imagewebp($dst, "$dir/$name.webp", 82)) $saved = "$name.webp";
        }
    }
    if (!$saved) { $saved = "$name." . $types[$info[2]]; move_uploaded_file($_FILES['f']['tmp_name'], "$dir/$saved"); }
    json_out(['ok' => true, 'path' => "uploads/$saved"]);
}

default: fail('Action inconnue', 404);
}
