@REM ----------------------------------------------------------------------------
@REM Sous licence de la Fondation Apache Software (ASF) sous une ou plusieurs
@REM accords de licence de contributeur. Voir le fichier NOTICE distribué avec
@REM ce travail pour des informations supplémentaires concernant la propriété
@REM des droits d'auteur. L'ASF accorde une licence à ce fichier sous la
@REM Licence Apache, Version 2.0 (la "Licence") ; vous ne pouvez pas utiliser
@REM ce fichier sauf en conformité avec la Licence. Vous pouvez obtenir une
@REM copie de la Licence à l'adresse suivante :
@REM
@REM    https://www.apache.org/licenses/LICENSE-2.0
@REM
@REM Sauf si requis par la loi applicable ou convenu par écrit, le logiciel
@REM distribué sous la Licence est distribué "TEL QUEL", SANS GARANTIE OU
@REM CONDITION D'AUCUNE SORTE, expresse ou implicite. Consultez la Licence
@REM pour les autorisations spécifiques régissant les permissions et les
@REM limitations sous la Licence.
@REM ----------------------------------------------------------------------------

@REM ----------------------------------------------------------------------------
@REM Script batch de démarrage Maven
@REM
@REM Variables d'environnement requises :
@REM JAVA_HOME - emplacement du répertoire d'installation du JDK
@REM
@REM Variables d'environnement optionnelles :
@REM M2_HOME - emplacement du répertoire d'installation de maven2
@REM MAVEN_BATCH_ECHO - défini sur 'on' pour activer l'affichage des commandes batch
@REM MAVEN_BATCH_PAUSE - défini sur 'on' pour attendre une touche avant de terminer
@REM MAVEN_OPTS - paramètres passés à la VM Java lors de l'exécution de Maven
@REM     par exemple, pour déboguer Maven lui-même, utilisez
@REM set MAVEN_OPTS=-Xdebug -Xrunjdwp:transport=dt_socket,server=y,suspend=y,address=8000
@REM MAVEN_SKIP_RC - drapeau pour désactiver le chargement des fichiers mavenrc
@REM ----------------------------------------------------------------------------

@REM Commencer toutes les lignes REM par '@' au cas où MAVEN_BATCH_ECHO est 'on'
@echo off
@REM définir le titre de la fenêtre de commande
title %0
@REM activer l'affichage en définissant MAVEN_BATCH_ECHO sur 'on'
@if "%MAVEN_BATCH_ECHO%" == "on"  echo %MAVEN_BATCH_ECHO%

@REM définir %HOME% comme équivalent de $HOME
if "%HOME%" == "" (set "HOME=%HOMEDRIVE%%HOMEPATH%")

@REM Exécuter un script défini par l'utilisateur avant celui-ci
if not "%MAVEN_SKIP_RC%" == "" goto skipRcPre
@REM vérifier le script préalable, une fois avec l'extension .bat et une fois avec .cmd
if exist "%USERPROFILE%\mavenrc_pre.bat" call "%USERPROFILE%\mavenrc_pre.bat" %*
if exist "%USERPROFILE%\mavenrc_pre.cmd" call "%USERPROFILE%\mavenrc_pre.cmd" %*
:skipRcPre

@setlocal

set ERROR_CODE=0

@REM Pour isoler les variables internes des scripts postérieurs possibles, nous utilisons un autre setlocal
@setlocal

@REM ==== DÉBUT DE LA VALIDATION ====
if not "%JAVA_HOME%" == "" goto OkJHome

echo.
echo Erreur : JAVA_HOME non trouvé dans votre environnement. >&2
echo Veuillez définir la variable JAVA_HOME dans votre environnement pour correspondre à >&2
echo l'emplacement de votre installation Java. >&2
echo.
goto error

:OkJHome
if exist "%JAVA_HOME%\bin\java.exe" goto init

echo.
echo Erreur : JAVA_HOME est défini sur un répertoire invalide. >&2
echo JAVA_HOME = "%JAVA_HOME%" >&2
echo Veuillez définir la variable JAVA_HOME dans votre environnement pour correspondre à >&2
echo l'emplacement de votre installation Java. >&2
echo.
goto error

@REM ==== FIN DE LA VALIDATION ====

:init

@REM Trouver le répertoire de base du projet, c'est-à-dire le répertoire qui contient le dossier ".mvn".
@REM Revenir au répertoire de travail actuel si non trouvé.

set MAVEN_PROJECTBASEDIR=%MAVEN_BASEDIR%
IF NOT "%MAVEN_PROJECTBASEDIR%"=="" goto endDetectBaseDir

set EXEC_DIR=%CD%
set WDIR=%EXEC_DIR%
:findBaseDir
IF EXIST "%WDIR%"\.mvn goto baseDirFound
cd ..
IF "%WDIR%"=="%CD%" goto baseDirNotFound
set WDIR=%CD%
goto findBaseDir

:baseDirFound
set MAVEN_PROJECTBASEDIR=%WDIR%
cd "%EXEC_DIR%"
goto endDetectBaseDir

:baseDirNotFound
set MAVEN_PROJECTBASEDIR=%EXEC_DIR%
cd "%EXEC_DIR%"

:endDetectBaseDir

IF NOT EXIST "%MAVEN_PROJECTBASEDIR%\.mvn\jvm.config" goto endReadAdditionalConfig

@setlocal EnableExtensions EnableDelayedExpansion
for /F "usebackq delims=" %%a in ("%MAVEN_PROJECTBASEDIR%\.mvn\jvm.config") do set JVM_CONFIG_MAVEN_PROPS=!JVM_CONFIG_MAVEN_PROPS! %%a
@endlocal & set JVM_CONFIG_MAVEN_PROPS=%JVM_CONFIG_MAVEN_PROPS%

:endReadAdditionalConfig

SET MAVEN_JAVA_EXE="%JAVA_HOME%\bin\java.exe"
set WRAPPER_JAR="%MAVEN_PROJECTBASEDIR%\.mvn\wrapper\maven-wrapper.jar"
set WRAPPER_LAUNCHER=org.apache.maven.wrapper.MavenWrapperMain

set DOWNLOAD_URL="https://repo.maven.apache.org/maven2/org/apache/maven/wrapper/maven-wrapper/3.1.0/maven-wrapper-3.1.0.jar"

FOR /F "usebackq tokens=1,2 delims==" %%A IN ("%MAVEN_PROJECTBASEDIR%\.mvn\wrapper\maven-wrapper.properties") DO (
    IF "%%A"=="wrapperUrl" SET DOWNLOAD_URL=%%B
)

@REM Extension pour permettre le téléchargement automatique du maven-wrapper.jar depuis Maven-central
@REM Cela permet d'utiliser le wrapper maven dans les projets qui interdisent l'enregistrement de données binaires.
if exist %WRAPPER_JAR% (
    if "%MVNW_VERBOSE%" == "true" (
        echo Trouvé %WRAPPER_JAR%
    )
) else (
    if not "%MVNW_REPOURL%" == "" (
        SET DOWNLOAD_URL="%MVNW_REPOURL%/org/apache/maven/wrapper/maven-wrapper/3.1.0/maven-wrapper-3.1.0.jar"
    )
    if "%MVNW_VERBOSE%" == "true" (
        echo Impossible de trouver %WRAPPER_JAR%, téléchargement en cours...
        echo Téléchargement depuis : %DOWNLOAD_URL%
    )

    powershell -Command "&{"^
		"$webclient = new-object System.Net.WebClient;"^
		"if (-not ([string]::IsNullOrEmpty('%MVNW_USERNAME%') -and [string]::IsNullOrEmpty('%MVNW_PASSWORD%'))) {"^
		"$webclient.Credentials = new-object System.Net.NetworkCredential('%MVNW_USERNAME%', '%MVNW_PASSWORD%');"^
		"}"^
		"[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12; $webclient.DownloadFile('%DOWNLOAD_URL%', '%WRAPPER_JAR%')"^
		"}"
    if "%MVNW_VERBOSE%" == "true" (
        echo Téléchargement de %WRAPPER_JAR% terminé
    )
)
@REM Fin de l'extension

@REM Fournir un moyen "standardisé" de récupérer les arguments de ligne de commande qui
@REM fonctionnera à la fois avec les exécutions Windows et non-Windows.
set MAVEN_CMD_LINE_ARGS=%*

%MAVEN_JAVA_EXE% ^
  %JVM_CONFIG_MAVEN_PROPS% ^
  %MAVEN_OPTS% ^
  %MAVEN_DEBUG_OPTS% ^
  -classpath %WRAPPER_JAR% ^
  "-Dmaven.multiModuleProjectDirectory=%MAVEN_PROJECTBASEDIR%" ^
  %WRAPPER_LAUNCHER% %MAVEN_CONFIG% %*
if ERRORLEVEL 1 goto error
goto end

:error
set ERROR_CODE=1

:end
@endlocal & set ERROR_CODE=%ERROR_CODE%

if not "%MAVEN_SKIP_RC%"=="" goto skipRcPost
@REM vérifier le script postérieur, une fois avec l'extension .bat et une fois avec .cmd
if exist "%USERPROFILE%\mavenrc_post.bat" call "%USERPROFILE%\mavenrc_post.bat"
if exist "%USERPROFILE%\mavenrc_post.cmd" call "%USERPROFILE%\mavenrc_post.cmd"
:skipRcPost

@REM mettre en pause le script si MAVEN_BATCH_PAUSE est défini sur 'on'
if "%MAVEN_BATCH_PAUSE%"=="on" pause

if "%MAVEN_TERMINATE_CMD%"=="on" exit %ERROR_CODE%

cmd /C exit /B %ERROR_CODE%
