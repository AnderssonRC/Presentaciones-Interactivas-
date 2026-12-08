/* canvas.jsx — Lienzo libre para plantillas de contenido.
   - ANIMS: catálogo de 12 animaciones (clases CSS en styles.css).
   - FONTS: tipografías disponibles para el texto.
   - migrarContenido(): convierte plantillas viejas (titulo/texto/imagen) al modelo de elementos.
   - nuevoElemento(): crea elementos con tamaño/posición por defecto.
   - CanvasElemento: renderiza un elemento (texto/imagen/video), con animación.
   - LienzoLibre: pinta el fondo + todos los elementos. En modo editable permite
     arrastrar, redimensionar y seleccionar; en presentación solo muestra y anima.
   El lienzo trabaja siempre en coordenadas 1920x1080 (las mismas del .slide). */

/* ---- 12 animaciones (cada una mapea a una clase .anim-* en styles.css) ---- */
const ANIMS = [
  { id: 'none',     nombre: 'Sin animación' },
  { id: 'fade',     nombre: 'Aparecer' },
  { id: 'slideUp',  nombre: 'Subir' },
  { id: 'slideDown',nombre: 'Bajar' },
  { id: 'slideLeft',nombre: 'Entrar ←' },
  { id: 'slideRight',nombre: 'Entrar →' },
  { id: 'zoomIn',   nombre: 'Agrandar' },
  { id: 'zoomOut',  nombre: 'Reducir' },
  { id: 'pop',      nombre: 'Rebote' },
  { id: 'flip',     nombre: 'Voltear' },
  { id: 'rotate',   nombre: 'Girar' },
  { id: 'pulse',    nombre: 'Latido (continuo)' },
  { id: 'shake',    nombre: 'Vibrar (continuo)' },
  { id: 'colorShift',nombre: 'Cambio de color (continuo)' },
];

const FONTS = [
  { id: "'Sora', sans-serif",          nombre: 'Sora' },
  { id: "'Outfit', sans-serif",        nombre: 'Outfit' },
  { id: "'Space Grotesk', sans-serif", nombre: 'Space Grotesk' },
  { id: 'Georgia, serif',              nombre: 'Georgia' },
  { id: "'Courier New', monospace",    nombre: 'Monoespaciada' },
];

const COLORES_TEXTO = ['#0B0F0C', '#FFFFFF', '#F53711', '#11F555', '#116CF5', '#F5C211', '#9B30FF'];

/* Tamaños de texto predefinidos para el menú desplegable */
const TAMANOS = [24, 32, 40, 48, 56, 64, 80, 96, 104, 120, 140, 160, 200];

function animClase(id) {
  return id && id !== 'none' ? 'anim-' + id : '';
}

// Limita un valor de posición/tamaño entre [min, max]. Si max < min (p. ej.
// un elemento ya más ancho que el propio lienzo), se queda en min: nunca deja
// que la caja "crezca" más allá de lo que permite el otro campo. La usan
// tanto el arrastre/redimensionado de abajo como el panel "Posición y
// tamaño" del editor (editor.jsx), para que ningún elemento quede fuera del
// lienzo de 1920×1080.
function clampPos(v, min, max) {
  return Math.min(Math.max(v, min), Math.max(min, max));
}

// El valor de un elemento de texto es HTML (soporta <span style="color:…">
// para colorear solo una parte, ver LienzoToolbar en editor.jsx). Los campos
// viejos `slide.titulo`/`slide.texto` (de antes de que existiera el modelo de
// elementos) son texto plano, así que se escapan al migrarlos para que no se
// interpreten por accidente como etiquetas.
function escapeHtml(s) {
  return String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

/* Migra una plantilla de contenido al modelo de elementos libres.
   Si ya trae `elementos`, la devuelve tal cual (no destruye trabajo previo). */
function migrarContenido(slide) {
  if (Array.isArray(slide.elementos)) return slide;
  const elementos = [];
  if (slide.titulo) {
    elementos.push({
      id: AIP.uid(), tipo: 'texto', valor: escapeHtml(slide.titulo),
      x: 130, y: 150, w: 1100, h: 220,
      color: '#0B0F0C', font: "'Sora', sans-serif", size: 104, peso: 800, align: 'left',
      anim: 'slideUp', orden: 0,
    });
  }
  if (slide.texto) {
    elementos.push({
      id: AIP.uid(), tipo: 'texto', valor: escapeHtml(slide.texto),
      x: 130, y: 430, w: 1100, h: 320,
      color: '#2B312B', font: "'Outfit', sans-serif", size: 46, peso: 500, align: 'left',
      anim: 'fade', orden: 1,
    });
  }
  if (slide.imagen && slide.imagen.valor) {
    elementos.push({
      id: AIP.uid(), tipo: 'imagen', valor: slide.imagen.valor,
      x: 1320, y: 200, w: 460, h: 680, anim: 'zoomIn', orden: 2,
    });
  }
  return Object.assign({}, slide, {
    elementos,
    fondo: slide.fondo || { tipo: 'color', valor: '' },
  });
}

/* Colores de texto por defecto que se adaptan al tema cuando la diapositiva
   no tiene fondo propio (ver CanvasElemento). */
const COLOR_SEGUN_TEMA = { '#0b0f0c': 'var(--slide-ink)', '#2b312b': 'var(--slide-text)' };

/* Crea un elemento nuevo, centrado en el lienzo según su tipo. */
function nuevoElemento(tipo) {
  const base = { id: AIP.uid(), tipo, anim: 'fade', orden: 0 };
  if (tipo === 'texto') {
    return Object.assign(base, {
      valor: 'Escribe aquí', x: 660, y: 460, w: 600, h: 160,
      color: '#0B0F0C', font: "'Sora', sans-serif", size: 64, peso: 700, align: 'center',
    });
  }
  if (tipo === 'imagen') {
    return Object.assign(base, { valor: '', x: 660, y: 340, w: 600, h: 400 });
  }
  // video
  return Object.assign(base, { valor: '', x: 560, y: 290, w: 800, h: 500 });
}

/* Convierte una URL de YouTube/Vimeo a su forma embed; si no, la deja igual. */
function urlEmbed(url) {
  if (!url) return '';
  const yt = url.match(/(?:youtube\.com\/(?:watch\?v=|embed\/)|youtu\.be\/)([\w-]{11})/);
  if (yt) return 'https://www.youtube.com/embed/' + yt[1];
  const vm = url.match(/vimeo\.com\/(\d+)/);
  if (vm) return 'https://player.vimeo.com/video/' + vm[1];
  return url;
}

/* Render de un único elemento dentro del lienzo (coordenadas 1920x1080).
   `previewOn` (modo editable): cuando es true fuerza la animación aunque no
   haya hover — lo activa el botón "Previsualizar" de la toolbar. */
function CanvasElemento({ el, editable, selected, editing, onSelect, onEditText, onChange, replayKey, previewOn, editRef, colorAuto }) {
  const dragRef = React.useRef(null);
  const textRef = React.useRef(null); // nodo contentEditable, mientras está en edición

  // `selected` (un clic) = puede arrastrarse/redimensionarse, muestra el
  // borde y los tiradores. `editing` (un clic MÁS, sin arrastrar) = además
  // entra en modo texto (contentEditable con foco). Antes un solo clic hacía
  // las dos cosas a la vez y competían: el mismo gesto que selecciona
  // también empieza a "escuchar" un posible arrastre, y si el clic caía en
  // el área vacía alrededor del texto (la caja casi siempre es más grande
  // que el texto) no había nada que enfocar. Separarlo en dos pasos hace
  // que el primer clic sea simple (seleccionar/mover) y el segundo sea
  // inequívoco (editar), sin esa pelea.
  const enEdicion = editable && editing && el.tipo === 'texto';

  // Al ENTRAR en edición (editing pasa a false→true) carga el HTML guardado
  // en el nodo y pone el cursor al final. Solo se dispara con ese cambio,
  // nunca en cada tecleo: si tocáramos el nodo en cada `input`, el cursor
  // saltaría al principio con cada letra. Antes esto se hacía en un ref
  // callback con una bandera en `dataset`, pero React reutiliza el mismo
  // <div> al alternar entre el modo edición y el de solo lectura (mismo
  // tag), así que la bandera seguía puesta de una edición anterior y el
  // texto se quedaba en blanco al volver a seleccionar (React limpia el
  // innerHTML al quitarle `dangerouslySetInnerHTML` si nadie lo repone).
  // useLayoutEffect (no useEffect): se ejecuta ANTES de que el navegador
  // pinte, en el mismo ciclo del clic que entró en edición.
  React.useLayoutEffect(() => {
    if (!enEdicion) return;
    const node = textRef.current;
    if (!node) return;
    node.innerHTML = el.valor || '';
    if (editRef) editRef.current = node;
    try { node.focus({ preventScroll: true }); } catch (e) { node.focus(); }
    try {
      const range = document.createRange();
      range.selectNodeContents(node);
      range.collapse(false);
      const sel = window.getSelection();
      sel.removeAllRanges();
      sel.addRange(range);
    } catch (e) {}
    return () => { if (editRef && editRef.current === node) editRef.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enEdicion]);
  // En el editor las animaciones están apagadas; se reproducen SOLO con el
  // botón "Previsualizar" (previewOn). Antes también se activaban con hover,
  // pero eso cambiaba la `key` del nodo en pleno arrastre (el cursor entra y
  // sale del elemento mientras se mueve), React re-montaba el elemento y las
  // imágenes se recargaban: ese era el parpadeo molesto al mover.

  const estiloPos = {
    position: 'absolute', left: el.x, top: el.y, width: el.w, height: el.h,
    // touchAction none: permite arrastrar con el dedo en pantallas táctiles
    // sin que el navegador interprete el gesto como scroll.
    touchAction: editable ? 'none' : undefined,
  };

  /* ---- arrastre y redimensionado (solo modo editable) ---- */
  const escala = () => {
    // El lienzo .slide está escalado por transform: scale(s). Calculamos s
    // comparando ancho real renderizado contra 1920 para convertir px de pantalla
    // a px de lienzo. Si por lo que sea no se puede medir (remount a mitad de
    // gesto, etc.), devolvemos null: antes se asumía escala 1, lo que podía
    // mover el elemento a una velocidad muy distinta a la esperada y dejarlo
    // fuera del lienzo.
    const slideEl = dragRef.current && dragRef.current.closest('.slide');
    if (!slideEl) return null;
    const w = slideEl.getBoundingClientRect().width;
    return w > 0 ? w / 1920 : null;
  };

  const iniciarArrastre = (e) => {
    if (!editable || enEdicion) return; // ya editando: los clics los maneja el propio texto
    e.stopPropagation();
    const yaSeleccionado = selected;
    onSelect && onSelect(el.id);
    const s = escala();
    if (!s) return;
    const startX = e.clientX, startY = e.clientY;
    const ox = el.x, oy = el.y;
    let movio = false;
    const move = (ev) => {
      // Umbral de 6 px: un pequeño temblor de la mano (o del dedo en una
      // tableta) al hacer el segundo clic ya no cuenta como «arrastrar».
      // Antes con 3 px el temblor movía la caja y anulaba la entrada a editar.
      if (!movio && Math.abs(ev.clientX - startX) <= 6 && Math.abs(ev.clientY - startY) <= 6) return;
      movio = true;
      // Acotado a [0, 1920-w] / [0, 1080-h]: el elemento nunca queda fuera
      // del lienzo al arrastrarlo (antes no había límite).
      const nx = clampPos(Math.round(ox + (ev.clientX - startX) / s), 0, 1920 - el.w);
      const ny = clampPos(Math.round(oy + (ev.clientY - startY) / s), 0, 1080 - el.h);
      onChange && onChange({ ...el, x: nx, y: ny });
    };
    const up = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
      // Segundo clic (sin arrastre) sobre un texto YA seleccionado: entra a
      // editarlo. El primer clic (el que selecciona) nunca entra directo,
      // así que nunca compite con el arrastre.
      if (!movio && yaSeleccionado && el.tipo === 'texto') onEditText && onEditText(el.id);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
  };

  const iniciarResize = (e) => {
    e.stopPropagation();
    const s = escala();
    if (!s) return;
    const startX = e.clientX, startY = e.clientY;
    const ow = el.w, oh = el.h;
    const move = (ev) => {
      // Mínimo 80×60 (como antes) y máximo lo que quede hasta el borde del
      // lienzo desde la posición actual del elemento.
      const nw = clampPos(Math.round(ow + (ev.clientX - startX) / s), 80, 1920 - el.x);
      const nh = clampPos(Math.round(oh + (ev.clientY - startY) / s), 60, 1080 - el.y);
      onChange && onChange({ ...el, w: nw, h: nh });
    };
    const up = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
    };
    window.addEventListener('pointercancel', up);
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  };

  /* ---- contenido según tipo ---- */
  let contenido = null;
  if (el.tipo === 'texto') {
    // Si la animación cicla el color, no fijamos color inline para que el
    // keyframe (que actúa sobre .canvas-text) controle el color del texto.
    const animaColor = el.anim === 'colorShift';
    // `estiloContenedor` (flex) solo posiciona el bloque de texto dentro de
    // la caja del elemento (centrado vertical si align='center'). Va en un
    // div APARTE de `estiloTexto`: si el flex quedara en el mismo nodo que
    // el texto editable, cada <span> de color que insertamos al pintar una
    // selección pasaría a ser un hijo directo del contenedor flex — es
    // decir, un "flex item" propio — y saltaría a su propia línea en vez de
    // seguir fluyendo junto al resto de la frase.
    const estiloContenedor = {
      width: '100%', height: '100%', overflow: 'hidden',
      display: 'flex', flexDirection: 'column',
      justifyContent: el.align === 'center' ? 'center' : 'flex-start',
    };
    // Colores por defecto (casi negros) + fondo del tema: en modo noche el
    // fondo de la diapositiva es oscuro y ese texto quedaba negro sobre negro.
    // Si la diapositiva NO tiene fondo propio, esos colores siguen al tema
    // (oscuros de día, claros de noche). Con fondo propio se respetan tal cual.
    const colorTexto = (colorAuto && COLOR_SEGUN_TEMA[String(el.color || '').toLowerCase()]) || el.color;
    const estiloTexto = {
      color: animaColor ? undefined : colorTexto,
      fontFamily: el.font, fontSize: el.size,
      fontWeight: el.peso, textAlign: el.align, lineHeight: 1.15,
      width: '100%', margin: 0, padding: 0,
      overflow: 'hidden', wordBreak: 'break-word',
      // pre-wrap: respeta los saltos de línea (Enter) y los espacios que el
      // docente escribe. Sin esto, HTML colapsa los "\n" y todo el texto se
      // veía unido en un solo párrafo.
      whiteSpace: 'pre-wrap',
    };
    if (enEdicion) {
      // contentEditable (antes era un <textarea>): permite seleccionar solo
      // una PARTE del texto y pintarla de otro color (ver "Color de
      // selección" en la barra, editor.jsx), algo imposible con un textarea
      // de texto plano. `el.valor` pasa a ser HTML (puede traer <span
      // style="color:…">). El contenido se pone a mano en el nodo (ver el
      // efecto más arriba) en vez de con dangerouslySetInnerHTML en cada
      // render: si React reescribiera el innerHTML en cada tecleo, el cursor
      // saltaría al principio con cada letra.
      contenido = (
        // Si la caja es más alta/ancha que el propio texto (p. ej. texto
        // corto centrado en un recuadro grande), queda espacio "vacío"
        // alrededor del <div contentEditable> interno. Un clic ahí NO cae
        // sobre un elemento editable, así que el navegador no le da foco
        // solo — por eso hacía falta acertarle justo al texto (o al borde,
        // que es la propia caja) y en cualquier otro punto "no dejaba
        // editar". Aquí, si el clic no fue directo sobre el texto, se le
        // da foco a mano al contentEditable.
        <div className="canvas-text" style={estiloContenedor}
          onPointerDown={(e) => {
            e.stopPropagation();
            // .contains(): además del propio nodo, cubre clics sobre un
            // <span> de color anidado dentro del texto (herencia de
            // "Color de selección") — esos SÍ deben dejar que el navegador
            // coloque el cursor donde se hizo clic, no forzarlo al final.
            if (textRef.current && !textRef.current.contains(e.target)) {
              e.preventDefault();
              textRef.current.focus();
              try {
                const range = document.createRange();
                range.selectNodeContents(textRef.current);
                range.collapse(false);
                const sel = window.getSelection();
                sel.removeAllRanges();
                sel.addRange(range);
              } catch (err) {}
            }
          }}>
          <div contentEditable suppressContentEditableWarning spellCheck="false"
            ref={textRef}
            onInput={(e) => onChange && onChange({ ...el, valor: e.currentTarget.innerHTML })}
            style={{ ...estiloTexto, background: 'transparent', border: 'none',
              outline: 'none', cursor: 'text' }} />
        </div>
      );
    } else {
      // userSelect none en el editor: al arrastrar el texto, el navegador no
      // intenta seleccionarlo (lo que interrumpía el movimiento).
      // dangerouslySetInnerHTML: `valor` es HTML (puede traer <span
      // style="color:…"> de un color parcial); aquí es solo lectura, sin
      // cursor que preservar, así que no hay problema en re-pintarlo normal.
      contenido = (
        <div className="canvas-text" style={estiloContenedor}>
          <div style={{ ...estiloTexto, userSelect: editable ? 'none' : undefined }}
            dangerouslySetInnerHTML={{ __html: el.valor || '' }} />
        </div>
      );
    }
  } else if (el.tipo === 'imagen') {
    // draggable={false} + pointerEvents 'none' (en el editor): sin esto, el
    // navegador inicia su propio arrastre de imagen (la "imagen fantasma")
    // al hacer clic sobre la <img>, secuestra los eventos pointermove y el
    // arrastre del lienzo nunca llega a ocurrir. Con pointerEvents 'none'
    // el clic cae directo en el contenedor .canvas-el, que sí sabe moverse.
    contenido = el.valor
      ? <img src={el.valor} alt="" draggable={false}
          style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: 18, display: 'block',
            pointerEvents: editable ? 'none' : 'auto', userSelect: 'none' }} />
      : <div className="canvas-ph">Pega la URL de una imagen en el panel ▸</div>;
  } else if (el.tipo === 'video') {
    contenido = el.valor
      ? <iframe src={urlEmbed(el.valor)} title="video" frameBorder="0" allowFullScreen
          style={{ width: '100%', height: '100%', borderRadius: 18, border: 'none', pointerEvents: editable ? 'none' : 'auto' }} />
      : <div className="canvas-ph">Pega la URL de un video (YouTube/Vimeo) ▸</div>;
  }

  // ¿Debe verse la animación ahora mismo?
  // - Presentación (no editable): siempre, según el catálogo.
  // - Editor (editable): SOLO con el botón "Previsualizar" (previewOn).
  //   Nunca por hover: el hover cambiaba la key en pleno arrastre y el
  //   re-montaje hacía parpadear las imágenes.
  const animar = editable ? previewOn : true;
  const claseAnim = animar ? animClase(el.anim) : '';
  // Cambiar esta parte del key re-monta el nodo y reinicia la animación CSS
  // cada vez que se activa la previa (o al entrar al slide en presentación).
  const animKey = (replayKey || '') + '-' + (animar ? 'on' : 'off');

  return (
    <div ref={dragRef} key={animKey}
      className={'canvas-el ' + claseAnim + (editable ? ' editable' : '') + (selected ? ' sel' : '')}
      style={estiloPos}
      onPointerDown={iniciarArrastre}
      onClick={(e) => { if (editable) { e.stopPropagation(); onSelect && onSelect(el.id); } }}>
      {contenido}
      {editable && selected && el.tipo === 'texto' && (
        <span className="canvas-handle move" title="Arrastra para mover">✛</span>
      )}
      {editable && selected && (
        <span className="canvas-resize" onPointerDown={iniciarResize} title="Redimensionar" />
      )}
    </div>
  );
}

/* Lienzo completo: fondo + elementos. `replay` fuerza re-montaje para reanimar.
   `pasoActual` (presentación): solo se ven los elementos con orden <= pasoActual.
   En modo editable se ven todos.
   `previewOn` (editor): fuerza que TODOS los elementos reproduzcan su animación
   (lo activa el botón "Previsualizar" de la toolbar). */
function LienzoLibre({ slide, editable, selId, editingId, onSelect, onEditText, onChangeEl, replay, pasoActual, previewOn, editRef }) {
  const fondo = slide.fondo || { tipo: 'color', valor: '' };
  const estiloFondo = fondo.tipo === 'url' && fondo.valor
    ? { backgroundImage: `url("${fondo.valor}")`, backgroundSize: 'cover', backgroundPosition: 'center' }
    : (fondo.tipo === 'color' && fondo.valor ? { background: fondo.valor } : {});
  const elementos = Array.isArray(slide.elementos) ? slide.elementos : [];
  const paso = pasoActual == null ? Infinity : pasoActual;
  // Sin fondo propio, la diapositiva usa el fondo del tema (claro u oscuro).
  const colorAuto = !(fondo.valor && (fondo.tipo === 'url' || fondo.tipo === 'color'));
  // ¿El clic EMPEZÓ en el fondo vacío del lienzo? Solo entonces se
  // deselecciona. Antes, si se apretaba dentro del texto en edición (p. ej.
  // para seleccionar una palabra) y se soltaba fuera de la caja, el navegador
  // mandaba el clic al fondo y la edición se cerraba sola.
  const clicEnFondo = React.useRef(false);
  return (
    <div className="canvas-root" style={{ position: 'absolute', inset: 0, ...estiloFondo }}
      onPointerDownCapture={(e) => { clicEnFondo.current = e.target === e.currentTarget; }}
      onClick={(e) => {
        if (!editable || !onSelect) return;
        if (e.target !== e.currentTarget || !clicEnFondo.current) return;
        onSelect(null);
      }}>
      {elementos.map((el) => {
        const visible = editable || (el.orden || 0) <= paso;
        if (!visible) return null;
        return (
          <CanvasElemento key={el.id} el={el} editable={editable}
            selected={editable && selId === el.id}
            editing={editable && editingId === el.id}
            onSelect={onSelect}
            onEditText={onEditText}
            onChange={(next) => onChangeEl && onChangeEl(el.id, next)}
            replayKey={(replay || 0) + '-' + el.id}
            previewOn={previewOn}
            colorAuto={colorAuto}
            editRef={editable && editingId === el.id ? editRef : undefined} />
        );
      })}
    </div>
  );
}

Object.assign(window, {
  ANIMS, FONTS, COLORES_TEXTO, TAMANOS, animClase, migrarContenido, nuevoElemento, urlEmbed,
  CanvasElemento, LienzoLibre,
});