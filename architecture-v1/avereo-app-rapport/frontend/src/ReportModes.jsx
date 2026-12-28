import React, { useEffect, useRef, useState } from 'react';
import { FileText, MapPin, ArrowRight } from 'lucide-react';
import { validLightSession } from './light/lightSession.js';
import './reportModes.css';

const Light = React.lazy(() => import('./light/LightMode.jsx'));

export default function ReportModes({ Full, hosted = false, deniedInfo }) {
  const [access, setAccess] = useState(null);
  const refresh = useRef(null);
  useEffect(() => {
    let current;
    async function check(requested) {
      current?.abort();
      const controller = new AbortController();
      current = controller;
      const timer = setTimeout(() => controller.abort(), 6500);
      try {
        const response = await fetch(hosted ? '/light/session.php' : '/api/rapport-modes', { cache: 'no-store', signal: controller.signal });
        const data = response.ok && await response.json();
        if (hosted && !validLightSession(data, location.origin)) throw new Error();
        if (!data.session || (data.light !== true && data.full !== true)) throw new Error();
        if (controller !== current) return;
        setAccess(previous => {
          const choice = previous?.session === data.session ? requested || previous.mode : null;
          const mode = data.light === true && data.full === true ? choice : data.light === true ? 'light' : 'full';
          return { ...data, mode };
        });
      } catch {
        if (controller === current) setAccess({ denied: true });
      } finally { clearTimeout(timer); }
    }
    refresh.current = check;
    const verify = () => check();
    verify();
    const timer = setInterval(verify, 30000);
    window.addEventListener('focus', verify);
    window.addEventListener('pageshow', verify);
    return () => {
      current?.abort();
      current = null;
      clearInterval(timer);
      window.removeEventListener('focus', verify);
      window.removeEventListener('pageshow', verify);
    };
  }, [hosted]);
  if (!access) return <p role="status">Vérification de l’accès à Rapport…</p>;
  if (access.denied) return <main className="report-choice"><h1>Accès à Rapport indisponible</h1>
    <p role="alert">Vérifie ta session et tes droits dans CONNECT.</p>
    <button className="button secondary" onClick={() => refresh.current()}>Réessayer</button>{deniedInfo}</main>;

  if (hosted) return <React.Suspense fallback={<p>Ouverture de Rapport Light…</p>}>
    <Light key={access.session} hostedAppearance={access.appearance} clubLogo={access.clubLogo === true} portal={access.portal} />
  </React.Suspense>;

  const light = access.light === true ? () => refresh.current('light') : undefined;
  const full = access.full === true ? () => refresh.current('full') : undefined;
  return <React.Fragment key={access.session}>
    {access.review && <div className="report-fixture">CONNECT local · Accès Rapport Light · Compte fictif · <a href="http://127.0.0.1:5202/">Mes applications</a></div>}
    {access.demo && <div className="report-fixture">Essai local · {access.light && !access.full ? 'Accès SLH simulé · Light uniquement' : 'Droits simulés'} · Aucun compte connecté</div>}
    {access.mode === 'light' && light ? <Light onFull={full}/> :
      access.mode === 'full' && full ? <Full onLight={light}/> :
        <main className="report-choice">
          <img width="180" src="/light/avereo.png" alt="AVEREO"/>
          <h1>Rapport</h1>
          <p>Que souhaites-tu faire ?</p>
          <div className="report-options">
            {light && <button type="button" onClick={light}><MapPin size={28}/>
              <strong>Rapport Light</strong><span>Vérifier une adresse et consulter le bâtiment, les DPE et les risques sans créer de dossier.</span>
              <b>Consulter une adresse <ArrowRight size={18}/></b></button>}
            {full && <button type="button" onClick={full}><FileText size={28}/>
              <strong>Rapport Full</strong><span>Ouvrir un dossier local, consulter le bâtiment, saisir les observations et générer un rapport.</span>
              <b>Accéder aux dossiers <ArrowRight size={18}/></b></button>}
          </div>
        </main>}
  </React.Fragment>;
}
