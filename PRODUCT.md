# Product

## Register

product

## Users

Personal de sala de un restaurante chico: meseros y el dueno que tambien
atiende. El contexto de uso es el peor posible para una interfaz — de pie,
apurado, con una mano ocupada llevando platos, con ruido, con un cliente
esperando enfrente y a veces con el telefono a medio bolsillo.

El trabajo que vienen a hacer es uno solo y se repite decenas de veces por
turno: **convertir lo que acaba de decir un cliente en una venta registrada**.
Todo lo demas (mantener el catalogo, revisar como va el dia) es secundario y
ocurre en los ratos muertos.

## Product Purpose

RestoVentas registra las ventas del dia y deja que el pedido se cargue
**dictandolo en lenguaje natural**: "dos hamburguesas y una cola" se convierte
en items del carrito sin tocar la pantalla mas que para confirmar.

Existe porque el punto de friccion real de un POS chico no es el calculo, es la
carga: buscar cada producto en una lista mientras el cliente sigue hablando.

Exito = el pedido entra mas rapido dictandolo que tocandolo, y el mesero confia
lo suficiente en el resultado como para no revisar item por item.

## Brand Personality

**Rapida, legible, sin ceremonia.**

Es una herramienta de trabajo, no una vidriera. La voz es directa y en
presente: "Registrar venta", "No reconoci productos". Nada de simpatia
performativa ni de textos que celebren lo que la app acaba de hacer. Cuando
algo sale mal, el mensaje dice que paso y que hacer, en ese orden.

La unica nota de personalidad deliberada es el naranja de marca, y aparece solo
donde hay una accion o un estado: nunca como decoracion.

## Anti-references

- **Scaffold generico con un acento de color encima.** Si la pantalla se puede
  confundir con la plantilla por defecto de cualquier framework, no hubo
  decisiones.
- **Coreografia de carga.** Nada de secuencias de entrada al abrir una
  pestana ni transiciones que haya que esperar. La animacion comunica un
  estado o no existe.
- **Estetica "restaurante elegante".** Nada de serifas de carta, texturas de
  madera, dorados ni fotografia de comida. Eso es el local; esto es la caja.
- **Densidad de dashboard corporativo.** Nada de tablas apretadas, KPIs
  diminutos ni filas de 32pt. Se opera con el pulgar y sin mirar fijo.

## Design Principles

1. **La velocidad es la funcionalidad.** Cada tap de mas es un segundo delante
   de un cliente que espera. Confirmar exitos con un toast y no con un dialogo
   que hay que cerrar no es un detalle estetico: es el producto.
2. **Frenar solo ante lo irreversible.** Los dialogos modales se reservan para
   lo destructivo (eliminar un producto, vaciar el carrito, cerrar sesion).
   Todo lo demas informa sin bloquear.
3. **El estado se dice, no se insinua.** Nada depende solo del color: lo
   inactivo lleva su etiqueta, los errores llevan icono, las cantidades se
   leen en cifras de ancho fijo.
4. **El servidor tiene la ultima palabra sobre el dinero.** El total en
   pantalla es referencial y esta puesto para que el mesero se oriente; el
   monto que se guarda lo recalcula el backend. La UI nunca debe sugerir que
   ella es la fuente de verdad del importe.
5. **La IA propone, el carrito dispone.** Lo que devuelve el modelo entra al
   carrito visible y editable, nunca directo a una venta. Un pedido mal
   entendido tiene que costar un tap arreglarlo, no una venta mal registrada.

## Accessibility & Inclusion

- **WCAG 2.1 AA como piso, verificado en CI local.** Todos los pares
  texto/fondo del tema estan afirmados en `src/theme.test.ts`; un color nuevo
  por debajo del umbral rompe el check antes de llegar al telefono.
- **Areas tactiles de 48pt** en todo control (minimo de Apple y de Material a
  la vez). Lo que se dibuja mas chico compensa con `hitSlop`.
- **El color nunca es el unico canal.** Estados e informacion llevan siempre
  texto o icono ademas del color, lo que cubre daltonismo y tambien el caso
  mucho mas comun de mirar la pantalla al sol.
- **Movimiento reducido respetado** (`useReduceMotion`): el pulso de los
  skeletons y la entrada del toast se desactivan sin ocultar contenido.
- **Lectores de pantalla:** los bloques de carga se ocultan del arbol de
  accesibilidad, el toast se anuncia sin robar el foco, y todo boton de solo
  icono lleva `accessibilityLabel`.
