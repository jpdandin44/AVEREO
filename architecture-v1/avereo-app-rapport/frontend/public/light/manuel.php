<?php
declare(strict_types=1);
require __DIR__ . '/guard.php';
// Le paquet de Light insère le sommaire et les illustrations à la construction.
if ($_SERVER['REQUEST_METHOD'] !== 'GET') light_reject(405);
header('Content-Type: text/html; charset=utf-8');
header("Content-Security-Policy: default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data:; base-uri 'none'; frame-ancestors 'none'; form-action 'none'");
?>
<!doctype html>
<html lang="fr">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Manuel utilisateur · Rapport Light</title>
  <link rel="stylesheet" href="manuel.css">
  <script defer src="manuel.js"></script>
</head>
<body id="debut">
  <header>
    <img src="avereo.png" width="132" height="41" alt="AVEREO">
    <?php if (light_club_logo($light) !== null): ?>
      <img src="club.php" width="123" height="36" alt="Le Club Soigner l’habitat">
    <?php endif; ?>
  </header>
  <main>
    <nav aria-label="Sommaire">
      <strong>Sommaire</strong>
      <!-- sommaire -->
    </nav>
    <article>
      <!-- manuel -->
      <a href="#debut">Retour au sommaire</a>
    </article>
  </main>
  <dialog aria-label="Illustration agrandie">
    <button type="button">Fermer</button>
    <img alt="">
  </dialog>
</body>
</html>
