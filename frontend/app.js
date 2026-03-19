const UNDO_TIMEOUT = 8000;
let lastAction = null;

function qs(obj) {
  return Object.entries(obj)
    .filter(([, v]) => v !== undefined && v !== '' && v !== null)
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`)
    .join('&');
}

async function loadBooks(filters = {}) {
  const container = document.getElementById('books');
  // show loading row inside table if present, otherwise show text
  const existingTable = document.getElementById('books-table');
  if (existingTable) {
    const tb = existingTable.querySelector('tbody');
    if (tb) tb.innerHTML = '<tr><td colspan="7">Loading...</td></tr>';
  } else if (container) {
    container.textContent = 'Loading...';
  }

  try {
    const query = qs(filters);
    const url = '/api/books' + (query ? `?${query}` : '');
    const res = await fetch(url);
    if (!res.ok) throw new Error('Network response was not ok');
    const books = await res.json();
    const table = document.getElementById('books-table');
    if (!table) {
      container.innerHTML = '<div class="alert alert-danger">Books table not found in DOM.</div>';
      console.warn('books-table not found');
      return;
    }
    const tbody = table.querySelector('tbody');
    tbody.innerHTML = '';
    if (!books.length) {
      tbody.innerHTML = '<tr><td colspan="7">No books found.</td></tr>';
      container.classList.remove('text-muted');
      return;
    }
    books.forEach(b => {
      const tr = renderBookRow(b);
      tbody.appendChild(tr);
    });
    container.classList.remove('text-muted');
  } catch (err) {
    container.textContent = 'Failed to load books.';
    console.error(err);
  }
}
function renderBookRow(b) {
  const tr = document.createElement('tr');
  tr.dataset.id = b._id;
  const authorName = (b.author && typeof b.author === 'object' && b.author.name) ? b.author.name : (b.author || '');
  const genres = Array.isArray(b.genre) ? b.genre.join(', ') : (b.genre || '');

  const tdTitle = document.createElement('td'); tdTitle.className = 'info'; tdTitle.textContent = b.title;
  const tdAuthor = document.createElement('td'); tdAuthor.textContent = authorName;
  const tdGenres = document.createElement('td'); tdGenres.textContent = genres;
  const tdYear = document.createElement('td'); tdYear.textContent = b.year || '';
  const tdPrice = document.createElement('td'); tdPrice.textContent = b.price !== undefined ? `$${b.price}` : '';
  const tdAvail = document.createElement('td'); tdAvail.textContent = b.availability !== undefined ? (b.availability ? 'In stock' : 'Out') : '';
  const tdActions = document.createElement('td');
  tdActions.className = 'align-middle';
  const actionsWrap = document.createElement('div');
  actionsWrap.className = 'actions-wrap d-flex gap-2 align-items-center h-100';

  const btnEdit = document.createElement('button');
  btnEdit.type = 'button';
  btnEdit.className = 'btn btn-sm btn-outline-primary py-2';
  btnEdit.setAttribute('aria-label', 'Edit');
  btnEdit.title = 'Edit';
  btnEdit.innerHTML = '<i class="bi bi-pencil" aria-hidden="true"></i>';
  btnEdit.addEventListener('click', () => openEditModal(b));

  const btnDel = document.createElement('button');
  btnDel.type = 'button';
  btnDel.className = 'btn btn-sm btn-outline-danger py-2';
  btnDel.setAttribute('aria-label', 'Delete');
  btnDel.title = 'Delete';
  btnDel.innerHTML = '<i class="bi bi-trash" aria-hidden="true"></i>';
  btnDel.addEventListener('click', () => deleteBook(b));

  actionsWrap.appendChild(btnEdit);
  actionsWrap.appendChild(btnDel);
  tdActions.appendChild(actionsWrap);

  tr.appendChild(tdTitle);
  tr.appendChild(tdAuthor);
  tr.appendChild(tdGenres);
  tr.appendChild(tdYear);
  tr.appendChild(tdPrice);
  tr.appendChild(tdAvail);
  tr.appendChild(tdActions);

  return tr;
}

function openEditModal(book) {
  const modalEl = document.getElementById('editModal');
  const form = document.getElementById('edit-form');
  form.reset();
  form.elements['id'].value = book._id;
  form.elements['title'].value = book.title || '';
  const authorObj = (book.author && typeof book.author === 'object') ? book.author : { name: book.author };
  form.elements['authorName'].value = authorObj.name || '';
  form.elements['authorCountry'].value = authorObj.country || '';
  form.elements['authorBirthYear'].value = authorObj.birthYear || '';
  form.elements['authorAwards'].value = Array.isArray(authorObj.awards) ? authorObj.awards.map(a => a.year ? `${a.name}|${a.year}` : a.name).join(', ') : '';
  // set genres
  const sel = form.elements['genre'];
  Array.from(sel.options).forEach(o => { o.selected = Array.isArray(book.genre) && book.genre.includes(o.value); });
  form.elements['year'].value = book.year || '';
  form.elements['price'].value = book.price !== undefined ? book.price : '';
  form.elements['stock'].value = book.stock !== undefined ? book.stock : '';
  form.elements['isbn'].value = book.isbn || '';
  // show modal via bootstrap
  const modal = new bootstrap.Modal(modalEl);
  modal.show();

  // attach one-time submit handler
  const onSubmit = async (e) => {
    e.preventDefault();
    const fd = new FormData(form);
    const parsedGenres = fd.getAll('genre').map(s => s.trim()).filter(Boolean);
    const awardsRaw = (fd.get('authorAwards') || '').trim();
    const awards = awardsRaw ? awardsRaw.split(',').map(s => s.trim()).filter(Boolean).map(tok => {
      const parts = tok.split(/\||:/).map(p => p.trim());
      if (parts.length > 1 && !Number.isNaN(Number(parts[1]))) return { name: parts[0], year: Number(parts[1]) };
      return { name: parts[0] };
    }) : undefined;

    const payload = {
      title: (fd.get('title') || '').trim(),
      author: { name: (fd.get('authorName') || '').trim(), country: fd.get('authorCountry') || undefined, birthYear: fd.get('authorBirthYear') ? Number(fd.get('authorBirthYear')) : undefined, awards: awards },
      genre: parsedGenres.length ? parsedGenres : undefined,
      year: fd.get('year') || undefined,
      price: fd.get('price') ? Number(fd.get('price')) : undefined,
      stock: fd.get('stock') ? parseInt(fd.get('stock'), 10) : undefined,
      isbn: fd.get('isbn') || undefined
    };

    const before = book;
    try {
      const id = fd.get('id');
      const res = await fetch(`/api/books/${encodeURIComponent(id)}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
      if (!res.ok) { const err = await res.json().catch(() => ({})); throw new Error(err.error || 'Update failed'); }
      const updated = await res.json();
      lastAction = { type: 'edit', before: before, after: updated };
      loadBooks();
      modal.hide();
    } catch (err) {
      console.error(err);
      alert(err.message || 'Update failed');
    } finally {
      form.removeEventListener('submit', onSubmit);
    }
  };
  form.addEventListener('submit', onSubmit);
}

function bindUI() {
  const filterForm = document.getElementById('filter-form');
  const clearBtn = document.getElementById('clear-filters');
  const addForm = document.getElementById('add-form');
  const addMsg = document.getElementById('add-msg');
  const undoContainer = document.getElementById('undo');

  filterForm.addEventListener('submit', e => {
    e.preventDefault();
    const fd = new FormData(filterForm);
    const filters = {
      title: fd.get('title') || undefined,
      author: fd.get('author') || undefined,
      genre: fd.get('genre') || undefined,
      year: fd.get('year') || undefined,
      minPrice: fd.get('minPrice') || undefined,
      maxPrice: fd.get('maxPrice') || undefined,
      minRating: fd.get('minRating') || undefined,
      availability: fd.get('availability') ? 'true' : undefined,
      publisher: fd.get('publisher') || undefined
    };
    loadBooks(filters);
  });

  clearBtn.addEventListener('click', () => {
    filterForm.reset();
    loadBooks();
  });

  addForm.addEventListener('submit', async e => {
    e.preventDefault();
    addMsg.textContent = '';
    const fd = new FormData(addForm);
    const rawGenre = fd.get('genre') || '';
    // for add: getAll for multi-select (returns array)
    const rawGenres = fd.getAll('genre');
    const parsedGenre = rawGenres && rawGenres.length ? rawGenres.map(s => s.trim()).filter(Boolean) : undefined;

    const authorName = (fd.get('author') || '').trim();
    const authorCountry = (fd.get('authorCountry') || '').trim();
    const birthYearRaw = fd.get('birthYear');
    const awardsRaw = (fd.get('awards') || '').trim();
    const awards = awardsRaw ? awardsRaw.split(',').map(s => s.trim()).filter(Boolean).map(tok => {
      const parts = tok.split(/\||:/).map(p => p.trim());
      if (parts.length > 1 && !Number.isNaN(Number(parts[1]))) return { name: parts[0], year: Number(parts[1]) };
      return { name: parts[0] };
    }) : undefined;

    const payload = {
      title: (fd.get('title') || '').trim(),
      author: { name: authorName, country: authorCountry || undefined, birthYear: birthYearRaw ? Number(birthYearRaw) : undefined, awards: awards },
      genre: parsedGenre, // array or undefined
      year: fd.get('year') || undefined,
      price: fd.get('price') ? Number(fd.get('price')) : undefined,
      stock: fd.get('stock') ? parseInt(fd.get('stock'), 10) : undefined,
      isbn: fd.get('isbn') || undefined
    };

    if (!payload.title || !payload.author) {
      addMsg.textContent = 'Title and author are required.';
      return;
    }

    if (payload.price !== undefined && Number.isNaN(payload.price)) {
      addMsg.textContent = 'Price must be a number.';
      return;
    }
    if (payload.stock !== undefined && Number.isNaN(payload.stock)) {
      addMsg.textContent = 'Stock must be an integer.';
      return;
    }

    try {
      const res = await fetch('/api/books', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || 'Failed to add book');
      }
      const added = await res.json();
      addMsg.textContent = `Added: ${added.title}`;
      addForm.reset();
      loadBooks();

      setLastAction({ type: 'add', doc: added });
    } catch (err) {
      addMsg.textContent = err.message || 'Error';
      console.error(err);
    }
  });

  function setLastAction(action) {
    lastAction = action;
    showUndo(`${action.type} performed`, action);
  }

  function showUndo(msg, action) {
    undoContainer.innerHTML = '';
    const bar = document.createElement('div');
    bar.className = 'undo-bar';
    const m = document.createElement('div');
    m.className = 'msg';
    m.textContent = msg;
    bar.appendChild(m);
    const btn = document.createElement('button');
    btn.textContent = 'Undo';
    btn.addEventListener('click', async () => {
      await doUndo();
      undoContainer.innerHTML = '';
    });
    bar.appendChild(btn);
    undoContainer.appendChild(bar);

    clearTimeout(undoContainer._timeout);
    undoContainer._timeout = setTimeout(() => { undoContainer.innerHTML = ''; lastAction = null; }, UNDO_TIMEOUT);
  }

  async function doUndo() {
    if (!lastAction) return;
    try {
      if (lastAction.type === 'delete') {
        // re-insert document
        const doc = Object.assign({}, lastAction.doc);
        delete doc._id;
        await fetch('/api/books', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(doc) });
      } else if (lastAction.type === 'edit') {
        const before = lastAction.before;
        await fetch(`/api/books/${encodeURIComponent(before._id)}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(before) });
      } else if (lastAction.type === 'add') {
        const added = lastAction.doc;
        await fetch(`/api/books/${encodeURIComponent(added._id)}`, { method: 'DELETE' });
      }
      loadBooks();
    } catch (err) {
      console.error('Undo failed', err);
    } finally {
      lastAction = null;
    }
  }

  // Add a new genre option to all genre <select> controls (case-insensitive de-dup)
  function addGenreToSelects(name, opts = {}) {
    if (!name) return null;
    const val = String(name).trim();
    if (!val) return null;
    const selects = document.querySelectorAll('select[name="genre"]');
    const lc = val.toLowerCase();
    let added = false;
    selects.forEach(sel => {
      const exists = Array.from(sel.options).some(o => o.value.toLowerCase() === lc);
      if (!exists) {
        const option = document.createElement('option');
        option.value = val;
        option.textContent = val;
        sel.appendChild(option);
        added = true;
      }
      if (opts.selectOn && (opts.selectOn === sel || (typeof opts.selectOn === 'string' && sel.matches(opts.selectOn)))) {
        Array.from(sel.options).forEach(o => { if (o.value.toLowerCase() === lc) o.selected = true; });
      }
      try { sel.dispatchEvent(new Event('change', { bubbles: true })); } catch (e) {}
    });
    return added;
  }

  function wireGenreButtons() {
    const filterInput = document.getElementById('new-genre-filter');
    const filterBtn = document.getElementById('add-genre-filter');
    if (filterBtn && filterInput) filterBtn.addEventListener('click', () => {
      const v = filterInput.value;
      if (!v) return;
      const sel = document.querySelector('#filter-form select[name="genre"]');
      const added = addGenreToSelects(v, { selectOn: sel });
      filterInput.value = '';
      if (added) loadBooks();
    });

    const addInput = document.getElementById('new-genre-add');
    const addBtn = document.getElementById('add-genre-add');
    if (addBtn && addInput) addBtn.addEventListener('click', () => {
      const v = addInput.value;
      if (!v) return;
      const sel = document.querySelector('#add-form select[name="genre"]');
      addGenreToSelects(v, { selectOn: sel });
      addInput.value = '';
    });

    const modalInput = document.getElementById('new-genre-modal');
    const modalBtn = document.getElementById('add-genre-modal');
    if (modalBtn && modalInput) modalBtn.addEventListener('click', () => {
      const v = modalInput.value;
      if (!v) return;
      const modalSelect = document.querySelector('#editModal select[name="genre"]') || document.querySelector('#edit-form select[name="genre"]');
      addGenreToSelects(v, { selectOn: modalSelect });
      modalInput.value = '';
    });
  }

  // initialize genre add buttons
  wireGenreButtons();
}

async function deleteBook(book) {
  if (!confirm('Delete this book?')) return;
  try {
    const res = await fetch(`/api/books/${encodeURIComponent(book._id)}`, { method: 'DELETE' });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || 'Delete failed');
    }
    setTimeout(() => loadBooks(), 50);
    // store action for undo
    lastAction = { type: 'delete', doc: book };
    // show undo
    const bar = document.createElement('div');
    bar.className = 'undo-bar';
    const m = document.createElement('div');
    m.className = 'msg';
    m.textContent = 'Book deleted';
    bar.appendChild(m);
    const btn = document.createElement('button');
    btn.textContent = 'Undo';
    btn.addEventListener('click', async () => {
      await (async () => {
        const doc = Object.assign({}, book);
        delete doc._id;
        await fetch('/api/books', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(doc) });
        loadBooks();
        lastAction = null;
        document.getElementById('undo').innerHTML = '';
      })();
    });
    const undoContainer = document.getElementById('undo');
    undoContainer.innerHTML = '';
    undoContainer.appendChild(bar);
    clearTimeout(undoContainer._timeout);
    undoContainer._timeout = setTimeout(() => { undoContainer.innerHTML = ''; lastAction = null; }, UNDO_TIMEOUT);
  } catch (err) {
    console.error(err);
    alert(err.message || 'Delete failed');
  }
}

function startInlineEdit(li, book) {
  const originalHTML = li.innerHTML;
  li.innerHTML = '';

  const fTitle = document.createElement('input');
  fTitle.type = 'text';
  fTitle.value = book.title || '';
  fTitle.required = true;

  const fAuthor = document.createElement('input');
  fAuthor.type = 'text';
  fAuthor.value = book.author || '';
  fAuthor.required = true;

  // genre multi-select
  const fGenre = document.createElement('select');
  fGenre.multiple = true;
  const genreOptions = ['Fantasy','Adventure','Dystopian','Political Fiction','Programming','Software Engineering','Test'];
  genreOptions.forEach(opt => {
    const o = document.createElement('option');
    o.value = opt;
    o.textContent = opt;
    if (Array.isArray(book.genre) && book.genre.includes(opt)) o.selected = true;
    fGenre.appendChild(o);
  });

  const fYear = document.createElement('input');
  fYear.type = 'number';
  fYear.value = book.year || '';

  const fPrice = document.createElement('input');
  fPrice.type = 'number';
  fPrice.step = '0.01';
  fPrice.value = book.price !== undefined ? book.price : '';

  const fStock = document.createElement('input');
  fStock.type = 'number';
  fStock.value = book.stock !== undefined ? book.stock : '';

  const fIsbn = document.createElement('input');
  fIsbn.type = 'text';
  fIsbn.value = book.isbn || '';

  const btnSave = document.createElement('button');
  btnSave.textContent = 'Save';
  const btnCancel = document.createElement('button');
  btnCancel.textContent = 'Cancel';

  li.appendChild(fTitle);
  li.appendChild(fAuthor);
  li.appendChild(fGenre);
  li.appendChild(fYear);
  li.appendChild(fPrice);
  li.appendChild(fStock);
  li.appendChild(fIsbn);
  li.appendChild(btnSave);
  li.appendChild(btnCancel);

  btnCancel.addEventListener('click', () => { li.innerHTML = originalHTML; });

  btnSave.addEventListener('click', async () => {
    const title = (fTitle.value || '').trim();
    const author = (fAuthor.value || '').trim();
    const selected = Array.from(fGenre.selectedOptions || []).map(o => o.value).filter(Boolean);
    const genre = selected.length ? selected : undefined;
    const year = fYear.value || undefined;
    const price = fPrice.value ? Number(fPrice.value) : undefined;
    const stock = fStock.value ? parseInt(fStock.value, 10) : undefined;
    const isbn = fIsbn.value || undefined;
    if (!title || !author) { alert('Title and author required'); return; }

    const payload = { title, author, genre: genre || undefined, year: year || undefined, price: price || undefined, stock: stock || undefined, isbn: isbn || undefined };
    try {
      const res = await fetch(`/api/books/${encodeURIComponent(book._id)}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
      if (!res.ok) { const err = await res.json().catch(() => ({})); throw new Error(err.error || 'Update failed'); }
      const updated = await res.json();
      // set last action for undo
      lastAction = { type: 'edit', before: book, after: updated };
      document.getElementById('undo').innerHTML = '';
      const bar = document.createElement('div');
      bar.className = 'undo-bar';
      const m = document.createElement('div'); m.className = 'msg'; m.textContent = 'Book updated'; bar.appendChild(m);
      const btn = document.createElement('button'); btn.textContent = 'Undo';
      btn.addEventListener('click', async () => { await fetch(`/api/books/${encodeURIComponent(book._id)}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(book) }); loadBooks(); lastAction = null; document.getElementById('undo').innerHTML = ''; });
      bar.appendChild(btn);
      const undoContainer = document.getElementById('undo'); undoContainer.appendChild(bar);
      clearTimeout(undoContainer._timeout);
      undoContainer._timeout = setTimeout(() => { undoContainer.innerHTML = ''; lastAction = null; }, UNDO_TIMEOUT);

      loadBooks();
    } catch (err) {
      console.error(err);
      alert(err.message || 'Update failed');
      li.innerHTML = originalHTML;
    }
  });
}

document.addEventListener('DOMContentLoaded', () => {
  bindUI();
  loadBooks();
});
