// Chaque site Light est lié au portail et au site public de son environnement.
const sites = {
  'https://rapport-preprod.avereo.fr': {
    portal: 'https://connect-preprod.avereo.fr',
    website: 'https://preprod.avereo.fr',
    preprod: true,
  },
  'https://rapport.avereo.fr': {
    portal: 'https://connect.avereo.fr',
    website: 'https://www.avereo.fr',
    preprod: false,
  },
};

// Les essais locaux utilisent les pages de préproduction.
export function lightSite(origin) {
  return Object.hasOwn(sites, origin) ? sites[origin] : sites['https://rapport-preprod.avereo.fr'];
}

// Only the portal from the authenticated PHP session can supply the account links.
export function validLightSession(data, origin) {
  if (data?.authorized !== true || data.light !== true || data.full !== false) return false;
  if (Object.hasOwn(sites, origin)) return data.portal === sites[origin].portal;
  const local = /^http:\/\/127\.0\.0\.1:\d{1,5}$/;
  return local.test(origin) && typeof data.portal === 'string' && local.test(data.portal);
}
