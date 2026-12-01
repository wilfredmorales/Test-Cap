# Test-Cap — instrucciones para Claude

## Mapa del código
- Antes de buscar en el código, lee `MAPA.md`: la tabla **Dónde tocar** dice qué archivo y qué función tocar.
- Antes de cambiar una función, mira en el inventario quién la usa (`← usada por`).
- Después de cambiar algo, ejecuta `npm run impacto` y prueba todo lo que salga en "Puede afectar a". Cítalo en el resumen.
- El inventario de `MAPA.md` se actualiza solo (vigía `npm run vigilar`, que VScode arranca al abrir la carpeta; hooks de `.claude/settings.json`, `.githooks/pre-commit` y GitHub Actions). No lo edites a mano.
- Si algo cambia de sitio, actualiza a mano la tabla **Dónde tocar** en el mismo commit.
- Si un hook avisa de que el mapa no se pudo actualizar, arréglalo antes de seguir (`npm run mapa` muestra el error).
- Las funciones marcadas "nadie la usa" no se borran sin preguntar a Wilfred y sin revisar la sección de llamadas dinámicas.

## Reglas
- Nunca escribir en `main`: rama + pull request.
- Estado de seguridad en `SEGURIDAD.md` (lo actualiza la skill `laboratorio-movil`).
