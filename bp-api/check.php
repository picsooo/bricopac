<?php
// Diagnostic d'installation (sans informations sensibles)
header('Content-Type: text/plain; charset=utf-8');
$c = require __DIR__ . '/config.php';
$ok = fn($b) => $b ? 'OK' : 'NON';
echo "PHP " . PHP_VERSION . "\n";
echo "Base choisie : {$c['driver']}\n";
echo "PDO SQLite : " . $ok(extension_loaded('pdo_sqlite')) . "\n";
echo "PDO MySQL : " . $ok(extension_loaded('pdo_mysql')) . "\n";
echo "GD (images WEBP) : " . $ok(function_exists('imagewebp')) . "\n";
echo "Dossier data inscriptible : " . $ok(is_writable(__DIR__ . '/data')) . "\n";
echo "Dossier uploads inscriptible : " . $ok(is_writable(dirname(__DIR__) . '/uploads')) . "\n";
try { require __DIR__ . '/lib.php'; db(); echo "Connexion base : OK\n"; } catch (Throwable $e) { echo "Connexion base : ERREUR (" . get_class($e) . ")\n"; }
