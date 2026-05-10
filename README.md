# Plataforma Pretítulos

Plataforma local de estudio para el examen de pretítulo de medicina (cirugía, urología, anestesia). Lee un resumen en Markdown y arma un panel con temas, casos clínicos, repreguntas reales, flashcards, mesa de comisión y oral cronometrado de 40 minutos.

Sin dependencias externas: solo Node 18+ y un navegador.

## Uso rápido

```bash
git clone https://github.com/Joaquin-Diaz-P/plataforma-pretitulos.git
cd plataforma-pretitulos
./start.sh
```

Abrir en el navegador:

```
http://127.0.0.1:8765/plataforma-pretitulos/
```

## Modos

- **Panel**: mapa general, prioridad histórica y acceso rápido.
- **Oral 40 min**: pauta cronometrada para defender un tema completo.
- **Casos**: banco mixto de casos curados + casos automáticos por motivo de consulta.
- **Mesa**: sortea una comisión completa con cirugía, urología y anestesia.
- **Flashcards**: preguntas activas extraídas del resumen + repreguntas reales. Marcar `Bien`/`Mal` actualiza la memoria del tema.
- **Repreguntas**: banco curado de anatomía, dosis, clasificaciones y errores típicos.
- **Progreso**: registro de temas leídos/estudiados/dominados, repasos pendientes y export/import en JSON.

## Memoria de estudio

- Cada tema se puede marcar como `Pendiente`, `Leído`, `Estudiado` o `Dominado`.
- Cada flashcard marcada `Bien`/`Mal` registra el tema como repasado y calcula el próximo repaso.
- `Mal` adelanta el próximo repaso; `Dominado` lo aleja.
- El progreso se guarda en `progress.json` (en disco) y como respaldo en `localStorage` del navegador.
- En `Progreso` puedes ver pendientes, practicar el primero y exportar/importar un JSON manual del avance.

## Arquitectura

- `index.html` + `styles.css` + `app.js`: app vanilla JS, sin build step.
- `server.mjs`: servidor HTTP minimal en Node con API `/api/progress` (GET/PUT) que lee y escribe `progress.json` atómicamente.
- `start.sh`: arranca Node si está disponible; cae a un servidor estático Python como fallback (sin respaldo en archivo).
- `Resumen Claude — Pretitulos.md`: fuente de verdad. La app la parsea al cargar; cualquier edición se refleja al recargar.

## Sobre el progreso

`progress.json` está en `.gitignore` por diseño: cada usuario mantiene su propio avance. Para mover progreso entre máquinas, usa `Exportar JSON` desde el panel de `Progreso` y luego `Importar JSON` en la otra máquina.

## Licencia

Material de estudio personal compartido para uso académico.
