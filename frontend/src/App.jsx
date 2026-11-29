import { useEffect, useMemo, useRef, useState } from 'react';
import { api } from './api';

const CONFIG = {
  libros: {
    singular: 'libro',
    plural: 'libros',
    person: 'autor',
    endpoint: '/api/libros/',
    hero: ['Cada historia', 'tiene su lugar.'],
    subtitle: 'Organiza los libros que te acompañan y vuelve a encontrarlos cuando quieras.',
    search: 'Buscar por título o autor...',
  },
  canciones: {
    singular: 'canción',
    plural: 'canciones',
    person: 'artista',
    endpoint: '/api/canciones/',
    hero: ['La banda sonora', 'de tus días.'],
    subtitle: 'Guarda las canciones que te mueven y tenlas siempre a mano.',
    search: 'Buscar por título, artista o género...',
  },
};

const EMPTY_RECORDS = { libros: [], canciones: [] };
const EMPTY_LOADED = { libros: false, canciones: false };
const EMPTY_FORM = { titulo: '', person: '', anio: '', genero: '', portada: '' };
const PAGE_SIZE = 6;

function titleCase(value) {
  return value[0].toUpperCase() + value.slice(1);
}

function normalizeSearch(value) {
  return String(value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase('es')
    .trim();
}

function isValidHttpUrl(value) {
  if (!value) return false;
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

function CollectionCard({ item, section, onEdit, onDelete, onSelectFilter, activeFilter, index }) {
  const [coverFailed, setCoverFailed] = useState(false);
  const config = CONFIG[section];

  useEffect(() => {
    setCoverFailed(false);
  }, [item.portada]);

  return (
    <article className="item-card" style={{ '--card-index': index }}>
      <div className={`card-art ${section === 'libros' ? 'book-art' : 'music-art'}`} aria-hidden="true">
        {item.portada && !coverFailed
          ? <img className="card-cover" src={item.portada} alt={`Portada de ${item.titulo}`} loading="lazy" onError={() => setCoverFailed(true)} />
          : <span className="artwork-glyph">{section === 'libros' ? '▤' : '♫'}</span>}
        <span className="card-type">{section === 'libros' ? 'LIBRO' : 'CANCIÓN'}</span>
      </div>
      <div className="card-body">
        <div className="card-year">{item.anio}</div>
        <h3 className="card-title">{item.titulo}</h3>
        <p className="card-person">{item[config.person]}</p>
        {section === 'canciones' && (
          <button
            className={`genre-tag ${activeFilter === item.genero ? 'active' : ''}`}
            type="button"
            aria-pressed={activeFilter === item.genero}
            aria-label={`Filtrar por género ${item.genero}`}
            onClick={() => onSelectFilter(item.genero)}
          >
            {item.genero}
          </button>
        )}
        <div className="card-actions">
          <button className="action-button" type="button" aria-label={`Editar ${config.singular}: ${item.titulo}`} onClick={() => onEdit(item)}>Editar</button>
          <button className="action-button danger-action" type="button" aria-label={`Eliminar ${config.singular}: ${item.titulo}`} onClick={() => onDelete(item)}>Eliminar</button>
        </div>
      </div>
    </article>
  );
}

function App() {
  const [section, setSection] = useState(() => CONFIG[window.location.hash.slice(1)] ? window.location.hash.slice(1) : 'libros');
  const [records, setRecords] = useState(EMPTY_RECORDS);
  const [loaded, setLoaded] = useState(EMPTY_LOADED);
  const [connection, setConnection] = useState('connecting');
  const [loading, setLoading] = useState(true);
  const [connectionError, setConnectionError] = useState('');
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('');
  const [sort, setSort] = useState('recent');
  const [page, setPage] = useState(1);
  const [reloadVersion, setReloadVersion] = useState(0);
  const [editingItem, setEditingItem] = useState(undefined);
  const [deletingItem, setDeletingItem] = useState(null);
  const [formData, setFormData] = useState(EMPTY_FORM);
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [feedback, setFeedback] = useState('');
  const [toast, setToast] = useState('');
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [previewFailed, setPreviewFailed] = useState(false);
  const editorRef = useRef(null);
  const deleteRef = useRef(null);
  const searchInputRef = useRef(null);
  const config = CONFIG[section];

  useEffect(() => {
    let active = true;
    setLoading(true);
    setConnectionError('');
    setFeedback('');

    api(config.endpoint)
      .then((data) => {
        if (!active) return;
        const items = Array.isArray(data) ? data : Array.isArray(data?.results) ? data.results : [];
        setRecords((current) => ({ ...current, [section]: items }));
        setLoaded((current) => ({ ...current, [section]: true }));
        setConnection('online');
      })
      .catch((error) => {
        if (!active) return;
        setConnection('offline');
        setLoaded((current) => ({ ...current, [section]: false }));
        setConnectionError(error.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => { active = false; };
  }, [config.endpoint, reloadVersion, section]);

  useEffect(() => {
    if (editorRef.current) {
      if (editingItem !== undefined && !editorRef.current.open) editorRef.current.showModal();
      else if (editingItem === undefined && editorRef.current.open) editorRef.current.close();
    }
  }, [editingItem]);

  useEffect(() => {
    if (deleteRef.current) {
      if (deletingItem && !deleteRef.current.open) deleteRef.current.showModal();
      else if (!deletingItem && deleteRef.current.open) deleteRef.current.close();
    }
  }, [deletingItem]);

  useEffect(() => {
    if (!toast) return undefined;
    const timer = window.setTimeout(() => setToast(''), 3500);
    return () => window.clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    const handleHashChange = () => {
      const nextSection = window.location.hash.slice(1);
      if (!CONFIG[nextSection]) return;
      setSection(nextSection);
      setSearch('');
      setFilter('');
      setSort('recent');
      setPage(1);
    };
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  useEffect(() => {
    setPreviewFailed(false);
  }, [formData.portada]);

  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key !== '/' || event.ctrlKey || event.metaKey || event.altKey) return;
      if (editingItem !== undefined || deletingItem) return;
      const target = event.target;
      if (target && (['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) || target.isContentEditable)) return;
      event.preventDefault();
      searchInputRef.current?.focus();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [deletingItem, editingItem]);

  const filterOptions = useMemo(() => {
    const field = section === 'canciones' ? 'genero' : config.person;
    return [...new Set(records[section].map((item) => String(item[field] ?? '').trim()).filter(Boolean))]
      .sort((a, b) => a.localeCompare(b, 'es'));
  }, [config.person, records, section]);

  const collectionSummary = useMemo(() => {
    const items = records[section];
    if (!items.length) return null;
    const years = items.map((item) => Number(item.anio)).filter(Number.isFinite);
    const minYear = years.length ? Math.min(...years) : null;
    const maxYear = years.length ? Math.max(...years) : null;
    const yearSpan = minYear === null ? '' : minYear === maxYear ? String(minYear) : `${minYear}–${maxYear}`;
    return {
      total: items.length,
      uniqueCount: filterOptions.length,
      yearSpan,
    };
  }, [filterOptions.length, records, section]);

  const visibleRecords = useMemo(() => {
    const query = normalizeSearch(search);
    const filterField = section === 'canciones' ? 'genero' : config.person;
    const matching = records[section].filter((item) => {
      const matchesSearch = [item.titulo, item[config.person], item.genero]
        .some((value) => normalizeSearch(value).includes(query));
      return matchesSearch && (!filter || String(item[filterField] ?? '') === filter);
    });
    if (sort === 'title') matching.sort((a, b) => a.titulo.localeCompare(b.titulo, 'es'));
    else if (sort === 'title-desc') matching.sort((a, b) => b.titulo.localeCompare(a.titulo, 'es'));
    else if (sort === 'year') matching.sort((a, b) => Number(b.anio) - Number(a.anio) || Number(b.id) - Number(a.id));
    else if (sort === 'year-asc') matching.sort((a, b) => Number(a.anio) - Number(b.anio) || Number(a.id) - Number(b.id));
    else matching.sort((a, b) => Number(b.id) - Number(a.id));
    return matching;
  }, [config.person, filter, records, search, section, sort]);

  const totalPages = Math.max(1, Math.ceil(visibleRecords.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const firstIndex = (currentPage - 1) * PAGE_SIZE;
  const pageRecords = visibleRecords.slice(firstIndex, firstIndex + PAGE_SIZE);
  const refining = search.trim().length > 0 || filter.length > 0;

  function changeSection(nextSection) {
    if (!CONFIG[nextSection]) return;
    setSection(nextSection);
    setSearch('');
    setFilter('');
    setSort('recent');
    setPage(1);
    history.replaceState(null, '', `#${nextSection}`);
  }

  function openEditor(item = null) {
    setEditingItem(item);
    setFormData(item
      ? { titulo: item.titulo, person: item[config.person], anio: String(item.anio), genero: item.genero || '', portada: item.portada || '' }
      : { ...EMPTY_FORM });
    setFieldErrors({});
    setFormError('');
    setPreviewFailed(false);
  }

  function closeEditor() {
    setEditingItem(undefined);
    setFieldErrors({});
    setFormError('');
    setPreviewFailed(false);
  }

  function validateForm() {
    const errors = {};
    if (!formData.titulo.trim()) errors.titulo = 'Escribe un título.';
    if (!formData.person.trim()) errors.person = 'Este campo es obligatorio.';
    const yearValue = Number(formData.anio);
    if (!formData.anio.trim() || !Number.isSafeInteger(yearValue)) {
      errors.anio = 'Escribe un año entero.';
    } else if (yearValue < 1 || yearValue > 2100) {
      errors.anio = 'Escribe un año entre 1 y 2100.';
    }
    if (section === 'canciones' && !formData.genero.trim()) errors.genero = 'Escribe un género.';
    const coverUrl = formData.portada.trim();
    if (coverUrl && !isValidHttpUrl(coverUrl)) {
      errors.portada = 'Escribe una URL válida que empiece con http:// o https://.';
    }
    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  }

  async function save(event) {
    event.preventDefault();
    setFormError('');
    if (!validateForm()) return;

    const payload = {
      titulo: formData.titulo.trim(),
      [config.person]: formData.person.trim(),
      anio: Number(formData.anio),
      portada: formData.portada.trim(),
      ...(section === 'canciones' ? { genero: formData.genero.trim() } : {}),
    };
    setSaving(true);
    try {
      await api(editingItem ? `${config.endpoint}${editingItem.id}/` : config.endpoint, {
        method: editingItem ? 'PUT' : 'POST',
        body: JSON.stringify(payload),
      });
      closeEditor();
      const participle = editingItem ? 'actualizado' : 'añadido';
      setToast(`${titleCase(config.singular)} ${section === 'canciones' ? participle.replace(/o$/, 'a') : participle}.`);
      setReloadVersion((version) => version + 1);
    } catch (error) {
      setFormError(error.message);
      const errors = {};
      for (const [name, value] of Object.entries(error.fields || {})) {
        const fieldName = name === config.person ? 'person' : name;
        if (['titulo', 'person', 'anio', 'genero', 'portada'].includes(fieldName)) {
          errors[fieldName] = Array.isArray(value) ? value.join(' ') : String(value);
        }
      }
      setFieldErrors(errors);
    } finally {
      setSaving(false);
    }
  }

  async function confirmDelete() {
    if (!deletingItem) return;
    setDeleting(true);
    try {
      await api(`${config.endpoint}${deletingItem.id}/`, { method: 'DELETE' });
      setDeletingItem(null);
      const participle = section === 'canciones' ? 'eliminada' : 'eliminado';
      setToast(`${titleCase(config.singular)} ${participle}.`);
      setReloadVersion((version) => version + 1);
    } catch (error) {
      setDeletingItem(null);
      setFeedback(error.message);
    } finally {
      setDeleting(false);
    }
  }

  function setFormField(name, value) {
    setFormData((current) => ({ ...current, [name]: value }));
    setFieldErrors((current) => ({ ...current, [name]: '' }));
  }

  return (
    <div className="app-shell">
      <aside className="sidebar" aria-label="Navegación principal">
        <a className="brand" href="/" aria-label="Archivo, inicio">
          <span className="brand-mark" aria-hidden="true">A<span className="brand-dot">.</span></span>
          <span className="brand-copy"><strong>archivo</strong><small>Tu colección, en orden.</small></span>
        </a>
        <p className="sidebar-label">COLECCIÓN</p>
        <nav className="nav-list" aria-label="Secciones">
          {Object.keys(CONFIG).map((key) => (
            <button key={key} className={`nav-item ${section === key ? 'active' : ''}`} type="button" aria-current={section === key ? 'page' : undefined} onClick={() => changeSection(key)}>
              <span className="nav-icon" aria-hidden="true">{key === 'libros' ? '▤' : '♫'}</span>
              <span>{titleCase(key)}</span>
              <span className="nav-count">{records[key].length}</span>
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className={`connection ${connection === 'offline' ? 'offline' : ''}`} role="status">
            <span className="status-dot" />
            <span>{connection === 'connecting' ? 'Conectando con la API' : connection === 'online' ? 'API conectada' : 'API sin conexión'}</span>
          </div>
          <a href="https://github.com/javocccc/LabApiRest" target="_blank" rel="noopener noreferrer" className="backend-link">Ver repositorio backend <span aria-hidden="true">↗</span></a>
        </div>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <div className="breadcrumb"><span>Mi espacio</span><span className="breadcrumb-separator">/</span><strong>{titleCase(config.plural)}</strong></div>
          <span className="topbar-badge">LAB API REST</span>
        </header>
        <div className="page-body">
          <section className="hero" aria-labelledby="page-title">
            <div className="hero-copy">
              <div className="eyebrow"><span className="eyebrow-line" /> TU ARCHIVO PERSONAL</div>
              <h1 id="page-title">{config.hero[0]}<br /><em>{config.hero[1]}</em></h1>
              <p>{config.subtitle}</p>
              <button className="button button-primary" type="button" onClick={() => openEditor()}><span aria-hidden="true">＋</span> Añadir {config.singular}</button>
            </div>
            <div className="hero-art" aria-hidden="true">
              <div className="art-sun" /><div className="art-arch" />
              <div className="art-book book-one" /><div className="art-book book-two" /><div className="art-book book-three" />
              <span className="art-spark spark-one">✦</span><span className="art-spark spark-two">✳</span>
            </div>
          </section>

          <section className="collection" aria-labelledby="collection-title">
            <div className="section-heading">
              <div><p className="overline">EXPLORA TU COLECCIÓN</p><h2 id="collection-title">Tus {config.plural} <span className="title-count">{refining ? `${visibleRecords.length} de ${records[section].length}` : records[section].length}</span></h2></div>
              <button className="button button-outline" type="button" onClick={() => openEditor()}><span aria-hidden="true">＋</span> {section === 'canciones' ? 'Nueva' : 'Nuevo'} {config.singular}</button>
            </div>
            {!loading && loaded[section] && collectionSummary && (
              <div className="collection-stats" aria-label="Resumen de la colección">
                <span className="stat-pill"><strong>{collectionSummary.total}</strong> {collectionSummary.total === 1 ? config.singular : config.plural}</span>
                <span className="stat-pill"><strong>{collectionSummary.uniqueCount}</strong> {section === 'canciones' ? (collectionSummary.uniqueCount === 1 ? 'género' : 'géneros') : (collectionSummary.uniqueCount === 1 ? 'autor' : 'autores')}</span>
                {collectionSummary.yearSpan && <span className="stat-pill">Años <strong>{collectionSummary.yearSpan}</strong></span>}
              </div>
            )}
            <div className="toolbar">
              <label className="search-field">
                <span aria-hidden="true">⌕</span><span className="sr-only">Buscar en la colección</span>
                <input ref={searchInputRef} type="search" value={search} placeholder={config.search} autoComplete="off" onChange={(event) => { setSearch(event.target.value); setPage(1); }} />
                {search.trim() && <button className="search-clear" type="button" aria-label="Limpiar búsqueda" onClick={() => { setSearch(''); setPage(1); }}>×</button>}
              </label>
              <div className="toolbar-actions">
                <label className="filter-field"><span>Filtrar:</span><select aria-label="Filtrar colección" value={filter} onChange={(event) => { setFilter(event.target.value); setPage(1); }}><option value="">{section === 'canciones' ? 'Todos los géneros' : 'Todos los autores'}</option>{filterOptions.map((option) => <option key={option} value={option}>{option}</option>)}</select></label>
                <label className="sort-field"><span>Ordenar:</span><select aria-label="Ordenar colección" value={sort} onChange={(event) => { setSort(event.target.value); setPage(1); }}><option value="recent">Más recientes</option><option value="title">Título A–Z</option><option value="title-desc">Título Z–A</option><option value="year">Año más nuevo</option><option value="year-asc">Año más antiguo</option></select></label>
              </div>
            </div>
            {refining && (
              <div className="active-filters" aria-label="Filtros activos">
                {search.trim() && (
                  <span className="filter-chip">
                    Búsqueda: “{search.trim()}”
                    <button type="button" aria-label="Quitar búsqueda" onClick={() => { setSearch(''); setPage(1); }}>×</button>
                  </span>
                )}
                {filter && (
                  <span className="filter-chip">
                    {section === 'canciones' ? 'Género' : 'Autor'}: {filter}
                    <button type="button" aria-label="Quitar filtro" onClick={() => { setFilter(''); setPage(1); }}>×</button>
                  </span>
                )}
                <button className="active-filters-clear" type="button" onClick={() => { setSearch(''); setFilter(''); setPage(1); }}>Limpiar todo</button>
              </div>
            )}
            {feedback && <div className="feedback" role="status">{feedback}</div>}
            {connectionError && <div className="connection-error" role="alert"><div className="error-icon" aria-hidden="true">!</div><div><strong>No pudimos cargar la colección</strong><p>{connectionError}</p></div><button className="button button-outline" type="button" onClick={() => setReloadVersion((version) => version + 1)}>Reintentar</button></div>}
            {loading && <div className="loading-state" role="status"><span className="loading-spinner" aria-hidden="true" /><span>Cargando colección...</span></div>}
            {!loading && <div className="item-grid" aria-live="polite">
              {pageRecords.map((item, index) => <CollectionCard key={item.id} item={item} section={section} index={firstIndex + index} activeFilter={filter} onSelectFilter={(value) => { setFilter((current) => (current === value ? '' : value)); setPage(1); }} onEdit={openEditor} onDelete={setDeletingItem} />)}
            </div>}
            {!loading && visibleRecords.length > PAGE_SIZE && <nav className="pagination" aria-label="Paginación de la colección">
              <button className="pagination-button" type="button" aria-label="Página anterior" disabled={currentPage <= 1} onClick={() => setPage(currentPage - 1)}>← Anterior</button>
              <span className="page-info">Página {currentPage} de {totalPages}</span>
              <button className="pagination-button" type="button" aria-label="Página siguiente" disabled={currentPage >= totalPages} onClick={() => setPage(currentPage + 1)}>Siguiente →</button>
            </nav>}
            {!loading && loaded[section] && visibleRecords.length === 0 && <div className="empty-state">
              <div className="empty-icon" aria-hidden="true">{refining ? '⌕' : section === 'libros' ? '▤' : '♫'}</div>
              <h3>{refining ? 'No encontramos resultados' : `Todavía no hay ${config.plural}`}</h3>
              <p>{refining ? 'Prueba con otra palabra o cambia los filtros.' : `Añade ${config.singular === 'canción' ? 'la primera' : 'el primero'} para comenzar tu archivo.`}</p>
              <div className="empty-actions">
                {!refining && <button className="button button-primary" type="button" onClick={() => openEditor()}>Añadir {config.singular}</button>}
                {refining && <button className="button button-outline" type="button" onClick={() => { setSearch(''); setFilter(''); setPage(1); }}>Limpiar búsqueda y filtros</button>}
              </div>
            </div>}
          </section>
        </div>
      </main>

      <dialog ref={editorRef} className="editor-dialog" aria-labelledby="dialog-title" onClose={() => setEditingItem(undefined)}>
        <form noValidate onSubmit={save}>
          <div className="dialog-top"><div><p className="overline">TU COLECCIÓN</p><h2 id="dialog-title">{editingItem ? 'Editar' : 'Añadir'} {config.singular}</h2></div><button className="icon-button close-button" type="button" aria-label="Cerrar" onClick={closeEditor}>×</button></div>
          <div className="field"><label htmlFor="field-titulo">Título <span>*</span></label><input id="field-titulo" name="titulo" maxLength="200" required placeholder="Escribe el título" value={formData.titulo} aria-invalid={Boolean(fieldErrors.titulo)} onChange={(event) => setFormField('titulo', event.target.value)} /><small className="field-error">{fieldErrors.titulo}</small></div>
          <div className="field"><label htmlFor="field-person">{titleCase(config.person)} <span>*</span></label><input id="field-person" name="person" maxLength="200" required placeholder={config.person === 'autor' ? 'Nombre del autor' : 'Nombre del artista'} value={formData.person} aria-invalid={Boolean(fieldErrors.person)} onChange={(event) => setFormField('person', event.target.value)} /><small className="field-error">{fieldErrors.person}</small></div>
          <div className="field-row">
            <div className="field"><label htmlFor="field-anio">Año <span>*</span></label><input id="field-anio" name="anio" type="number" step="1" required placeholder="Ej. 2020" value={formData.anio} aria-invalid={Boolean(fieldErrors.anio)} onChange={(event) => setFormField('anio', event.target.value)} /><small className="field-error">{fieldErrors.anio}</small></div>
            {section === 'canciones' && <div className="field"><label htmlFor="field-genero">Género <span>*</span></label><input id="field-genero" name="genero" maxLength="100" required placeholder="Ej. Rock" value={formData.genero} aria-invalid={Boolean(fieldErrors.genero)} onChange={(event) => setFormField('genero', event.target.value)} /><small className="field-error">{fieldErrors.genero}</small></div>}
          </div>
          <div className="field">
            <label htmlFor="field-portada">URL de portada</label>
            <input id="field-portada" name="portada" type="url" maxLength="500" placeholder="https://ejemplo.com/portada.jpg" value={formData.portada} aria-invalid={Boolean(fieldErrors.portada)} onChange={(event) => setFormField('portada', event.target.value)} />
            <small className="field-error">{fieldErrors.portada}</small>
            {isValidHttpUrl(formData.portada.trim()) && (
              <div className="cover-preview">
                {!previewFailed
                  ? <img src={formData.portada.trim()} alt="Vista previa de portada" onError={() => setPreviewFailed(true)} />
                  : <span className="cover-preview-fallback">No se pudo cargar la vista previa de esta imagen.</span>}
              </div>
            )}
          </div>
          {formError && <div className="form-error" role="alert">{formError}</div>}
          <div className="dialog-actions"><button className="button button-ghost" type="button" onClick={closeEditor}>Cancelar</button><button className="button button-primary" type="submit" disabled={saving}>{saving ? 'Guardando...' : editingItem ? 'Guardar cambios' : `Guardar ${config.singular}`}</button></div>
        </form>
      </dialog>

      <dialog ref={deleteRef} className="delete-dialog" aria-labelledby="delete-title" onClose={() => setDeletingItem(null)}>
        <div className="delete-symbol" aria-hidden="true">!</div><h2 id="delete-title">¿Eliminar este elemento?</h2>
        <p>{deletingItem && `Se eliminará “${deletingItem.titulo}” de tu colección. Esta acción no se puede deshacer.`}</p>
        <div className="dialog-actions"><button className="button button-ghost" type="button" onClick={() => setDeletingItem(null)}>Cancelar</button><button className="button button-danger" type="button" disabled={deleting} onClick={confirmDelete}>{deleting ? 'Eliminando...' : 'Eliminar'}</button></div>
      </dialog>
      {toast && <div className="toast" role="status" aria-live="polite">{toast}</div>}
    </div>
  );
}

export default App;
