# Plataforma Pretitulos

Plataforma local de estudio para el examen de pretitulo de medicina (cirugia, urologia, anestesia). Lee `Resumen Claude — Pretitulos.md` y arma un panel con temas, casos, repreguntas reales, flashcards, mesa de comision y oral cronometrado de 40 minutos.

Sin dependencias externas: solo Node 18+ y un navegador.

## Abrir

Desde esta carpeta:

```bash
git clone https://github.com/Joaquin-Diaz-P/plataforma-pretitulos.git
cd plataforma-pretitulos
./start.sh
```

Luego abrir:

```text
http://127.0.0.1:8765/plataforma-pretitulos/
```

## Modos

- **Panel**: mapa general, prioridad historica y acceso rapido.
- **Mesa**: sortea una comision completa con cirugia, urologia y anestesia.
- **Casos**: banco de casos curados + casos automaticos por cada motivo.
- **Oral 40 min**: pauta cronometrada para defender un tema completo.
- **Flashcards**: preguntas activas del resumen y repreguntas reales. Marcar una card como Bien/Mal actualiza tambien la memoria del tema.
- **Repreguntas**: banco curado de anatomia, dosis, clasificaciones y errores.
- **Progreso**: registro local de temas leidos/estudiados/dominados, flashcards, repasos pendientes y respaldo/importacion JSON.

## Flujo de estudio rapido

- **Tema al azar** y **Card al azar** priorizan material no dominado.
- En un tema, los links internos tienen boton de vista lateral para comparar dos temas.
- El divisor entre tema principal y vista lateral se puede arrastrar para dar mas ancho al panel que estes leyendo.

## Memoria de estudio

- En cada tema puedes marcar `Pendiente`, `Leido`, `Estudiado` o `Dominado`.
- Cada flashcard marcada `Bien` o `Mal` registra el tema como repasado y calcula el proximo repaso.
- Los repasos se vencen antes si marcas `Mal`; `Dominado` deja un intervalo mas largo.
- Si abres con `./start.sh`, el progreso se guarda en `progress.json` dentro de esta carpeta y tambien queda respaldado en el navegador.
- En `Progreso` puedes ver pendientes, practicar el primero y exportar/importar un respaldo manual del avance.

## Archivo de progreso

La app usa dos capas:

- `progress.json`: respaldo principal en disco, creado automaticamente por el servidor local.
- `localStorage`: respaldo secundario del navegador, usado si abres la app con un servidor estatico o si el archivo no esta disponible.

Si cambias de navegador o se borran datos del sitio, abrir con `./start.sh` permite recuperar el avance desde `progress.json`.

La app lee el Markdown fuente al cargar, por lo que si se actualiza el resumen, la plataforma absorbe los cambios al recargar.

## Arquitectura

- `index.html`, `styles.css`, `app.js`: app vanilla JS, sin build step.
- `server.mjs`: servidor HTTP minimal en Node con API `/api/progress` para leer y escribir `progress.json`.
- `start.sh`: arranca Node si esta disponible; cae a servidor estatico Python como fallback.
- `Resumen Claude — Pretitulos.md`: fuente de verdad del temario.
