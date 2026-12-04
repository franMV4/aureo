# Aureo

Plan del día para operar oro (XAU/USD) con el resto de mercados como contexto. Cloudflare Worker + D1, sin framework, datos gratuitos. Motor de datos heredado de MarketDesk.

| Página | Qué hace |
|---|---|
| Hoy | El parte del día en palabras, mapa de la sesión (dónde puede estar el precio hasta el cierre y qué niveles se tocan), los dos caminos, tu plan con las cuentas al momento, balanza de 6 factores, quién lo mueve, riesgo, datos y titulares |
| Oro | 10 capítulos: técnico, la sesión (horas, ruptura de niveles, rango de Asia), quién lo mueve, proyección, precedentes (días parecidos desde 2001), volatilidad, riesgo (grandes caídas, VaR/ES), posición, macro y relaciones |
| Mercados | Mapa de calor por periodos, momentum frente a volatilidad, correlaciones; buscador de cualquier ticker |
| `/a/TICKER` | Ficha de cualquier activo de Yahoo (acciones, cripto, futuros) |
| Agenda | Semana en hora de Madrid con lo que suele mover el oro cada dato |
| Diario | Tus planes, acierto por sesgo y por día de la semana |
| Método | Cómo se calcula todo y el backtest de cada factor |

## Arrancar en local

```bash
npm install
npm run dev        # http://localhost:8788 (usa la base local ya copiada de MarketDesk)
npm test           # 39 tests
npm run factors    # backtest de los factores (1 min); repítelo de vez en cuando
npm run studies    # estudios de la sesión y prueba de los precedentes; cada mes o dos
npm run repair     # reescribe las velas diarias mal fechadas de antes de diciembre de 2026 (una vez por base)
node scripts/check-sources.mjs   # qué fuentes responden
```

`.dev.vars`: `WRITE_OPEN=1` (escribir el diario sin Access) y `FRED_KEY`. Las tareas se lanzan a mano con `curl -X POST "localhost:8788/api/admin/run?job=all"`. Un ticker nuevo en `config.js` carga su histórico solo en la siguiente pasada.

## Desplegar

```bash
npx wrangler d1 create lingote             # pega el database_id en wrangler.toml
npx wrangler d1 execute DB --remote --file schema.sql
npm run backfill -- --remote               # ~130.000 filas; el plan gratuito escribe 100.000 al día
npm run factors -- --remote
npm run studies -- --remote
npx wrangler secret put FRED_KEY
npm run deploy
```

Después, Cloudflare Access con tu email: sin él no se puede guardar el plan ni el diario.

## Dónde está cada cosa

- `public/`: `app.js` (piezas comunes, Mercados, ficha, Agenda, Diario y Método), `hoy.js`, `oro.js`, `styles.css` y lightweight-charts en local. El sistema visual está en [DESIGN.md](DESIGN.md).
- `pages.js` y `modules.js`: datos de cada página. Si cambia su forma, sube `MOD_V` en `worker.js`.
- `levels.js`, `factors.js`, `quant.js`, `vq.js`: niveles y escenarios, balanza, volatilidad y reparto del movimiento.
- `studies.js`, `precedents.js`, `parte.js`: estudios por horas, días parecidos y el texto del parte.

## Límites

- Velas del futuro GC; los niveles de Hoy se pasan a contado restando la base del momento.
- Yahoo no es oficial y algunos mercados llegan con 15 min de retraso.
- GARCH y HMM se ajustan en el Worker y se cachean 6 h; en el plan gratuito (10 ms de CPU) puede hacer falta moverlos a un script.
- No es asesoramiento financiero.
