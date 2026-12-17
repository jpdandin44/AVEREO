import { useEffect, useRef, useState } from 'react';

export function useQuery() {
  const active = useRef(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  function reset() {
    active.current?.abort();
    active.current = null;
    setBusy(false);
    setFailed(false);
  }
  useEffect(() => () => active.current?.abort(), []);
  async function send(input, accept) {
    reset();
    const controller = new AbortController();
    active.current = controller;
    setBusy(true);
    try {
      const endpoint = import.meta.env.MODE === 'rapport-local' ? '/api/building'
        : document.querySelector('meta[name="avereo-light"]') ? '/light/building.php' : '/api/building.php';
      const response = await fetch(endpoint, { method: 'POST', signal: controller.signal,
        headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(input), cache: 'no-store' });
      if (!response.ok) throw new Error();
      const payload = await response.json();
      if (!controller.signal.aborted) accept(payload);
    } catch { if (!controller.signal.aborted) setFailed(true); }
    finally { if (!controller.signal.aborted) setBusy(false); }
  }
  return { send, busy, failed, reset };
}
