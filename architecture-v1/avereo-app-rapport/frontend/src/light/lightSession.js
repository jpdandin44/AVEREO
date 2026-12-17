export const lightPortal = 'https://connect-preprod.avereo.fr';

// Only the portal from the authenticated PHP session can supply the account links.
export function validLightSession(data, origin) {
  if (data?.authorized !== true || data.light !== true || data.full !== false) return false;
  if (origin === 'https://rapport-preprod.avereo.fr') return data.portal === lightPortal;
  const local = /^http:\/\/127\.0\.0\.1:\d{1,5}$/;
  return local.test(origin) && typeof data.portal === 'string' && local.test(data.portal);
}
