<?php
// Demande de réservation de matériel en location (depuis la fiche location du site)
require __DIR__ . '/lib.php';
if ($_SERVER['REQUEST_METHOD'] !== 'POST') fail('Méthode non autorisée', 405);
rate_limit('rent', 6, 600);
$b = body();
$name = mb_substr(trim((string)($b['name'] ?? '')), 0, 190);
$tel = norm_tel((string)($b['tel'] ?? ''));
$email = trim((string)($b['email'] ?? ''));
$from = (string)($b['from'] ?? ''); $to = (string)($b['to'] ?? '');
$h1 = preg_match('/^\d{2}:\d{2}$/', (string)($b['h1'] ?? '')) ? $b['h1'] : '';
$h2 = preg_match('/^\d{2}:\d{2}$/', (string)($b['h2'] ?? '')) ? $b['h2'] : '';
$note = mb_substr(trim((string)($b['note'] ?? '')), 0, 1000);
if ($name === '') fail('Nom obligatoire');
if (!preg_match('/^0[5-7]\d{8}$|^0[2-4]\d{7}$/', $tel)) fail('Téléphone invalide');
if ($email !== '' && !filter_var($email, FILTER_VALIDATE_EMAIL)) $email = '';
if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $from) || !preg_match('/^\d{4}-\d{2}-\d{2}$/', $to) || $to < $from) fail('Dates invalides');
if (bp_day_off($from) < 0 || bp_day_off($to) > 400) fail('Dates invalides');

$pdo = db();
$st = $pdo->prepare('SELECT * FROM bp_rentals WHERE id=? AND active=1');
$st->execute([(string)($b['id'] ?? '')]);
$r = $st->fetch();
if (!$r) fail('Matériel indisponible');
// Unité libre sur la période (en tenant compte des réservations confirmées, avec 1 jour de battement)
$units = array_values(array_filter(jd($r['units']), fn($u) => empty($u['mt'])));
$want = (string)($b['unit'] ?? '');
$bk = $pdo->prepare('SELECT 1 FROM bp_requests WHERE type=\'rent\' AND status IN (\'confirmed\',\'ongoing\') AND rental_id=? AND unit=? AND d_from<=? AND d_to>=?');
$pad = fn($d, $n) => (new DateTimeImmutable($d))->modify("$n day")->format('Y-m-d');
$free = null;
usort($units, fn($x, $y) => ($y['id'] === $want) <=> ($x['id'] === $want));
foreach ($units as $u) { $bk->execute([$r['id'], $u['id'], $pad($to, '+1'), $pad($from, '-1')]); if (!$bk->fetch()) { $free = $u['id']; break; } }
if (!$free) fail('Plus aucune unité disponible sur ces dates, choisissez d\'autres dates.', 409);

$p = rent_price($r, $from, $to);
$ref = new_ref('LOC');
$data = ['h1' => $h1, 'h2' => $h2, 'note' => $note] + $p;
$pdo->prepare('INSERT INTO bp_requests (ref,type,status,rental_id,unit,d_from,d_to,name,tel,email,data,admin_note,created) VALUES (?,?,?,?,?,?,?,?,?,?,?,\'\',?)')
    ->execute([$ref, 'rent', 'new', $r['id'], $free, $from, $to, $name, $tel, $email, json_encode($data, JSON_UNESCAPED_UNICODE), time()]);
$fd = fn($d) => (new DateTimeImmutable($d))->format('d/m/Y');
$da = fn($n) => number_format((int)$n, 0, ',', ' ') . ' DA';
bp_notify("Nouvelle demande de location $ref — {$r['name_fr']}", [
    'badge' => 'Demande de location', 'title' => $r['name_fr'], 'preheader' => "$name · {$fd($from)} → {$fd($to)} · " . $da($p['price']),
    'intro' => "Un client souhaite louer ce matériel. Appelez-le pour confirmer la disponibilité, puis passez la demande en « Confirmée » dans l'admin.",
    'rows' => ['Référence' => $ref, 'Client' => $name, 'Téléphone' => $tel, 'E-mail' => $email ?: '—', 'Unité' => $free,
        'Retrait' => $fd($from) . ($h1 ? " à $h1" : ''), 'Retour' => $fd($to) . ($h2 ? " à $h2" : ''), 'Durée' => $p['days'] . ' jour(s)', 'Message' => $note ?: '—'],
    'totals' => ['Caution' => $da($p['caution']), 'Acompte (30 %)' => $da($p['advance']), 'Prix de la location' => $da($p['price'])],
    'link' => 'admin/#reqs', 'cta' => 'Voir la demande',
]);
json_out(['ok' => true, 'ref' => $ref, 'unit' => $free]);
