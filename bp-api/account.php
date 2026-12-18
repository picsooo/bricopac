<?php
// Comptes clients : inscription, connexion, profil, historique des commandes
require __DIR__ . '/lib.php';
$secure = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') || (($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '') === 'https');
session_name('bpcli');
session_set_cookie_params(['lifetime' => 60 * 60 * 24 * 60, 'path' => '/', 'httponly' => true, 'samesite' => 'Lax', 'secure' => $secure]);
session_start();
if (($_SERVER['HTTP_X_BP'] ?? '') !== '1') fail('Requête refusée', 403);
$a = (string)($_GET['a'] ?? '');
$b = $_SERVER['REQUEST_METHOD'] === 'POST' ? body() : [];
$pdo = db();
$ST = ['new' => ['Reçue', 'مستلمة'], 'confirmed' => ['Confirmée', 'مؤكدة'], 'preparing' => ['En préparation', 'قيد التحضير'], 'shipped' => ['Expédiée', 'تم الشحن'], 'delivered' => ['Livrée', 'تم التسليم'], 'cancelled' => ['Annulée', 'ملغاة']];
$valid_tel = fn($t) => (bool)preg_match('/^0[5-7]\d{8}$|^0[2-4]\d{7}$/', $t);
$me = function () use ($pdo, $ST) {
    $st = $pdo->prepare('SELECT id,name,tel,email,addr,wilaya,commune,created FROM bp_customers WHERE id=?');
    $st->execute([(int)($_SESSION['cid'] ?? 0)]);
    $c = $st->fetch();
    if (!$c) return null;
    $o = $pdo->prepare('SELECT num,created,status,total FROM bp_orders WHERE customer_id=? ORDER BY created DESC LIMIT 50');
    $o->execute([$c['id']]); // pas de recherche par téléphone : n'importe qui pourrait créer un compte avec le numéro d'un autre
    $c['orders'] = array_map(fn($r) => ['num' => $r['num'], 'date' => (int)$r['created'], 'total' => (int)$r['total'], 'st' => $ST[$r['status']] ?? [$r['status'], $r['status']]], $o->fetchAll());
    return $c;
};

switch ($a) {
case 'me':
    json_out(['ok' => true, 'user' => !empty($_SESSION['cid']) ? $me() : null]);
case 'register': {
    rate_limit('reg', 5, 3600);
    $name = mb_substr(trim((string)($b['name'] ?? '')), 0, 190);
    $tel = norm_tel((string)($b['tel'] ?? ''));
    $email = trim((string)($b['email'] ?? ''));
    $pass = (string)($b['pass'] ?? '');
    if ($name === '') fail('Nom obligatoire');
    if (!$valid_tel($tel)) fail('Téléphone invalide');
    if ($email !== '' && !filter_var($email, FILTER_VALIDATE_EMAIL)) fail('E-mail invalide');
    if (mb_strlen($pass) < 6) fail('Mot de passe : 6 caractères minimum');
    $ex = $pdo->prepare('SELECT 1 FROM bp_customers WHERE tel=?'); $ex->execute([$tel]);
    if ($ex->fetch()) fail('Un compte existe déjà avec ce numéro. Connectez-vous.');
    $pdo->prepare('INSERT INTO bp_customers (name,tel,email,pass,addr,wilaya,commune,created) VALUES (?,?,?,?,\'\',0,\'\',?)')->execute([$name, $tel, $email, password_hash($pass, PASSWORD_DEFAULT), time()]);
    session_regenerate_id(true);
    $_SESSION['cid'] = (int)$pdo->lastInsertId();
    json_out(['ok' => true, 'user' => $me()]);
}
case 'login': {
    $_SESSION['fails'] = $_SESSION['fails'] ?? 0;
    if ($_SESSION['fails'] >= 6 && ($_SESSION['fail_t'] ?? 0) > time() - 600) fail('Trop de tentatives. Réessayez dans 10 minutes.', 429);
    rate_limit('login', 20, 600);
    $id = trim((string)($b['id'] ?? ''));
    $st = $pdo->prepare(strpos($id, '@') !== false ? 'SELECT * FROM bp_customers WHERE email=? LIMIT 1' : 'SELECT * FROM bp_customers WHERE tel=?');
    $st->execute([strpos($id, '@') !== false ? $id : norm_tel($id)]);
    $c = $st->fetch();
    if (!$c || !password_verify((string)($b['pass'] ?? ''), $c['pass'])) { $_SESSION['fails']++; $_SESSION['fail_t'] = time(); usleep(500000); fail('Identifiant ou mot de passe incorrect', 401); }
    session_regenerate_id(true);
    $_SESSION = ['cid' => (int)$c['id']];
    json_out(['ok' => true, 'user' => $me()]);
}
case 'logout':
    $_SESSION = []; session_destroy(); json_out(['ok' => true]);
case 'save': {
    if (empty($_SESSION['cid'])) fail('Non connecté', 401);
    $name = mb_substr(trim((string)($b['name'] ?? '')), 0, 190);
    $email = trim((string)($b['email'] ?? ''));
    if ($name === '') fail('Nom obligatoire');
    if ($email !== '' && !filter_var($email, FILTER_VALIDATE_EMAIL)) fail('E-mail invalide');
    $w = (int)($b['wilaya'] ?? 0); if ($w < 0 || $w > 58) $w = 0;
    $pdo->prepare('UPDATE bp_customers SET name=?,email=?,addr=?,wilaya=?,commune=? WHERE id=?')->execute([$name, $email, mb_substr(trim((string)($b['addr'] ?? '')), 0, 255), $w, mb_substr(trim((string)($b['commune'] ?? '')), 0, 100), $_SESSION['cid']]);
    if (($np = (string)($b['newpass'] ?? '')) !== '') {
        if (mb_strlen($np) < 6) fail('Mot de passe : 6 caractères minimum');
        $pdo->prepare('UPDATE bp_customers SET pass=? WHERE id=?')->execute([password_hash($np, PASSWORD_DEFAULT), $_SESSION['cid']]);
    }
    json_out(['ok' => true, 'user' => $me()]);
}
default: fail('Action inconnue', 404);
}
