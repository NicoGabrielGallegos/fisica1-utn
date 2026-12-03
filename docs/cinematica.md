# Cinemática — diseño y pendientes

Notas de diseño de las simulaciones de cinemática (unidad 1). Se van actualizando a medida que se implementan.

## Idea general

Simulaciones donde se definen cuerpos con alguna combinación de datos (posición inicial y final, velocidad inicial y final, aceleración, tiempos…), el motor calcula lo que falta, y la escena y los gráficos muestran el movimiento completo. Cada cuerpo puede tener varios **tramos**, con aceleraciones distintas en cada uno.

Las tres simulaciones previstas comparten el mismo motor. La diferencia entre ellas es el escenario:

| Simulación | Escenario | Estado |
| --- | --- | --- |
| Movimiento en 1D | Una pista horizontal con regla. Varios cuerpos y gráficos x(t), v(t), a(t) por tramos. | Hecha |
| Plano vertical (vista lateral) | a_y = −g por defecto (g editable). Piso en y = 0. Tiro vertical, caída libre y tiro oblicuo. | Hecha |
| Plano xy (vista desde arriba) | Sin gravedad, aceleración vectorial libre. Se arrastra el cuerpo (posición) y la punta de la flecha (velocidad). | Pendiente |

Orden de implementación: motor → 1D → plano vertical → plano xy.

Todas tienen un reloj (play, pausa y una barra para recorrer el tiempo), la trayectoria completa en trazo tenue, el cuerpo en el instante actual y flechas de velocidad y aceleración.

## Modelo

### Tramos

- Un **tramo** es un intervalo de tiempo con **aceleración constante**. MRU es el caso a = 0, y MRUV, tiro vertical, caída libre y tiro oblicuo son todos tramos.
- Un **cuerpo** es una secuencia de tramos encadenados. La posición, la velocidad y el instante final de un tramo son los iniciales del siguiente.
- **La velocidad es siempre continua** entre tramos (no hay saltos instantáneos).
- En 2D, cada eje es un MRUV independiente, pero **todos comparten el Δt del tramo**. Ese tiempo compartido es lo que acopla los ejes: en un tiro oblicuo el Δt sale del eje y ("hasta que llega al piso") y después da el alcance en x. Por eso 1D y 2D se tratan igual: un tramo tiene 1 o 2 componentes y un único Δt.
- En la interfaz, cada tramo se define por **cómo termina**: "dura Δt", "hasta llegar a x / y" (por ejemplo, el piso), o "hasta alcanzar la velocidad v" (por ejemplo, la altura máxima con v_y = 0). Por dentro todo eso son datos del mismo modelo.

### Variables y relaciones

- Por tramo: `t0`, `tf`, `dt`.
- Por tramo y eje: `x0`, `xf`, `dx`, `v0`, `vf`, `a`. Se llaman igual en todos los ejes; la interfaz las muestra con la letra del eje (y₀, v₀y…).
- Relaciones:
  - Suma: `tf = t0 + dt` y `xf = x0 + dx`.
  - Continuidad entre tramos: `tf[i] = t0[i+1]`, `xf[i] = x0[i+1]`, `vf[i] = v0[i+1]`.
  - Bloque MRUV por tramo y eje, con las magnitudes Δx, v₀, v_f, a, Δt:
    - `v_f = v_0 + a·Δt`
    - `Δx = v_0·Δt + ½·a·Δt²`

### Cálculo de los datos faltantes por propagación

- Cada bloque MRUV tiene dos ecuaciones y cinco magnitudes: **si se conocen tres, salen las otras dos** (son 10 casos cerrados; en dos de ellos aparece una cuadrática en Δt).
- Con a = 0 alcanza con conocer una de las velocidades para conocer la otra (v_f = v_0).
- El motor repite hasta que no aparece nada nuevo:
  1. resolver las sumas y las continuidades;
  2. resolver los bloques MRUV que ya tienen tres datos;
  3. el Δt calculado en un eje queda disponible para el otro, porque es la misma variable.
- **Las cuadráticas van al final.** Un despeje que necesita una cuadrática solo se usa cuando ya no queda ningún despeje lineal posible, porque elegir una raíz es una decisión y conviene tomarla solo cuando es inevitable.
- Cada despeje es un **paso** (variable, valor, fórmula usada). La interfaz los muestra con `PasosFormula`, igual que en las simulaciones de fluidos.
- La lógica es TS puro en `src/lib/cinematica/` (sin React), con tests en Vitest. El dibujo va en `src/components/escena/`.

### Raíces de la cuadrática

- Cuando se busca Δt a partir de una posición (por ejemplo, "hasta que y = 15 m"), puede haber dos instantes válidos: al subir y al bajar.
- Por defecto se elige el **menor Δt estrictamente positivo**. Así, "lanzar hacia arriba y volver al piso" da el instante de llegada y no Δt = 0.
- Cada tramo puede elegir otra raíz (`raiz`: índice entre las raíces válidas, ordenadas de menor a mayor). El paso guarda todas las raíces válidas para que la interfaz ofrezca el cambio.
- **Redondeo:** las sumas y restas del motor (`Δx = x_f − x_0`, `Δt = t_f − t_0`…) dan exactamente 0 cuando el resultado es solo ruido de operandos que se cancelan (0.3 − 0.1 − 0.2 ≈ 5·10⁻¹⁷). Si no, "volver a la misma altura" daría un Δt espurio de ~10⁻¹⁸ en vez del instante de llegada. Las raíces de la cuadrática no se redondean: una raíz de 10⁻⁸ junto a otra de 10⁸ es legítima.

### Diagnóstico

- **Faltan datos:** al terminar la propagación, se listan las variables que quedaron sin valor (qué tramo, qué eje, qué magnitud).
- **Datos contradictorios:** si en una relación ya se conocen todas las variables y no se cumple (con una tolerancia relativa de 10⁻⁶), se informa qué relación falla. Esto pasa cuando el problema está sobredeterminado. La relación informada es donde la contradicción salió a la luz, y depende del orden de propagación: no necesariamente es el dato "culpable". Por ejemplo, si el tramo 2 dice empezar en un lugar distinto de donde termina el tramo 1, puede fallar la suma `xf = x0 + Δx` del tramo 1 en vez de la continuidad.
- **Sin solución:** el cuerpo nunca llega a la posición pedida (discriminante negativo, o solo raíces negativas), o el tiempo daría negativo.

## Simulación en 1D

- **Notación por instantes.** Los extremos de los tramos son instantes numerados, como en los libros: el tramo k va del instante k − 1 al k. Así, x₁ es a la vez "donde termina el tramo 1" y "donde empieza el tramo 2", y la continuidad no necesita notación propia. Con un solo tramo, los instantes son 0 y f. Las magnitudes propias de cada tramo (a, Δt, Δx) llevan el número del tramo (`src/lib/cinematica/notacion.ts`).
- **Planilla de datos** (`src/lib/cinematica/planilla.ts`). Cada cuerpo tiene una fila "Inicio" (t₀, x₀, v₀) y una fila por tramo con su a, Δt, Δx y el instante donde termina (t, x, v). Cada variable del motor aparece una sola vez, así que la continuidad no se puede contradecir desde la interfaz.
- **Candados.** Cada celda es un dato (candado cerrado, editable) o la calcula el motor (candado abierto; muestra "?" si no se puede calcular). Al cerrar un candado, la celda toma el valor calculado, así que no aparece una contradicción hasta que se lo cambia.
- **Conteo de datos.** En 1D hacen falta 3 + 2·(cantidad de tramos) datos. La planilla muestra cuántos hay fijados; es solo una guía, porque los datos pueden estar mal repartidos (de más en un tramo y de menos en otro), y los mensajes de diagnóstico dicen qué pasa.
- **Pasos.** Cada valor calculado se muestra en una línea: fórmula, valores reemplazados (SI) y resultado (`src/lib/cinematica/pasos.ts`). Las fórmulas son plantillas con marcadores (`@v0`, `@dt`…) que se reemplazan por el símbolo o por el valor. Los pasos de continuidad no se muestran: con la notación por instantes son el mismo símbolo.
- **Raíces.** Si el Δt de un tramo sale de una cuadrática con dos raíces válidas, la planilla ofrece elegir entre ambas.
- **Escena.** Un carril por cuerpo sobre la pista (`Escena` con `soloEjeX`: sin regla vertical). Cada carril muestra el rango recorrido en trazo tenue, marcas en las posiciones de cada instante y el cuerpo en el instante del reloj, con flechas de velocidad (verde) y aceleración (roja). Las flechas usan la misma escala para todos los cuerpos. Si x₀ es un dato, el punto hueco de inicio se arrastra.
- **Gráficos.** x(t), v(t) y a(t), con una curva por cuerpo armada por tramos (así a(t) salta en vez de inclinarse), líneas guía en los cambios de tramo y una marca del instante del reloj (`FunctionChart` con `series`, `guias` e `instante`).

## Plano vertical

- **Misma planilla, dos ejes** (`src/lib/cinematica/planilla.ts`). Los campos llevan el eje en el nombre: `x`, `y`, `vx`, `vy` por instante y `dt`, `dx`, `dy`, `ax`, `ay` por tramo. La simulación 1D usa solo los de x. En el plano, cada tramo ocupa dos filas alineadas por columna (Δt / t, Δx / x, Δy / y, a_x / v_x, a_y / v_y), así cada columna junta una magnitud con su variación o su ritmo de cambio.
- **Conteo de datos.** Hacen falta 1 + 2·(ejes) datos para el inicio y 1 + (ejes) por tramo: en el plano, 5 + 3 por tramo. El Δt es uno solo para los dos ejes.
- **Gravedad.** Se elige g entre la de la Tierra (9,8 · 9,81 · 10 m/s²), la Luna, Marte, Venus y Júpiter, o se escribe un valor personalizado. Los tramos nuevos y los ejemplos arrancan con a_x = 0 y a_y = −g como datos, pero se pueden cambiar (un cohete con empuje). Al cambiar g se actualizan las a_y que valían −g; las demás quedan como están. g forma parte del historial de deshacer.
- **Piso.** Se dibuja en y = 0 pero no detiene al cuerpo: el final de cada tramo lo deciden los datos (por ejemplo, y = 0 en el último tramo). Si la trayectoria pasa por debajo del piso, se avisa debajo de la planilla.
- **Escena.** Vista de costado con las dos reglas. Cada cuerpo muestra su trayectoria completa en trazo tenue y la parte recorrida más marcada, los puntos donde cambia de tramo (t₀, t₁…), y las flechas de velocidad (con sus componentes punteadas, si se activan) y de aceleración. Qué flechas se ven se elige por cuerpo, en su panel. Si x₀ e y₀ son datos, el punto de inicio se arrastra; si v₀ₓ y v₀ᵧ son datos, también se arrastra la punta de la flecha de lanzamiento, que muestra el módulo y el ángulo. Con las componentes visibles, las de v₀ se arrastran cada una sobre su eje (la que sea un dato). El cuerpo también se arrastra: mueve todo el movimiento (su punto de inicio), así el inicio se puede mover aunque el cuerpo esté encima. Al arrastrar cualquiera de estas cosas, la cámara deja de seguir al movimiento (como si se la hubiera movido a mano); si no, contra un borde la cámara perseguiría a la trayectoria mientras la trayectoria persigue al mouse. Los valores arrastrados se redondean a 1/20 del paso de la grilla visible.
- **Paneles laterales.** El panel de la escena tiene tres estados: el general (cuerpos, ejemplos, gravedad y unidades), el de un cuerpo y el de su recorrido. No hay planilla debajo de la escena: los datos se editan solo en el panel de cada cuerpo. Tocar un cuerpo (o agarrar cualquier cosa suya) abre el panel del cuerpo, que también se abre desde la lista de cuerpos. Ahí se ven sus datos, uno por fila: el inicio y cada tramo plegable, con los datos del tramo y los del instante en que termina. Cada dato tiene su candado. El panel también muestra los mensajes del motor (faltan datos, datos incompatibles, trayectoria bajo el piso), cuántos datos hay fijados de los necesarios, los botones para agregar y quitar tramos y las casillas para mostrar la velocidad actual, la inicial, las componentes y la aceleración. Tocar la trayectoria (tiene un borde invisible más ancho para que sea fácil de tocar) abre el panel del recorrido. Ese panel muestra la duración, los desplazamientos y la altura máxima. Sigue una casilla para los máximos y mínimos locales de altura, donde la velocidad vertical cambia de signo, sin contar los extremos del movimiento (`Movimiento.extremosLocales`). Se listan siempre en el panel. En la escena aparecen, si se marca la casilla, solo como puntos, para no llenarla de texto: las líneas punteadas y las coordenadas se ven al pasar el mouse por encima. Por último hay una tarjeta por instante: inicio, fin de cada tramo y final. Cada tarjeta trae t, (x; y), |v| y su ángulo, un botón para llevar el reloj a ese instante y una casilla para marcarlo en la escena, con líneas punteadas al piso y a la regla izquierda y sus coordenadas siempre visibles. Lo que está abierto se resalta en la escena en violeta, como la selección en las escenas de hidrostática: un anillo alrededor del cuerpo, o un halo alrededor de la trayectoria. Esc, la flecha del encabezado o un toque en el fondo vuelven al panel general. Lo que se muestra no entra en el historial de deshacer (es cómo se mira, no el problema), y se reinicia al cargar un ejemplo.
- **Ruido de redondeo.** Un cuerpo que vuelve a la altura de partida termina en y ≈ −1,4·10⁻¹⁴: los valores que se muestran en paneles y rótulos pasan por `sinRuido` (|v| < 10⁻⁹ → 0). Los cálculos usan el valor exacto.
- **Orden de dibujo.** Por capas, para todos los cuerpos a la vez: trayectorias, punto de inicio, flecha de lanzamiento, aceleración, velocidad (y sus componentes) encima de la aceleración, los cuerpos encima de todas las flechas, y por último las manijas.
- **Flechas de velocidad a escala.** Están en las mismas unidades que las reglas: la flecha termina donde estaría el cuerpo 1 s después si siguiera con esa velocidad (1 m/s ↔ 1 m, siempre en SI, aunque se muestren otras unidades). Así crecen y se achican con el zoom, y la punta de la flecha se lee directo en las reglas: si sale del origen y termina en (10, 20), v₀ = (10, 20) m/s. Puede quedar fuera de la vista; no se reescala para que entre. La flecha de aceleración también está a escala, con la misma regla: mide a·(1 s)², es decir, lo que cambia la velocidad en 1 s (1 m/s² ↔ 1 m). Con g = 9,8 m/s², mide 9,8 m en las reglas.
- **Gráficos.** x, y, v_x, v_y, a_x y a_y en función del tiempo, en dos columnas (eje x a la izquierda, eje y a la derecha).
- **Código compartido con 1D:** la lista de cuerpos, el reloj, la caja de datos con los mensajes del motor y la caja de cálculo (`src/pages/simulations/cinematica/`).

## Pendientes y a futuro

- **Resolvedor numérico para incógnitas solapadas.** La propagación no resuelve los problemas donde las incógnitas quedan acopladas entre bloques: ningún bloque tiene tres datos por sí solo, pero el sistema completo sí está determinado. Ejemplos:
  - Dos tramos de los que se conoce el tiempo total y la distancia total, y hay que hallar cuándo cambió la aceleración.
  - El encuentro entre dos cuerpos (la condición "mismo lugar en el mismo instante" relaciona variables de cuerpos distintos).

  La idea es usarlo como respaldo cuando la propagación se traba: plantear las relaciones que quedaron con incógnitas como un sistema de ecuaciones y resolverlo numéricamente (por ejemplo, con Newton-Raphson). Las relaciones ya están modeladas de forma genérica, así que el resolvedor puede trabajar sobre la misma lista.
- **Saltos de velocidad entre tramos** (rebotes, choques): por ahora la velocidad es siempre continua.
- **Problemas de encuentro** entre cuerpos: se encaran una vez que el motor y los gráficos funcionen bien con un solo cuerpo y varios tramos.
- Las calculadoras actuales de MRU, MRUV, tiro y encuentro podrían usar este motor más adelante.
- Elegir la unidad de las reglas de la escena y de los gráficos (hoy la escena elige sola entre mm, cm, m y km según el zoom, y las flechas de velocidad son siempre 1 m/s ↔ 1 m).
- En el plano vertical, cargar la velocidad inicial como módulo y ángulo (hoy se cargan las componentes, o se arrastra la flecha).
