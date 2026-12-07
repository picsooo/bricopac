<?php
// Demande de devis professionnel (page Espace professionnels)
require __DIR__ . '/lib.php';
if ($_SERVER['REQUEST_METHOD'] !== 'POST') fail('Méthode non autorisée', 405);
rate_limit('quote', 5, 600);
$f = fn($k, $n = 190) => mb_substr(trim((string)($_POST[$k] ?? '')), 0, $n);
$co = $f('co'); $ct = $f('ct'); $tel = norm_tel($f('tel', 30)); $em = $f('em'); $pr = $f('pr', 4000); $msg = $f('msg', 1000); $w = (int)($_POST['w'] ?? 0);
if ($co === '' || $ct === '' || $pr === '') fail('Champs obligatoires manquants');
if (!preg_match('/^0[5-7]\d{8}$|^0[2-4]\d{7}$/', $tel)) fail('Téléphone invalide');
if ($em !== '' && !filter_var($em, FILTER_VALIDATE_EMAIL)) $em = '';
$file = '';
if (!empty($_FILES['file']) && $_FILES['file']['error'] === UPLOAD_ERR_OK) {
    if ($_FILES['file']['size'] > 8 * 1024 * 1024) fail('Fichier trop lourd (8 Mo max)');
    $ext = strtolower(pathinfo((string)$_FILES['file']['name'], PATHINFO_EXTENSION));
    if (!in_array($ext, ['pdf', 'jpg', 'jpeg', 'png', 'webp', 'xls', 'xlsx', 'doc', 'docx', 'csv', 'txt'], true)) fail('Type de fichier non accepté');
    $dir = dirname(bp_cfg()['sqlite_file']) . '/files';
    if (!is_dir($dir)) mkdir($dir, 0755, true);
    $file = date('ymd') . '-' . bin2hex(random_bytes(6)) . '.' . $ext;
    if (!move_uploaded_file($_FILES['file']['tmp_name'], "$dir/$file")) $file = '';
}
$ref = new_ref('DV');
$data = ['company' => $co, 'products' => $pr, 'wilaya' => $w, 'msg' => $msg, 'file' => $file, 'file_name' => $file ? mb_substr((string)$_FILES['file']['name'], 0, 120) : ''];
db()->prepare('INSERT INTO bp_requests (ref,type,status,rental_id,unit,d_from,d_to,name,tel,email,data,admin_note,created) VALUES (?,\'quote\',\'new\',\'\',\'\',\'\',\'\',?,?,?,?,\'\',?)')
    ->execute([$ref, $ct, $tel, $em, json_encode($data, JSON_UNESCAPED_UNICODE), time()]);
bp_notify("Nouvelle demande de devis $ref — $co", [
    'badge' => 'Devis professionnel', 'title' => $co, 'preheader' => "$ct · $tel",
    'intro' => 'Un professionnel demande un devis depuis la page Espace professionnels.',
    'rows' => ['Référence' => $ref, 'Société' => $co, 'Contact' => $ct, 'Téléphone' => $tel, 'E-mail' => $em ?: '—', 'Wilaya' => $w ?: '—',
        'Produits demandés' => $pr, 'Message' => $msg ?: '—', 'Pièce jointe' => $file ? "Oui — à télécharger dans l'admin" : 'Non'],
    'link' => 'admin/#reqs', 'cta' => 'Voir la demande',
]);
json_out(['ok' => true, 'ref' => $ref]);
