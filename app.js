/**
 * Formulario EcoRuta - Taller ADSO SENA
 * Lógica: dropdowns custom, validación, envío Formspree, contador chars
 * Comentarios en español informal tipo programador
 */

// ============================================
// DATOS ESTÁTICOS - Mapeo tipo problema → detalles
// ============================================

const DETALLES_POR_TIPO = {
  ambiental: [
    "Contaminación de cuerpo de agua",
    "Acumulación masiva de basura",
    "Tala de árboles no autorizada"
  ],
  infraestructura: [
    "Vía en mal estado/Huecos",
    "Falta de señalización",
    "Iluminación defectuosa en ruta"
  ],
  software: [
    "El mapa no carga",
    "La ruta calculada es incorrecta",
    "Error al iniciar sesión"
  ]
};

// ============================================
// UTILIDADES DROPDOWN CUSTOM
// ============================================

/**
 * Crea un dropdown custom funcional a partir de un contenedor .dropdown
 * @param {string} dropdownId - ID del contenedor .dropdown
 * @returns {Object} API { open, close, setValue, getValue, setItems, disable, enable }
 */
function createDropdown(dropdownId) {
  const root = document.getElementById(dropdownId);
  if (!root) return null;

  const btn = root.querySelector('.dropdown-btn');
  const menu = root.querySelector('.dropdown-menu');
  const textEl = root.querySelector('.dropdown-text');
  const hiddenInput = root.querySelector('input[type="hidden"]');

  let isOpen = false;

  // Alterna abrir/cerrar
  const toggle = () => isOpen ? close() : open();

  const open = () => {
    if (btn.disabled) return;  // No abrir si deshabilitado
    isOpen = true;
    menu.hidden = false;
    btn.setAttribute('aria-expanded', 'true');
    // Focus en item seleccionado o primero
    const selected = menu.querySelector('[aria-selected="true"]') || menu.querySelector('.dropdown-item');
    if (selected) selected.focus();
  };

  const close = () => {
    isOpen = false;
    menu.hidden = true;
    btn.setAttribute('aria-expanded', 'false');
    btn.focus();  // Devolver foco al botón
  };

  // Seleccionar item por click/teclado (busca el <li> más cercano)
  const selectItem = (item) => {
    if (!item || !item.classList.contains('dropdown-item')) return;
    const value = item.dataset.value;
    const label = item.textContent;

    // Actualizar UI
    textEl.textContent = label;
    menu.querySelectorAll('.dropdown-item').forEach(i => i.setAttribute('aria-selected', 'false'));
    item.setAttribute('aria-selected', 'true');

    // Actualizar input hidden (lo que se envía al servidor)
    hiddenInput.value = value;

    // Disparar evento change personalizado para que otro código reaccione
    hiddenInput.dispatchEvent(new Event('change', { bubbles: true }));

    close();
  };

  // Event listeners
  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    toggle();
  });

  // ============================================
  // DELEGACIÓN DE EVENTOS EN EL MENÚ (clave para setItems dinámico)
  // Un solo listener en <ul> captura clicks/keydown de TODOS los <li>
  // ============================================
  menu.addEventListener('click', (e) => {
    const item = e.target.closest('.dropdown-item');
    if (item) selectItem(item);
  });

  menu.addEventListener('keydown', (e) => {
    const item = e.target.closest('.dropdown-item');
    if (item && (e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault();
      selectItem(item);
    }
  });

  // Navegación con teclado (ArrowUp/Down) desde el botón
  btn.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (!isOpen) open();
      else focusNextItem(e.key === 'ArrowDown' ? 1 : -1);
    } else if (e.key === 'Escape' && isOpen) {
      close();
    } else if ((e.key === 'Enter' || e.key === ' ') && !isOpen) {
      e.preventDefault();
      open();
    }
  });

  // Focus next/prev item en menú
  function focusNextItem(dir) {
    const items = Array.from(menu.querySelectorAll('.dropdown-item'));
    const currentIdx = items.findIndex(i => i === document.activeElement);
    const nextIdx = (currentIdx + dir + items.length) % items.length;
    items[nextIdx]?.focus();
  }

  // Cerrar al clickear fuera
  document.addEventListener('click', (e) => {
    if (isOpen && !root.contains(e.target)) close();
  });

  // Cerrar con Escape global
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && isOpen) close();
  });

  // API pública
  return {
    open,
    close,
    toggle,
    setValue: (value) => {
      const item = menu.querySelector(`[data-value="${value}"]`);
      if (item) selectItem(item);
    },
    getValue: () => hiddenInput.value,
    setItems: (newItems) => {
      // newItems = [{value, label, selected?}]
      menu.innerHTML = '';
      newItems.forEach((opt, i) => {
        const li = document.createElement('li');
        li.className = 'dropdown-item';
        li.role = 'option';
        li.dataset.value = opt.value;
        li.textContent = opt.label;
        li.setAttribute('aria-selected', opt.selected ? 'true' : 'false');
        if (i === 0 && !opt.selected) li.setAttribute('aria-selected', 'true'); // primero por defecto
        menu.appendChild(li);
      });
      // NO hace falta re-bindear: la delegación en <ul> ya cubre los nuevos <li>
    },
    disable: () => { btn.disabled = true; close(); },
    enable: () => { btn.disabled = false; },
    isOpen: () => isOpen
  };
}

// ============================================
// INICIALIZACIÓN DROPDOWNS
// ============================================

// Instancias de dropdowns
let ddTipoVia, ddTipoProblema, ddDetalleProblema;

// Elementos DOM principales
const textareaSugerencias = document.getElementById('sugerencias');
const contadorText = document.getElementById('contador');
const mensajeDiv = document.getElementById('mensajeSistema');
const form = document.getElementById('formularioEcoRuta');
const btnEnviar = document.getElementById('btnEnviar');
const modalExito = document.getElementById('modalExito');
const btnCerrarModal = document.getElementById('btnCerrarModal');

let temporizadorMensaje;

// ============================================
// PARTÍCULAS FLOTANTES EN MODAL
// ============================================

function crearParticulasModal() {
  const container = modalExito.querySelector('.success-modal__particles');
  if (!container) return;

  container.innerHTML = '';
  const cantidad = 12;

  for (let i = 0; i < cantidad; i++) {
    const particle = document.createElement('div');
    particle.className = 'success-modal__particle';
    particle.style.left = `${Math.random() * 100}%`;
    particle.style.top = `${80 + Math.random() * 20}%`;
    particle.style.animationDelay = `${Math.random() * 3}s`;
    particle.style.animationDuration = `${2.5 + Math.random() * 1.5}s`;
    const size = 4 + Math.random() * 4;
    particle.style.width = `${size}px`;
    particle.style.height = `${size}px`;
    container.appendChild(particle);
  }
}

function mostrarModalExito() {
  crearParticulasModal();
  modalExito.classList.remove('hidden');
  // Focus en botón para accesibilidad
  setTimeout(() => btnCerrarModal.focus(), 100);
}

function ocultarModalExito() {
  modalExito.classList.add('hidden');
}

// Cerrar modal
btnCerrarModal.addEventListener('click', () => {
  ocultarModalExito();
  // Focus de vuelta al primer campo
  document.getElementById('nombre').focus();
});

// Cerrar con Escape
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !modalExito.classList.contains('hidden')) {
    ocultarModalExito();
    document.getElementById('nombre').focus();
  }
});

// Cerrar al clickear fuera del contenido (en el overlay)
modalExito.addEventListener('click', (e) => {
  if (e.target === modalExito) {
    ocultarModalExito();
    document.getElementById('nombre').focus();
  }
});

// ============================================
// CONTADOR DE CARACTERES (textarea)
// ============================================

textareaSugerencias.addEventListener('input', function() {
  contadorText.textContent = this.value.length;
  // Cambiar color si se acerca al límite
  if (this.value.length > 270) {
    contadorText.style.color = 'var(--neon-red)';
  } else if (this.value.length > 240) {
    contadorText.style.color = 'var(--neon-red-glow)';
  } else {
    contadorText.style.color = 'var(--gray-500)';
  }
});

// ============================================
// MENSAJES DE SISTEMA (éxito/error)
// ============================================

function mostrarMensaje(texto, tipo) {
  clearTimeout(temporizadorMensaje);
  mensajeDiv.textContent = texto;
  mensajeDiv.className = `system-message ${tipo}`;
  mensajeDiv.classList.remove('hidden');

  // Auto-ocultar después de 5s
  temporizadorMensaje = setTimeout(() => {
    mensajeDiv.classList.add('hidden');
    mensajeDiv.className = 'system-message hidden';
  }, 5000);
}

// ============================================
// LÓGICA DEPENDIENTE: tipo_problema → detalle_problema
// ============================================

function onTipoProblemaChange() {
  const tipo = ddTipoProblema.getValue();
  const items = DETALLES_POR_TIPO[tipo] || [];

  if (items.length > 0) {
    // Poblar dropdown detalle
    const newItems = items.map(d => ({ value: d, label: d }));
    ddDetalleProblema.setItems(newItems);
    ddDetalleProblema.enable();
    // Habilitar hidden input
    document.getElementById('detalle_problema').disabled = false;
  } else {
    // Resetear y deshabilitar
    ddDetalleProblema.setItems([{ value: '', label: 'Primero selecciona el problema' }]);
    ddDetalleProblema.disable();
    document.getElementById('detalle_problema').disabled = true;
  }
}

// ============================================
// VALIDACIÓN VISUAL (opcional, nativa ya valida)
// ============================================

function validateField(field) {
  if (field.checkValidity()) {
    field.style.borderColor = 'var(--gray-300)';
    field.style.boxShadow = 'none';
  } else {
    field.style.borderColor = 'var(--error)';
    field.style.boxShadow = '0 0 0 3px rgba(239, 68, 68, 0.2)';
  }
}

// Validar al blur (cuando sale del campo)
form.querySelectorAll('input, textarea').forEach(el => {
  el.addEventListener('blur', () => validateField(el));
  el.addEventListener('input', () => {
    if (!el.checkValidity()) validateField(el);
    else { el.style.borderColor = ''; el.style.boxShadow = ''; }
  });
});

// ============================================
// ENVÍO DEL FORMULARIO (Formspree)
// ============================================

form.addEventListener('submit', async function(evento) {
  evento.preventDefault();

  // Validación nativa HTML5
  if (!form.checkValidity()) {
    form.reportValidity();  // Muestra mensajes nativos del navegador
    return;
  }

  // Estado loading
  btnEnviar.disabled = true;
  btnEnviar.classList.add('loading');

  const formData = new FormData(this);

  // Construir dirección completa SIMO
  const direccion = `${formData.get('tipo_via')} ${formData.get('numero_via')} # ${formData.get('numero_cruce')} - ${formData.get('numero_placa')}`;
  formData.append('direccion_completa', direccion);

  try {
    const respuesta = await fetch('https://formspree.io/f/mbglervb', {
      method: 'POST',
      body: formData,
      headers: { 'Accept': 'application/json' }
    });

    if (respuesta.ok) {
      // Mostrar modal de éxito en pantalla completa
      mostrarModalExito();
      form.reset();
      contadorText.textContent = '0';
      contadorText.style.color = 'var(--gray-500)';

      // Resetear dropdowns dependientes
      ddDetalleProblema.setItems([{ value: '', label: 'Primero selecciona el problema' }]);
      ddDetalleProblema.disable();
      document.getElementById('detalle_problema').disabled = true;
      ddTipoProblema.setValue('');
    } else {
      mostrarMensaje('Hubo un error al comunicarse con el servidor.', 'error');
    }
  } catch (error) {
    console.error('Error de red:', error);
    mostrarMensaje('Fallo de red. Verifica tu conexión a internet.', 'error');
  } finally {
    btnEnviar.disabled = false;
    btnEnviar.classList.remove('loading');
  }
});

// ============================================
// BOOT - Inicializar todo al cargar DOM
// ============================================

document.addEventListener('DOMContentLoaded', () => {
  // Crear instancias de dropdowns
  ddTipoVia = createDropdown('dropdownTipoVia');
  ddTipoProblema = createDropdown('dropdownTipoProblema');
  ddDetalleProblema = createDropdown('dropdownDetalleProblema');

  // Inicialmente detalle deshabilitado
  ddDetalleProblema.disable();
  document.getElementById('detalle_problema').disabled = true;

  // Escuchar cambios en tipo_problema (input hidden)
  document.getElementById('tipo_problema').addEventListener('change', onTipoProblemaChange);

  // Focus inicial en primer campo
  document.getElementById('nombre').focus();
});
