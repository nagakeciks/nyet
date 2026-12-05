# PWA architecture

The game uses one root service worker and a standards-based manifest. Vite's production manifest supplies the shell module graph and three dynamic world graphs to `scripts/offline.mjs`. The generator writes the running version into HTML, emits `/version.json`, fingerprints every required asset and builds `/sw.js` from `scripts/sw-runtime.js`.

The release ID combines the production assets, worker source, application version and build timestamp. `NYET_RELEASE_AT` can pin the timestamp to reproduce a validated package. Settings shows the version embedded in the running page. A new server version does not change the running label until activation and reload. The server version file is a diagnostic.

| Resource | Policy |
| --- | --- |
| HTML and install manifest | Revalidate on the network. A controlled navigation uses the active build's cached HTML. |
| Service worker and version metadata | Service worker revalidation, version metadata no-store on the network. |
| Fingerprinted JS, CSS and WASM | Generated immutable headers for exact names. |
| Models and decoders | Revision-validated content in shared Cache Storage. Stable URLs revalidate on the network. |

Production's primary installation origin is `nyet.nagakeciks.my`. The Worker URL serves the same application with separate origin storage and installation identity. Both remain reachable at their existing addresses. [Cloudflare static asset headers](https://developers.cloudflare.com/workers/static-assets/headers/) · [Vite build manifest](https://vite.dev/guide/backend-integration.html)
