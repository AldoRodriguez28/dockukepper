(() => {
  const folioInput = document.getElementById('folio-input');
  const btnBuscar = document.getElementById('btn-buscar');
  const btnVista = document.getElementById('btn-vista-previa');
  const btnCargar = document.getElementById('btn-cargar');
  const fileInput = document.getElementById('file-input');
  const modal = document.getElementById('preview-modal');
  const modalFolio = document.getElementById('preview-folio');
  const previewList = document.getElementById('preview-list');
  const results = document.getElementById('results');
  const uploader = document.getElementById('uploader');
  const uploadType = document.getElementById('upload-type');
  const uploaderTitle = document.querySelector('.uploader__title');
  const btnSelectFiles = document.getElementById('btn-select-files');
  const btnConsolidar = document.getElementById('btn-consolidar');
  const btnLimpiar = document.getElementById('btn-limpiar');
  const uploadQueueEl = document.getElementById('upload-queue');
  const btnApplyType = document.getElementById('btn-apply-type');
  const typeUserInput = document.getElementById('type_user');
  const userType = (typeUserInput?.value || '').toLowerCase();
  const PRIV_ROLES = new Set(['supervisor', 'administrador', 'gerente']);
  const canPriv = PRIV_ROLES.has(userType);
  const canSeeRestricted = true; // Deben aparecer en la lista para todos
  const canUploadRestricted = canPriv;
  const canPreviewRestricted = canPriv; // Solo roles con privilegio pueden verlos



  let lastFolio = null; // para saber qué registro está en pantalla

  // Intentar cargar mock-db.json (si se abre con servidor)
  fetch('mock-db.json').then(r => r.ok ? r.json() : Promise.reject()).then(json => {
    DB = json;
  }).catch(() => {
    // Si falla (e.g. file://), usamos el fallback en memoria
  });

function construirFilas(docs) {
    return docs.map((doc) => {
      const fecha = doc.fechaSubida || doc.fecha || '—';
      return `
        <tr>
          <td>${doc.tipo}</td>
          <td>${fecha}</td>
        </tr>`;
    }).join('');
  }

function renderizarResultados(record) {
    if (!record) {
      results.innerHTML = `<div class="results__header">Sin resultados para ese ID.</div>`;
      results.classList.remove('hidden');
      return;
    }
    lastFolio = record.folio;
    const withIndex = record.documentos.map((d, i) => ({...d, _i: i}));
    const visible = withIndex; // siempre mostrar todos en la lista
    const restricted = withIndex.filter(d => !!d.restringido);
    const pending = withIndex.filter(d => String(d.estado).toLowerCase() === 'pendiente');
    const rowsAll = construirFilas(visible);
    const rowsRestricted = construirFilas(restricted);
    const rowsPending = construirFilas(pending);
    const rowsPublics = construirFilas(withIndex.filter(d => !d.restringido));

    const tableHead = `
      <thead>
        <tr>
          <th>Documento</th>
          <th>Fecha</th>
        </tr>
      </thead>`;

    const roleLabel = userType ? (userType.charAt(0).toUpperCase() + userType.slice(1)) : '—';
    results.innerHTML = `
      <div class="results__header">
        <div>
          <strong>Folio:</strong> ${record.folio} · <strong>Nombre:</strong> ${record.nombre}
        </div>
        <div style="display:flex;gap:10px;align-items:center;">
          <span class="badge badge--role" title="Tipo de usuario">${roleLabel}</span>
          <small>Actualizado: ${record.fecha}</small>
        </div>
      </div>
      <div class="doc-sections">
        <section class="doc-card doc-card--public">
          <div class="doc-card__header">Documentos de Soporte</div>
          <div class="doc-card__body">
            ${visible.filter(d => !d.restringido).length ? '' : '<em style="color:#94a3b8">No se han cargado documentos aún.</em>'}
            <div class="doc-card__actions">
              <button class="btn btn-primary" id="btn-cargar-public">Cargar Archivos</button>
              <button class="btn" id="btn-vista-public">Vista Previa</button>
            </div>
            <div class="table-wrap">
              <table class="table" aria-label="Documentos de soporte">
                ${tableHead}
                <tbody>${rowsPublics}</tbody>
              </table>
            </div>
          </div>
        </section>
        <section class="doc-card doc-card--restricted">
          <div class="doc-card__header">Documentos Regulados</div>
          <div class="doc-card__body">
            ${restricted.length ? '' : '<em style=\"color:#94a3b8\">No se han cargado documentos aún.</em>'}
            <div class="doc-card__actions">
              <button class="btn btn-primary" id="btn-cargar-restricted" ${canUploadRestricted ? '' : 'disabled'}>Cargar Archivos</button>
              <button class="btn" id="btn-vista-restricted" ${canPreviewRestricted ? '' : 'disabled'}>Vista Previa</button>
            </div>
            ${canPriv ? '' : '<div class="alert">No estás autorizado para usar esta sección.</div>'}
            <div class="table-wrap">
              <table class="table" aria-label="Documentos regulados">
                ${tableHead}
                <tbody>${rowsRestricted}</tbody>
              </table>
            </div>
          </div>
        </section>
      </div>
      `;

    results.classList.remove('hidden');

    // Wire actions for the separated components
    const btnCP = document.getElementById('btn-cargar-public');
    const btnCR = document.getElementById('btn-cargar-restricted');
    const btnVP = document.getElementById('btn-vista-public');
    const btnVR = document.getElementById('btn-vista-restricted');

    function primerTipoPublico() {
      const opts = Array.from(uploadType.options).map(o => o.value);
      return opts.find(v => !esTipoRestringido(v)) || 'Otro';
    }
    function primerTipoRestringido() {
      const opts = Array.from(uploadType.options).map(o => o.value);
      return opts.find(v => esTipoRestringido(v)) || 'INE';
    }

    if (btnCP) btnCP.addEventListener('click', () => {
      uploader.classList.remove('hidden');
      uploadType.value = primerTipoPublico();
      if (uploaderTitle) uploaderTitle.textContent = 'Nueva carga de documentos de soporte';
    });
    if (btnCR) btnCR.addEventListener('click', () => {
      if (!canUploadRestricted) { alert('No estás autorizado para cargar documentos regulados.'); return; }
      uploader.classList.remove('hidden');
      uploadType.value = primerTipoRestringido();
      if (uploaderTitle) uploaderTitle.textContent = 'Nueva carga de documentos regulados';
    });
    if (btnVP) btnVP.addEventListener('click', () => {
      modalFolio.textContent = `${record.folio} — Soporte`;
      const list = withIndex.filter(d => !d.restringido).map(d => `<li><strong>${d.tipo}:</strong> ${d.estado}${d.archivo ? ` — <em>${d.archivo}</em>` : ''}</li>`).join('');
      previewList.innerHTML = list ? `<ul>${list}</ul>` : '<p style="color:#94a3b8">No hay documentos de soporte.</p>';
      abrirModal();
    });
    if (btnVR) btnVR.addEventListener('click', () => {
      if (!canPreviewRestricted) { alert('No estás autorizado para ver documentos regulados.'); return; }
      modalFolio.textContent = `${record.folio} — Regulados`;
      const list = restricted.map(d => `<li><strong>${d.tipo}:</strong> ${d.estado}${d.archivo ? ` — <em>${d.archivo}</em>` : ''}</li>`).join('');
      previewList.innerHTML = list ? `<ul>${list}</ul>` : '<p style="color:#94a3b8">No hay documentos regulados.</p>';
      abrirModal();
    });
  }

function abrirModal() {
    modal.setAttribute('aria-hidden', 'false');
    modal.setAttribute('aria-modal', 'true');
  }
function cerrarModal() {
    modal.setAttribute('aria-hidden', 'true');
    modal.setAttribute('aria-modal', 'false');
  }

  btnBuscar.addEventListener('click', () => {
    const val = folioInput.value.trim();
    if (!val) {
      folioInput.focus();
      folioInput.classList.add('shake');
      setTimeout(() => folioInput.classList.remove('shake'), 400);
      return;
    }
    const record = DB[val];
    renderizarResultados(record);
  });

  if (btnVista) btnVista.addEventListener('click', () => {
    const val = folioInput.value.trim() || '—';
    modalFolio.textContent = val;

    const record = DB[val];
    if (record) {
      const notice = (!canPreviewRestricted && record.documentos.some(d => d.restringido))
        ? `<p style="color:#b91c1c"><strong>Nota:</strong> Tu rol no permite visualizar vista previa de documentos restringidos. Se ocultó el nombre del archivo.</p>`
        : '';

      const list = record.documentos.map(d => {
        const acceso = d.restringido ? 'Restringido' : 'Público';
        const showFile = canPreviewRestricted || !d.restringido;
        const archivo = showFile && d.archivo ? ` — <em>${d.archivo}</em>` : (d.restringido ? ' — <em>Vista previa no disponible</em>' : '');
        return `<li><strong>${d.tipo}:</strong> ${d.estado} — Acceso: ${acceso}${archivo}</li>`;
      }).join('');
      previewList.innerHTML = `${notice}<ul>${list}</ul>`;
    } else {
      previewList.innerHTML = `<p style="color:#94a3b8">Sin resultados.</p>`;
    }
    abrirModal();
  });

  // ---- Uploader (cola)
  const stagingQueue = []; // {tipo, name, file, url, isImage, isPdf, sizeLabel}
  const esTipoRestringido = (tipo) => (tipo === 'INE' || tipo === 'Contrato');

  function formatearTamano(bytes) {
    const units = ['B','KB','MB','GB'];
    let i = 0; let n = bytes;
    while (n >= 1024 && i < units.length - 1) { n /= 1024; i++; }
    return `${n.toFixed(n < 10 && i > 0 ? 1 : 0)} ${units[i]}`;
  }

  function renderizarCola() {
    if (!stagingQueue.length) {
      uploadQueueEl.innerHTML = '<p class="queue__empty">No hay archivos en la cola.</p>';
      return;
    }
    const rows = stagingQueue.map((item, i) => `
      <tr>
        <td>
          <select class="queue__select" data-qtype="${i}">
            <option value="INE" ${item.tipo === 'INE' ? 'selected' : ''}>INE</option>
            <option value="Comprobante de domicilio" ${item.tipo === 'Comprobante de domicilio' ? 'selected' : ''}>Comprobante de domicilio</option>
            <option value="Contrato" ${item.tipo === 'Contrato' ? 'selected' : ''}>Contrato</option>
            <option value="Otro" ${item.tipo === 'Otro' ? 'selected' : ''}>Otro</option>
          </select>
        </td>
        <td>${item.name} <small style="color:#94a3b8">(${item.sizeLabel})</small></td>
        <td>${item.isImage ? `<img class=\"thumb\" src=\"${item.url}\" alt=\"${item.name}\">` : (item.isPdf ? '<span class=\"pdf-badge\">PDF</span>' : '<span style=\"color:#94a3b8\">—</span>')}</td>
        <td>
          ${(item.isImage || item.isPdf) ? `<button class=\"action\" data-qpreview=\"${i}\">Ver</button>` : ''}
          <button class="action action--delete" data-qremove="${i}">Quitar</button>
        </td>
      </tr>`).join('');
    uploadQueueEl.innerHTML = `
      <table aria-label="Archivos en cola">
        <thead><tr><th>Tipo</th><th>Archivo</th><th>Vista previa</th><th>Acciones</th></tr></thead>
        <tbody>${rows}</tbody>
      </table>`;
  }

  if (btnCargar) btnCargar.addEventListener('click', () => {
    if (!lastFolio) {
      alert('Primero busca un folio para asociar los archivos.');
      return;
    }
    uploader.classList.remove('hidden');
    renderizarCola();
  });

  btnSelectFiles.addEventListener('click', () => {
    if (!lastFolio) { alert('Primero busca un folio.'); return; }
    fileInput.click();
  });

  fileInput.addEventListener('change', () => {
    if (!fileInput.files.length) return;
    const useQueue = !uploader.classList.contains('hidden');
    if (useQueue) {
      const tipo = uploadType.value || 'Otro';
      if (!canUploadRestricted && esTipoRestringido(tipo)) {
        alert('No tienes permisos para subir documentos restringidos.');
        fileInput.value = '';
        return;
      }
      Array.from(fileInput.files).forEach(f => {
        const isImage = f.type.startsWith('image/');
        const isPdf = f.type === 'application/pdf' || /\.pdf$/i.test(f.name);
        const needsURL = isImage || isPdf;
        const url = needsURL ? URL.createObjectURL(f) : '';
        stagingQueue.push({ tipo, name: f.name, file: f, url, isImage, isPdf, sizeLabel: formatearTamano(f.size) });
      });
      renderizarCola();
      fileInput.value = '';
    } else {
      alert(`Archivos seleccionados: ${fileInput.files.length}`);
    }
  });

  uploadQueueEl.addEventListener('click', (ev) => {
    const btnPrev = ev.target.closest('[data-qpreview]');
    if (btnPrev) {
      const i = Number(btnPrev.getAttribute('data-qpreview'));
      const item = stagingQueue[i];
      if (!item) return;
      modalFolio.textContent = 'Vista previa';
      if (item.isImage) {
        previewList.innerHTML = `<img class="preview-img" src="${item.url}" alt="${item.name}">`;
      } else if (item.isPdf) {
        previewList.innerHTML = `<embed class="preview-pdf" src="${item.url}" type="application/pdf" />`;
      } else {
        previewList.innerHTML = `<p style="color:#94a3b8">Sin vista previa disponible.</p>`;
      }
      abrirModal();
      return;
    }
    const btn = ev.target.closest('[data-qremove]');
    if (!btn) return;
    const i = Number(btn.getAttribute('data-qremove'));
    const [removed] = stagingQueue.splice(i, 1);
    if (removed && removed.url) URL.revokeObjectURL(removed.url);
    renderizarCola();
  });

  // Cambio de tipo por fila
  uploadQueueEl.addEventListener('change', (ev) => {
    const sel = ev.target.closest('[data-qtype]');
    if (!sel) return;
    const i = Number(sel.getAttribute('data-qtype'));
    const val = sel.value;
    if (!canUploadRestricted && esTipoRestringido(val)) {
      alert('No tienes permisos para asignar un tipo restringido.');
      sel.value = stagingQueue[i]?.tipo || 'Otro';
      return;
    }
    if (stagingQueue[i]) stagingQueue[i].tipo = val;
  });

  // Aplicar tipo del select general a todos los elementos en cola
  btnApplyType.addEventListener('click', () => {
    const val = uploadType.value;
    if (!canUploadRestricted && esTipoRestringido(val)) {
      alert('No puedes aplicar un tipo restringido a la cola.');
      return;
    }
    stagingQueue.forEach(it => { it.tipo = val; });
    renderizarCola();
  });

  // Deshabilitar opciones restringidas en selects si el rol no lo permite
  function aplicarRestriccionesSelect() {
    if (canUploadRestricted) return;
    const disableRestricted = (sel) => {
      Array.from(sel.options).forEach(opt => {
        const val = opt.value;
        if (esTipoRestringido(val)) opt.disabled = true;
      });
    };
    if (uploadType) disableRestricted(uploadType);
  }
  aplicarRestriccionesSelect();

  function limpiarURLsCola() {
    stagingQueue.forEach(it => { if (it.url) URL.revokeObjectURL(it.url); });
  }

  btnLimpiar.addEventListener('click', () => {
    limpiarURLsCola();
    stagingQueue.length = 0;
    renderizarCola();
  });

  btnConsolidar.addEventListener('click', () => {
    if (!lastFolio) { alert('No hay folio activo.'); return; }
    if (!stagingQueue.length) { alert('No hay archivos en la cola.'); return; }
    if (!canUploadRestricted && stagingQueue.some(it => esTipoRestringido(it.tipo))) {
      alert('La cola contiene elementos restringidos y tu rol no puede consolidarlos.');
      return;
    }
    const record = DB[lastFolio];

    // Imprimir en consola la información precargada
    const payload = stagingQueue.map(item => ({
      folio: lastFolio,
      tipo: item.tipo,
      archivo: item.name,
      tamano: item.sizeLabel,
      restringido: esTipoRestringido(item.tipo)
    }));
    console.group(`Consolidar folio ${lastFolio} - ${new Date().toLocaleString()}`);
    console.table(payload);
    console.groupEnd();

    stagingQueue.forEach(item => {
      record.documentos.push({
        tipo: item.tipo,
        estado: 'Cargado',
        archivo: item.name,
        restringido: esTipoRestringido(item.tipo),
        fechaSubida: new Date().toISOString().slice(0, 10)
      });
    });
    limpiarURLsCola();
    stagingQueue.length = 0;
    renderizarCola();
    renderizarResultados(record);
    alert('Archivos consolidados en el folio.');
  });

  // Cierre del modal por fondo o botones con data-close
  modal.addEventListener('click', (ev) => {
    const target = ev.target;
    if (target.matches('[data-close], .modal__backdrop')) cerrarModal();
  });

  // Delegación de acciones en la tabla
  results.addEventListener('click', (ev) => {
    // Cambiar pestañas
    const tab = ev.target.closest('.tab[data-tab]');
    if (tab) {
      const which = tab.getAttribute('data-tab');
      results.querySelectorAll('.tab').forEach(b => b.classList.remove('is-active'));
      tab.classList.add('is-active');
      results.querySelectorAll('[data-panel]').forEach(p => {
        p.classList.toggle('hidden', p.getAttribute('data-panel') !== which);
      });
      return;
    }

    const btn = ev.target.closest('[data-action]');
    if (!btn) return;
    const action = btn.getAttribute('data-action');
    const index = Number(btn.getAttribute('data-index'));
    const record = DB[lastFolio];
    if (!record) return;

    const doc = record.documentos[index];
    if (!doc) return;
    if (!canPreviewRestricted && doc.restringido && action === 'ver') {
      alert('No tienes permisos para ver documentos restringidos.');
      return;
    }

    if (action === 'ver') {
      modalFolio.textContent = record.folio;
      previewList.innerHTML = `<ul>
        <li><strong>Documento:</strong> ${doc.tipo}</li>
        <li><strong>Estado:</strong> ${doc.estado}</li>
        <li><strong>Acceso:</strong> ${doc.restringido ? 'Restringido' : 'Público'}</li>
        <li><strong>Archivo:</strong> ${doc.archivo || '—'}</li>
      </ul>`;
      abrirModal();
    }

    if (action === 'editar') {
      const nuevoNombre = prompt('Nuevo nombre de archivo (dejar vacío para marcar como pendiente):', doc.archivo || '');
      if (nuevoNombre !== null) {
        const trimmed = nuevoNombre.trim();
        if (trimmed) {
          doc.archivo = trimmed;
          doc.estado = 'Cargado';
        } else {
          doc.archivo = null;
          doc.estado = 'Pendiente';
        }
        renderizarResultados(record);
      }
    }

    if (action === 'eliminar') {
      const ok = confirm(`¿Eliminar documento "${doc.tipo}" del folio ${record.folio}?`);
      if (ok) {
        doc.archivo = null;
        doc.estado = 'Pendiente';
        renderizarResultados(record);
      }
    }
  });
})();
