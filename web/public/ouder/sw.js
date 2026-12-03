/* global self, URL */
// Service worker van de ouder-app (M4): alleen voor pushmeldingen. Geen cache, geen fetch-handler.
// Het bericht is altijd de vaste tekst van de server ("Er is iets om naar te kijken bij {bijnaam}.");
// hier wordt niets aan toegevoegd. Een tik opent de ouder-app op de melding.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

self.addEventListener('push', (e) => {
  let b = { titel: 'Waarom', tekst: 'Er is iets om naar te kijken.', url: '/ouder/' };
  try {
    const d = e.data ? e.data.json() : {};
    if (typeof d.tekst === 'string') b.tekst = d.tekst;
    if (typeof d.titel === 'string') b.titel = d.titel;
    if (typeof d.url === 'string' && d.url.startsWith('/ouder/')) b.url = d.url;
  } catch {
    // Onleesbaar: toon de algemene tekst (iOS eist dat elke push een melding toont).
  }
  e.waitUntil(self.registration.showNotification(b.titel, { body: b.tekst, data: { url: b.url }, tag: 'waarom' }));
});

self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const url = (e.notification.data && e.notification.data.url) || '/ouder/';
  e.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((lijst) => {
      for (const c of lijst) {
        if (new URL(c.url).pathname.startsWith('/ouder/') && 'focus' in c) {
          c.navigate(url);
          return c.focus();
        }
      }
      return self.clients.openWindow(url);
    }),
  );
});
