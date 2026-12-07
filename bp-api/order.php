<?php
// Création d'une commande depuis le site (prix et stock vérifiés côté serveur)
require __DIR__ . '/lib.php';
if ($_SERVER['REQUEST_METHOD'] !== 'POST') fail('Méthode non autorisée', 405);

// Anti-abus simple : 8 commandes max / 10 min par IP
$ipf = dirname(bp_cfg()['sqlite_file']) . '/rl_' . md5($_SERVER['REMOTE_ADDR'] ?? 'x') . '.json';
if (!is_dir(dirname($ipf))) mkdir(dirname($ipf), 0755, true);
$hits = array_filter(jd(@file_get_contents($ipf)), fn($t) => $t > time() - 600);
if (count($hits) >= 8) fail('Trop de commandes, réessayez plus tard.', 429);

$b = body();
$name = trim((string)($b['name'] ?? ''));
$tel = norm_tel((string)($b['tel'] ?? ''));
$email = trim((string)($b['email'] ?? ''));
$w = (int)($b['wilaya'] ?? 0);
$commune = mb_substr(trim((string)($b['commune'] ?? '')), 0, 100);
$addr = mb_substr(trim((string)($b['addr'] ?? '')), 0, 255);
$mode = (string)($b['mode'] ?? '');
$pay = (string)($b['pay'] ?? '');
$note = mb_substr(trim((string)($b['note'] ?? '')), 0, 1000);
$items = $b['items'] ?? [];

if ($name === '' || mb_strlen($name) > 190) fail('Nom invalide');
if (!preg_match('/^0[5-7]\d{8}$|^0[2-4]\d{7}$/', $tel)) fail('Téléphone invalide');
if ($email !== '' && !filter_var($email, FILTER_VALIDATE_EMAIL)) $email = '';
if ($w < 1 || $w > 58) fail('Wilaya invalide');
if (!in_array($mode, ['home', 'desk', 'shop'], true)) fail('Mode de livraison invalide');
if ($mode !== 'shop' && $addr === '') fail('Adresse obligatoire');
if (!is_array($items) || !$items || count($items) > 60) fail('Panier invalide');

$s = settings();
if (!in_array($pay, $s['pay_methods'] ?? [], true)) fail('Mode de paiement indisponible');
$ship = ship_price(shipping_table(), $w, $mode, !empty($s['shop_pickup']));
if ($ship === null) fail('Livraison indisponible pour cette wilaya / ce mode');

class BpErr extends Exception {}
$OPT = opt_defs();
$pdo = db();
$inTx = false;
try {
    if (is_mysql()) $pdo->beginTransaction(); else $pdo->exec('BEGIN IMMEDIATE');
    $inTx = true;
    $lines = [];
    $sub = 0;
    $getV = $pdo->prepare('SELECT v.*, p.name_fr, p.opts, p.active FROM bp_variants v JOIN bp_products p ON p.id=v.product_id WHERE v.ref=?' . (is_mysql() ? ' FOR UPDATE' : ''));
    $dec = $pdo->prepare('UPDATE bp_variants SET stock=stock-? WHERE ref=? AND stock>=?');
    foreach ($items as $it) {
        $ref = (string)($it['ref'] ?? '');
        $q = (int)($it['q'] ?? 0);
        if ($q < 1 || $q > 9999) throw new BpErr('Quantité invalide');
        $getV->execute([$ref]);
        $v = $getV->fetch();
        if (!$v || !$v['active']) throw new BpErr('Produit indisponible : ' . $ref);
        $dec->execute([$q, $ref, $q]);
        if ($dec->rowCount() !== 1) throw new BpErr('Stock insuffisant : ' . $v['name_fr'] . ' (' . $ref . ')');
        $opt = [];
        foreach (jd($v['options']) as $k => $val) $opt[] = isset($OPT[$k]) ? $OPT[$k]['fr'] . ' : ' . ($OPT[$k]['v'][$val][0] ?? $val) : "$k : $val";
        $lt = (int)$v['price'] * $q;
        $sub += $lt;
        $lines[] = [$v['product_id'], $ref, $v['name_fr'], implode(', ', $opt), $q, (int)$v['price'], $lt];
    }
    $pre = preg_replace('/[^A-Z0-9]/', '', strtoupper((string)($s['order_prefix'] ?? 'BP'))) ?: 'BP';
    $chk = $pdo->prepare('SELECT 1 FROM bp_orders WHERE num=?');
    do { $num = $pre . '-' . random_int(100000, 999999); $chk->execute([$num]); } while ($chk->fetch());
    $now = time();
    $total = $sub + $ship;
    $hist = json_encode([['s' => 'new', 't' => $now]]);
    $pdo->prepare('INSERT INTO bp_orders (num,created,updated,status,name,tel,email,wilaya,commune,addr,mode,pay,paid,note,admin_note,subtotal,shipping,total,history) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,0,?,\'\',?,?,?,?)')
        ->execute([$num, $now, $now, 'new', $name, $tel, $email, $w, $commune, $addr, $mode, $pay, $note, $sub, $ship, $total, $hist]);
    $oid = (int)$pdo->lastInsertId();
    if (!empty($_COOKIE['bpcli'])) { session_name('bpcli'); @session_start(['read_and_close' => true]); if (!empty($_SESSION['cid'])) $pdo->prepare('UPDATE bp_orders SET customer_id=? WHERE id=?')->execute([(int)$_SESSION['cid'], $oid]); }
    $insI = $pdo->prepare('INSERT INTO bp_order_items (order_id,product_id,ref,name,options,qty,price,total) VALUES (?,?,?,?,?,?,?,?)');
    foreach ($lines as $l) $insI->execute(array_merge([$oid], $l));
    if (is_mysql()) $pdo->commit(); else $pdo->exec('COMMIT');
    $inTx = false;
} catch (Throwable $e) {
    if ($inTx) { try { if (is_mysql()) $pdo->rollBack(); else $pdo->exec('ROLLBACK'); } catch (Throwable $x) {} }
    $msg = $e instanceof BpErr ? $e->getMessage() : 'Erreur serveur, réessayez.';
    if (!($e instanceof BpErr)) error_log('BP order: ' . $e->getMessage());
    fail($msg, 409);
}
$hits[] = time();
@file_put_contents($ipf, json_encode(array_values($hits)));
$MODES = ['home' => 'À domicile', 'desk' => 'Point relais / bureau', 'shop' => 'Retrait en magasin'];
$da = fn($n) => number_format((int)$n, 0, ',', ' ') . ' DA';
$PAYS = ['cod' => 'Paiement à la livraison', 'cib' => 'Carte CIB', 'edahabia' => 'Carte Edahabia', 'bm' => 'BaridiMob', 'ccp' => 'Virement CCP'];
bp_notify("Nouvelle commande $num — " . $da($total), [
    'badge' => 'Nouvelle commande', 'title' => "Commande $num", 'preheader' => "$name · " . $da($total),
    'intro' => "Une nouvelle commande vient d'être passée sur le site. Appelez le client pour la confirmer.",
    'rows' => ['Client' => $name, 'Téléphone' => $tel, 'E-mail' => $email ?: '—', 'Livraison' => ($MODES[$mode] ?? $mode) . " — wilaya $w" . ($commune ? ", $commune" : ''),
        'Adresse' => $addr ?: '—', 'Paiement' => $PAYS[$pay] ?? $pay, 'Note du client' => $note ?: '—'],
    'items' => array_map(fn($l) => [$l[2], trim($l[3] . ' · Réf. ' . $l[1], ' ·'), $l[4], $da($l[6])], $lines),
    'totals' => ['Sous-total' => $da($sub), 'Livraison' => $da($ship), 'Total' => $da($total)],
    'link' => 'admin/#orders', 'cta' => 'Voir la commande',
]);
json_out(['ok' => true, 'num' => $num, 'total' => $total, 'shipping' => $ship]);
