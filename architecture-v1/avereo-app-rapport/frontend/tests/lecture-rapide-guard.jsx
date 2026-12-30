// Local browser fixture: exercises real disclosure guards without a microphone,
// camera, server account or real report. Not an entry point of the release build.
import React, { useState } from 'react';
import { createRoot } from 'react-dom/client';
import ScreenDisclosure, { ScreenPresentation, useScreenPresentation } from '../src/ScreenDisclosure.jsx';

function GuardFixture() {
  const presentation = useScreenPresentation();
  const [activity, setActivity] = useState('idle');
  const [text, setText] = useState('Saisie fictive conservée');
  return <main>
    <h1>Recette fictive des replis protégés</h1>
    <label>Traitement simulé <select value={activity} onChange={event => setActivity(event.target.value)}>
      <option value="idle">Aucun traitement</option><option value="dictation">Dictée active</option>
      <option value="photo">Transfert photo actif</option><option value="dialog">Éditeur photo ouvert</option>
    </select></label>
    <button onClick={() => {
      presentation.setMany(['terrain-test'], true);
      presentation.setMany(['constat-test'], false);
    }}>Lecture synthétique de test</button>
    <ScreenDisclosure name="terrain-test" title="Terrain de test" defaultOpen>
      <ScreenDisclosure name="constat-test" title="Constat de test" defaultOpen busy={activity === 'photo'}>
        <label>Saisie conservée <textarea value={text} onChange={event => setText(event.target.value)} /></label>
        <button aria-label="Arreter la dictee" aria-pressed={activity === 'dictation'} disabled>Simulation de dictée</button>
        {activity === 'dialog' && <div role="dialog" aria-label="Éditeur fictif">Préparation photo fictive</div>}
      </ScreenDisclosure>
    </ScreenDisclosure>
    <output aria-label="Valeur conservée">{text}</output>
  </main>;
}
createRoot(document.getElementById('root')).render(<ScreenPresentation><GuardFixture /></ScreenPresentation>);
