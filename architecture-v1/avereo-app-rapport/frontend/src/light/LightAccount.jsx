import React, { useRef } from 'react';
import { lightSite } from './lightSession.js';
import './lightAccount.css';

const external = { target: '_blank', rel: 'noopener noreferrer' };

function AccountMenu({ portal, local, showTerms }) {
  return <avereo-account-menu portal={portal} no-save="" preprod-links="" app-name="Rapport Light"
    preferences-app="rapport-light" no-missions="" local-account="" logout-path="/light/exit.php">
    <a slot="items" href="/light/manuel.php" {...external} title="Ouvrir le manuel dans un nouvel onglet">Manuel utilisateur</a>
    {local && <>
      <a slot="account" href={portal + '/#profile'} {...external}>Mon compte</a>
      <a slot="applications" href={portal + '/'} {...external}>Mes applications</a>
    </>}
    <a slot="logout" href="/light/exit.php" onClick={event => {
      if (!window.confirm('Quitter Rapport Light et effacer la consultation en cours ? Ta session CONNECT restera ouverte.')) event.preventDefault();
    }}>Se déconnecter de Light</a>
    <button slot="terms" type="button" aria-haspopup="dialog" onClick={showTerms}>Conditions d’utilisation</button>
  </avereo-account-menu>;
}

export default function LightAccount({ portal, origin = globalThis.location?.origin }) {
  const site = lightSite(origin);
  const legal = site.portal + '/mentions-legales';
  const privacy = site.website + '/politique-de-confidentialite';
  const terms = useRef(null);
  const showTerms = () => {
    terms.current.showModal();
    terms.current.querySelector('h2').focus();
    terms.current.scrollTop = 0;
  };
  return <div className="light-account">
    {portal && <AccountMenu portal={portal} local={portal !== site.portal} showTerms={showTerms}/>}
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
      <p><a href={privacy} {...external}>Politique de confidentialité</a>{site.preprod && ' · Le site de préproduction peut demander une authentification.'}</p>
      <form method="dialog"><button type="submit">Fermer</button></form>
    </dialog>
  </div>;
}
