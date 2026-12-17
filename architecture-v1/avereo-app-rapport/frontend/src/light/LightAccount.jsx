import React, { useEffect, useRef } from 'react';
import { lightPortal } from './lightSession.js';
import './lightAccount.css';

const legal = lightPortal + '/mentions-legales';
const privacy = 'https://preprod.avereo.fr/politique-de-confidentialite';
const external = { target: '_blank', rel: 'noopener noreferrer' };

function AccountMenu({ portal, showTerms }) {
  const menu = useRef(null);
  // The local PHP test runs CONNECT on its own loopback port. The common menu
  // deliberately accepts only same-origin local links, so use its named slots.
  const local = portal !== lightPortal;
  useEffect(() => {
    const element = menu.current;
    customElements.whenDefined('avereo-account-menu').then(() => {
      if (!element.isConnected) return;
      const root = element.shadowRoot;
      // Light has no save actions. Keep the shared header and session control.
      for (const button of root.querySelectorAll('[data-action="online"], [data-action="local"]')) {
        button.hidden = true;
      }
      if (local) root.querySelector('.legal').href = legal;
    });
  }, [local]);

  return <avereo-account-menu ref={menu} portal={portal} app-name="Rapport Light"
    preferences-app="rapport-light" no-missions="" local-account="" logout-path="/light/exit.php">
    {local && <>
      <a slot="account" href={portal + '/#profile'} {...external}>Mon compte</a>
      <a slot="applications" href={portal + '/'} {...external}>Mes applications</a>
    </>}
    <a slot="logout" href="/light/exit.php" onClick={event => {
      if (!window.confirm('Quitter Rapport Light et effacer la consultation en cours ? Ta session CONNECT restera ouverte.')) event.preventDefault();
    }}>Se déconnecter de Light</a>
    <button slot="items" type="button" aria-haspopup="dialog" onClick={showTerms}>Conditions d’utilisation</button>
    <a slot="items" href={privacy} {...external}>Politique de confidentialité</a>
  </avereo-account-menu>;
}

export default function LightAccount({ portal }) {
  const terms = useRef(null);
  const showTerms = () => {
    terms.current.showModal();
    terms.current.querySelector('h2').focus();
    terms.current.scrollTop = 0;
  };
  return <div className="light-account">
    {portal && <AccountMenu portal={portal} showTerms={showTerms}/>}
    <div className="light-links">
      <a href={legal} {...external}>Mentions légales</a>
      <button type="button" aria-haspopup="dialog" onClick={showTerms}>Conditions d’utilisation</button>
      <a href={privacy} {...external}>Politique de confidentialité</a>
    </div>
    <dialog ref={terms} aria-labelledby="light-terms-title">
      <h2 id="light-terms-title" tabIndex={-1}>Conditions d’utilisation de Rapport Light</h2>
      <p className="light-terms-status"><strong>CGU à publier.</strong> Cette notice présente les limites du service en attendant la publication des conditions générales d’utilisation d’AVEREO.</p>
      <h3>Vérifier le lieu</h3>
      <p>Vérifie l’adresse et la position du repère sur le toit. Plusieurs bâtiments peuvent partager une adresse. Un DPE peut concerner un autre logement du même immeuble.</p>
      <p>Les données disponibles et le zonage des risques servent au repérage. Ils ne permettent pas de conclure à l’état réel du bâtiment ni d’établir un diagnostic.</p>
      <h3>Utilisation des données</h3>
      <p>Saisis uniquement l’adresse, sans nom ni autre renseignement personnel. La recherche interroge l’IGN. Selon l’étape, le lieu ou le repère est transmis aux services de cartographie, au RNB, à la BDNB, à l’ADEME et à Géorisques.</p>
      <p>Light ne crée ni dossier ni historique de consultation. Les services interrogés appliquent leurs propres règles. Les observations et la génération de rapports sont réservées à Rapport Full.</p>
      <p><a href={privacy} {...external}>Politique de confidentialité</a> · Le site de préproduction peut demander une authentification.</p>
      <form method="dialog"><button type="submit">Fermer</button></form>
    </dialog>
  </div>;
}
