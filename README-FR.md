# Coche — projet Android natif compilable

Ce projet remplace l'APK assemblée manuellement qui provoquait l'erreur d'analyse. Il utilise le plugin Android Gradle officiel et une compilation Android standard.

## Générer l'APK avec GitHub Actions (sans installer Android Studio)

1. Crée un dépôt GitHub vide nommé `Coche`.
2. Envoie **tout le contenu** de ce dossier dans le dépôt (y compris `.github/workflows/build-apk.yml`).
3. Ouvre l'onglet **Actions** du dépôt.
4. Sélectionne **Build Coche APK**, puis **Run workflow** (ou attends la fin du premier push).
5. Ouvre l'exécution terminée et récupère l'artefact **Coche-debug-apk**.
6. Décompresse l'artefact : `app-debug.apk` est l'APK installable.

La compilation est effectuée sur un runner GitHub avec Android SDK officiel. L'APK de débogage est signée automatiquement par Gradle.

## Configuration
- Application ID : `com.noctulix.coche`
- Minimum Android : 6.0 (API 23)
- Compile SDK : 35
- Version : 1.0.1
- Fonctionnement hors ligne ; interface HTML/CSS/JS embarquée dans l'application.
