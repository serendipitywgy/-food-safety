const scope = self.registration.scope;
const prefix = `food-safety-quiz:${scope}:`;
const version = `${prefix}v1`;
const files = ["./", "./index.html", "./app.js", "./style.css", "./manifest.webmanifest", "./questions.json"];
const urls = new Set(files.map((file) => new URL(file, scope).href));

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(version).then((cache) =>
    cache.addAll(files.map((file) => new Request(new URL(file, scope), { cache: "reload" })))
  ));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(caches.keys().then((keys) =>
    Promise.all(keys.filter((key) => key.startsWith(prefix) && key !== version).map((key) => caches.delete(key)))
  ));
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET" || !event.request.url.startsWith(scope)) return;
  if (event.request.mode === "navigate") {
    event.respondWith(caches.open(version).then((cache) =>
      cache.match(new URL("./index.html", scope)).then((saved) => saved || fetch(event.request))
    ));
  } else if (urls.has(event.request.url)) {
    event.respondWith(caches.open(version).then((cache) =>
      cache.match(event.request).then((saved) => saved || fetch(event.request))
    ));
  }
});
