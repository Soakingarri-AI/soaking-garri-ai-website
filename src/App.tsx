// src/pages/MemeGenerator.tsx
import { useEffect, useState } from 'react';

type Asset = { asset_id: string; kind: 'image' | 'clip'; preview_url: string };
type Position = 'top' | 'middle' | 'bottom';

const AUTH_ME_URL = 'https://api.soakingarri.com/api/v1/auth/me';

export default function MemeGeneratorPage() {
  const [checking, setChecking] = useState(true);
  const [signedIn, setSignedIn] = useState(false);
  const [kind, setKind] = useState<'image' | 'clip'>('image');
  const [assets, setAssets] = useState<Asset[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [text, setText] = useState('');
  const [position, setPosition] = useState<Position>('bottom');
  const [status, setStatus] = useState('');
  const [outputUrl, setOutputUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Check sign-in first. Signed-out visitors never see the tool.
  useEffect(() => {
    fetch(AUTH_ME_URL, { credentials: 'include' })
      .then(r => setSignedIn(r.ok))
      .catch(() => setSignedIn(false))
      .finally(() => setChecking(false));
  }, []);

  useEffect(() => {
    if (!signedIn) return;
    setSelected(null);
    fetch(`/api/memegen/assets?kind=${kind}`, { credentials: 'include' })
      .then(r => { if (!r.ok) throw new Error(`Could not load assets (${r.status})`); return r.json(); })
      .then(d => setAssets(d.assets))
      .catch(e => setError(e.message));
  }, [kind, signedIn]);

  async function createMeme() {
    if (!selected) return;
    setError(null); setOutputUrl(null); setStatus('queued');
    const headers = { 'Content-Type': 'application/json' };

    const res = await fetch('/api/memegen/memes', {
      method: 'POST', headers, credentials: 'include',
      body: JSON.stringify({ asset_id: selected, text, position }),
    });
    if (!res.ok) { setError(`Could not create the meme (${res.status}).`); setStatus(''); return; }
    const { id } = await res.json();

    // Clips take minutes, so poll for up to about 15 minutes
    for (let i = 0; i < 300; i++) {
      await new Promise(r => setTimeout(r, 3000));
      const s = await fetch(`/api/memegen/memes/${id}`, { headers, credentials: 'include' }).then(r => r.json());
      setStatus(s.status);
      if (s.status === 'done') { setOutputUrl(s.output_url); return; }
      if (s.status === 'failed') { setError(s.error); return; }
    }
    setError('This is taking longer than expected. Check back shortly.');
  }

  if (checking) {
    return <main style={{ maxWidth: 900, margin: '0 auto', padding: '120px 16px 16px' }}>Loading…</main>;
  }

  if (!signedIn) {
    return (
      <main style={{ maxWidth: 900, margin: '0 auto', padding: '120px 16px 16px', textAlign: 'center' }}>
        <h1>Sign in to use MemeGenerator</h1>
        <a href="/signup" style={{ display: 'inline-block', marginTop: 16, padding: '10px 20px', background: '#F59E0B', color: '#000', borderRadius: 6, textDecoration: 'none' }}>
          Sign in
        </a>
      </main>
    );
  }

  return (
    <main style={{ maxWidth: 900, margin: '0 auto', padding: '120px 16px 16px' }}>
      <h1>Meme Generator</h1>
      {error && <p style={{ color: 'crimson' }}>{error}</p>}

      <div>
        <button onClick={() => setKind('image')} disabled={kind === 'image'}>Images</button>{' '}
        <button onClick={() => setKind('clip')} disabled={kind === 'clip'}>Clips</button>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(160px, 1fr))', gap: 8, marginTop: 12 }}>
        {assets.map(a => (
          <div key={a.asset_id} onClick={() => setSelected(a.asset_id)}
               style={{ border: selected === a.asset_id ? '3px solid #F59E0B' : '1px solid #ccc', cursor: 'pointer' }}>
            {a.kind === 'image'
              ? <img src={a.preview_url} alt="" style={{ width: '100%' }} />
              : <video src={a.preview_url} muted style={{ width: '100%' }} />}
          </div>
        ))}
      </div>

      <div style={{ marginTop: 16 }}>
        <textarea value={text} maxLength={200} onChange={e => setText(e.target.value)}
                  placeholder="Your caption (up to 200 characters)" style={{ width: '100%' }} />
        <select value={position} onChange={e => setPosition(e.target.value as Position)}>
          <option value="top">Top</option>
          <option value="middle">Middle</option>
          <option value="bottom">Bottom</option>
        </select>
        <button onClick={createMeme} disabled={!selected || !text.trim() || status === 'queued' || status === 'rendering'}>
          Create meme
        </button>
        {status && !outputUrl && <p>Status: {status}</p>}
      </div>

      {outputUrl && (
        <div style={{ marginTop: 16 }}>
          {kind === 'image'
            ? <img src={outputUrl} alt="Your meme" style={{ maxWidth: '100%' }} />
            : <video src={outputUrl} controls style={{ maxWidth: '100%' }} />}
          <p><a href={outputUrl} download>Download</a></p>
        </div>
      )}
    </main>
  );
}
