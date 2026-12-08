export const SERVER_STORAGE = typeof document !== 'undefined'
  && document.querySelector('meta[name="passeport-storage"]')?.content === 'server';

export function createServerStorage({ fetcher = (...args) => fetch(...args), notify = () => {} } = {}) {
  let csrf = null, revision = null, latest = null, pending = null, failure = null, importFileLimit;
  async function request(path, options = {}) {
    const headers = { ...options.headers };
    if (options.body && !(options.body instanceof FormData)) headers['Content-Type'] = 'application/json';
    if (options.method && options.method !== 'GET') headers['X-Passeport-CSRF'] = csrf;
    const response = await fetcher(`/api${path}`, { credentials: 'same-origin', cache: 'no-store', ...options, headers });
    if (!response.ok) {
      const body = await response.json().catch(() => ({}));
      const error = new Error(body.error || `Le serveur a refusé la demande (${response.status}).`);
      error.status = response.status;
      throw error;
    }
    return options.blob ? response.blob() : response.json();
  }
  async function load() {
    const session = await request('/session'); csrf = session.csrf;
    importFileLimit = session.documentUploadLimits?.filesPerBatch;
    const workspace = await request('/workspace'); revision = workspace.revision;
    return { ...workspace, user: session.user };
  }
  async function drain() {
    try {
      while (latest) {
        const snapshot = latest; latest = null;
        const result = await request('/workspace', { method: 'PUT', body: JSON.stringify({ ...snapshot, revision }) });
        revision = result.revision;
      }
      failure = null; notify({ saving: false, error: null });
    } catch (error) {
      failure = error; notify({ saving: false, error: error.message }); throw error;
    } finally { pending = null; }
  }
  function save(snapshot) {
    latest = snapshot;
    if (failure) return;
    notify({ saving: true, error: null });
    if (!pending) {
      // A microtask ensures pending is assigned even when a test fetcher throws immediately.
      pending = Promise.resolve().then(drain);
      pending.catch(() => {});
    }
  }
  async function flush() { if (pending) await pending; if (failure) throw failure; }
  const bienPath = id => `/biens/${encodeURIComponent(String(id))}`;
  const repository = {
    server: true,
    async reviewContext() {
      await flush();
      const session = await request('/session'); csrf = session.csrf;
      const workspace = await request('/workspace');
      return { account: session.connectAccount, biens: workspace.biens };
    },
    get importFileLimit() { return importFileLimit; },
    async load(id) { await flush(); return request(`${bienPath(id)}/documents`); },
    async linkClient(id, client) { await flush(); return request(`${bienPath(id)}/client`, { method: 'POST', body: JSON.stringify(client) }); },
    async addFiles(id, files, category) {
      await flush(); const body = new FormData(); body.append('category', category); body.append('expectedCount', String(files.length));
      for (const file of files) body.append('files[]', file, file.name);
      const result = await request(`${bienPath(id)}/documents`, { method: 'POST', body });
      return { added: result.added.length, duplicates: result.duplicates.length };
    },
    async updateDocument(id, doc, patch) { await flush(); return request(`${bienPath(id)}/documents/${encodeURIComponent(doc)}`, { method: 'PATCH', body: JSON.stringify(patch) }); },
    async trashDocument(id, doc) { return repository.updateDocument(id, doc, { trashed: true }); },
    async restoreDocument(id, doc) { return repository.updateDocument(id, doc, { trashed: false }); },
    async deleteDocument(id, doc) { await flush(); return request(`${bienPath(id)}/documents/${encodeURIComponent(doc)}`, { method: 'DELETE', body: JSON.stringify({ confirm: true }) }); },
    async saveDocumentSettings(id, settings) { await flush(); return request(`${bienPath(id)}/document-settings`, { method: 'PUT', body: JSON.stringify(settings) }); },
    async getFile(id, doc) { await flush(); return request(`${bienPath(id)}/documents/${encodeURIComponent(doc)}/file`, { blob: true }); },
    async publications(id) { await flush(); return request(`${bienPath(id)}/report-publications`); },
    async publishReport(id, file) {
      await flush(); const body = new FormData(); body.append('publication', file, file.name); body.append('confirm', 'true');
      return request(`${bienPath(id)}/report-publications`, { method: 'POST', body });
    },
    async publicationSource(id, publication) { await flush(); return request(`${bienPath(id)}/report-publications/${encodeURIComponent(publication)}/source`, { blob: true }); },
    async shares(id) { await flush(); return request(`${bienPath(id)}/shares`); },
    async resolveRecipient(id, recipient) { await flush(); return request('/share-recipient', { method:'POST', body:JSON.stringify({bienId:String(id),recipient}) }); },
    async grantShare(id, recipient, revision, expectedRecipient) { await flush(); return request(`${bienPath(id)}/shares`, { method:'POST', body:JSON.stringify({recipient,revision,expectedRecipient,confirm:true}) }); },
    async revokeShare(id, share, revision) { return request(`${bienPath(id)}/shares/${encodeURIComponent(share)}`, { method:'DELETE', body:JSON.stringify({revision}) }); },
    async incomingShares() { return request('/shared'); },
    async reviews(id) { await flush(); return request(id == null ? '/report-reviews' : `${bienPath(id)}/report-reviews`); },
    async resolveReviewer(id, recipient) { await flush(); return request('/review-recipient', { method: 'POST', body: JSON.stringify({ bienId: String(id), recipient }) }); },
    async submitReview(id, file, recipient, expectedRecipient, revision) {
      await flush(); const body = new FormData();
      body.append('review', file, file.name); body.append('recipient', recipient); body.append('expectedRecipient', expectedRecipient);
      body.append('revision', String(revision)); body.append('confirm', 'true');
      return request(`${bienPath(id)}/report-reviews`, { method: 'POST', body });
    },
    async changeReview(id, body) { await flush(); return request(`/report-reviews/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify(body) }); },
    async prepareReviewPdf(id, pdf, revision, fromWordSha256) {
      await flush(); const body = new FormData();body.append('pdf', pdf, pdf.name);
      body.append('revision', String(revision));body.append('fromWordSha256', fromWordSha256);body.append('confirmLayout', 'true');
      return request(`/report-reviews/${encodeURIComponent(id)}/pdf`, { method: 'POST', body });
    },
    async reviewFile(id, kind) { return request(`/report-reviews/${encodeURIComponent(id)}/file/${encodeURIComponent(kind)}`, { blob: true }); },
    async sharedDocuments(share) { return request(`/shared/${encodeURIComponent(share)}`); },
    async sharedFile(share, document) { return request(`/shared/${encodeURIComponent(share)}/documents/${encodeURIComponent(document)}/file`, { blob:true }); },
    close() {},
  };
  return { load, save, flush, repository };
}

let updateStatus = () => {};
export const serverStorage = createServerStorage({ notify: status => updateStatus(status) });
export function persistLocal(key, value) { if (!SERVER_STORAGE) localStorage.setItem(key, value); }

export function attachServerStorage(store) {
  if (!SERVER_STORAGE) return;
  updateStatus = ({ saving, error }) => store.setState({ storageSaving: saving, storageError: error });
  store.subscribe((state, previous) => {
    if (state.storageReady && previous.storageReady
      && (state.biens !== previous.biens || state.tarifs !== previous.tarifs)) {
      serverStorage.save({ biens: state.biens, tarifs: state.tarifs });
    }
  });
  window.addEventListener('beforeunload', event => {
    const { storageSaving, storageError } = store.getState();
    if (storageSaving || storageError) { event.preventDefault(); event.returnValue = ''; }
  });
}

let hydration;
export function hydrateServer(store, initialTarifs) {
  hydration ??= serverStorage.load().then(({ biens, tarifs, user }) => {
    store.setState({ biens, tarifs: { ...initialTarifs, ...tarifs }, user, isAuthenticated: true,
      isLoading: false, storageReady: true, storageSaving: false, storageError: null });
  }).catch(error => store.setState({ isLoading: false, storageError: error.message }));
  return hydration;
}
