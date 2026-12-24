# Coche

Coche est une application Android native de check-lists, entièrement en français. L'interface est construite avec Kotlin et Jetpack Compose ; les données sont conservées localement dans une base Room, sans compte ni connexion Internet.

## Fonctionnalités

- Plusieurs listes avec description et couleur personnalisable.
- Création, modification, suppression et archivage des listes.
- Tâches avec notes, échéance et priorité ; cocher/décocher et réordonner.
- Recherche, filtres Toutes / À faire / Terminées et progression.
- Statistiques, thème clair/sombre et sauvegarde locale automatique.
- Confirmations avant les suppressions.

## Compiler

La compilation officielle est effectuée par GitHub Actions sur chaque push vers `main` et à la demande depuis l'onglet **Actions**. Le workflow utilise Android Gradle Plugin et génère un APK debug signé par Android Gradle Plugin, puis le publie comme artefact `Coche-debug-apk`.

Pour compiler localement avec JDK 17 et Gradle 8.11.1 :

```bash
gradle --no-daemon assembleDebug testDebugUnitTest
```

L'APK debug se trouve dans `app/build/outputs/apk/debug/app-debug.apk`.

- Application ID : `com.noctulix.coche`
- Minimum Android : API 23 (Android 6.0)
- Compile / Target SDK : 35
- Stockage : Room (SQLite), sur l'appareil
- Aucun accès réseau requis

Les anciens fichiers HTML présents à la racine sont conservés comme historique ; ils ne sont plus utilisés par l'application native.
