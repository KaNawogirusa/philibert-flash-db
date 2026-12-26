# PhilibertDB — Flash Sales Tracker

Recopilador e historial semanal estilo SteamDB para las **Flash Sales** de [Philibert](https://www.philibertnet.com/en/flash-sales) (actualizadas cada martes).

## Estructura

- `index.html`, `styles.css`, `app.js`: Interfaz web estilo SteamDB con:
  - **Ofertas de la Semana**: tabla filtrable y ordenable por precio, `% descuento`, mejor descuento histórico y apariciones.
  - **Matriz Histórica**: tabla de juegos × cada martes con mapa de calor de `%` de descuento.
  - **Archivo de Semanas**: resumen de cada martes registrado.
  - **Detalle por juego**: modal con gráfico SVG de evolución del `%` de descuento e historial completo.
  - **Exportar CSV**: descarga todo el historial recopilado.
- `scripts/scrape.php`: Scraper que recorre todas las páginas de `/en/flash-sales` y actualiza `data/flash_sales.json` y `data/db.js`.
- `scripts/update.ps1`: Script PowerShell para actualizar manualmente los datos.
- `scripts/register_tuesday_task.ps1`: Registra una tarea programada en Windows para ejecutar la actualización automáticamente todos los martes.
- `.github/workflows/weekly-scrape.yml`: Publica la web en GitHub Pages y actualiza los datos cada martes.

## Uso rápido

1. **Ver la página**: Abre `index.html` directamente en tu navegador (funciona sin servidor gracias a `data/db.js`), o levanta un servidor local:
   ```powershell
   php -S localhost:8080
   ```
2. **Actualizar los martes**:
   ```powershell
   .\scripts\update.ps1
   ```
3. **Automatizar todos los martes en Windows**:
   ```powershell
   .\scripts\register_tuesday_task.ps1
   ```

## Publicar gratis con GitHub Pages

1. Crea un repositorio público en GitHub llamado `philibert-flash-db` y deja que GitHub lo cree vacío (sin README ni archivos iniciales).
2. En PowerShell, desde esta carpeta, ejecuta estos comandos sustituyendo `TU_USUARIO` por tu nombre de usuario de GitHub:
   ```powershell
   git init -b main
   git add .
   git commit -m "Publicar PhilibertDB"
   git remote add origin https://github.com/TU_USUARIO/philibert-flash-db.git
   git push -u origin main
   ```
3. En GitHub, abre **Settings → Pages** y selecciona **GitHub Actions** como origen de publicación.
4. Abre **Actions → Weekly Philibert Flash Sales Scrape**, pulsa **Run workflow** y espera a que terminen los trabajos de scrape y publicación. La URL aparecerá en **Settings → Pages**.

El workflow también se ejecuta al subir cambios a `main` y cada martes a las 11:30 UTC. En esa ejecución semanal actualiza el historial y vuelve a publicar la web. GitHub Actions debe estar habilitado para el repositorio.
