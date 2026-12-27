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
- `.github/workflows/weekly-scrape.yml`: Workflow opcional si decides subir el proyecto a GitHub Pages para que se actualice solo cada martes en la nube.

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
