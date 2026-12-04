<?php
// Suivi de commande (numéro + téléphone)
require __DIR__ . '/lib.php';
$num = strtoupper(trim((string)($_GET['n'] ?? '')));
$tel = norm_tel((string)($_GET['t'] ?? ''));
if ($num === '' || $tel === '') json_out(['ok' => true, 'order' => null]);
$st = db()->prepare('SELECT num,tel,pay,paid,status,total FROM bp_orders WHERE num=? AND tel=?');
$st->execute([$num, $tel]);
$o = $st->fetch();
if (!$o) { usleep(300000); json_out(['ok' => true, 'order' => null]); }
// étapes du site : 0 reçue, 1 confirmée, 2 préparation, 3 expédiée, 4 livrée
$steps = ['new' => 0, 'confirmed' => 1, 'preparing' => 2, 'shipped' => 3, 'delivered' => 5, 'cancelled' => -1];
$step = $steps[$o['status']] ?? 0;
json_out(['ok' => true, 'order' => ['num' => $o['num'], 'tel' => $o['tel'], 'pay' => $o['pay'], 'step' => $step + 1 > 5 ? 5 : $step + 1, 'total' => (int)$o['total'], 'cancelled' => $o['status'] === 'cancelled', 'paid' => (bool)$o['paid']]]);
