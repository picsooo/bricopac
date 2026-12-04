<?php
// ================= CONFIGURATION BRICOPAC (Webminds Admin) =================
// Base de données : 'sqlite' (aucune configuration, un simple fichier)
// ou 'mysql' (remplir les 4 lignes MySQL ci-dessous, ex. chez Octenium / InfinityFree).
return [
    'driver'      => 'sqlite',
    'sqlite_file' => __DIR__ . '/data/.ht.bricopac.sqlite',

    'mysql_host'  => 'localhost',
    'mysql_db'    => '',
    'mysql_user'  => '',
    'mysql_pass'  => '',

    // Compte administrateur créé au premier lancement (à changer ensuite dans Réglages)
    'admin_user'  => 'admin',
    'admin_pass'  => 'Bricopac@2026',
];
