interface NavigationDestination {
  name: string;
  city: string;
  address?: string;
}

function getDestinationText(destination: NavigationDestination): string {
  return [destination.name, destination.address, destination.city]
    .filter(Boolean)
    .join(', ');
}

function openNavigationLink(url: string, appName: string): void {
  const navigationWindow = window.open(url, '_blank');
  if (!navigationWindow) {
    window.alert(`כדי לפתוח מסלול ב-${appName}, יש לאפשר חלונות קופצים בדפדפן ולנסות שוב.`);
    return;
  }
  navigationWindow.opener = null;
}

export function openWazeDirections(destination: NavigationDestination): void {
  const directionsUrl = new URL('https://waze.com/ul');
  directionsUrl.search = new URLSearchParams({
    q: getDestinationText(destination),
    navigate: 'yes',
  }).toString();
  openNavigationLink(directionsUrl.toString(), 'Waze');
}

export function openGoogleTransitDirections(destination: string): void {
  const directionsUrl = new URL('https://www.google.com/maps/dir/');
  directionsUrl.search = new URLSearchParams({
    api: '1',
    origin: 'Current Location',
    destination,
    travelmode: 'transit',
    transit_mode: 'bus',
  }).toString();

  window.open(directionsUrl.toString(), '_blank', 'noopener,noreferrer');
}

export function openMoovitTransitDirections(destination: NavigationDestination): void {
  const directionsUrl = new URL('https://moovitapp.com/tripplan/israel-1/poi/en');
  directionsUrl.search = new URLSearchParams({
    ref: '12',
    lang: 'he',
    from: 'Current Location',
    to: getDestinationText(destination),
  }).toString();
  openNavigationLink(directionsUrl.toString(), 'Moovit');
}

export function getWeddingDestination(wedding: {
  hallName: string;
  city: string;
  address?: string;
}): string {
  return [wedding.hallName, wedding.address, wedding.city].filter(Boolean).join(', ');
}

export function getWeddingNavigationDestination(wedding: {
  hallName: string;
  city: string;
  address?: string;
}): NavigationDestination {
  return { name: wedding.hallName, city: wedding.city, address: wedding.address };
}

export function hasWeddingHallInfo(wedding: { hallName: string }): boolean {
  const hallName = wedding.hallName?.trim() || '';
  return Boolean(hallName && hallName !== 'לא עודכן');
}
