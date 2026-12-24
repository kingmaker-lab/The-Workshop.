# Workshop Kids · Estação de descobertas 2027

React 19.2 + esbuild with static server rendering and client hydration for the home hero and mission filters. All game, chat, mascot and family/privacy content retains the existing routes, assets and implementation. The original four-level pattern challenge is retained on the homepage. No new network calls, accounts, data storage or AI capability. The Worker only adds the local `/home-2027.js` asset and changes HTML/CSS constants; CSP remains exactly the existing restrictive policy.

Build from this directory:
```sh
npm ci --ignore-scripts
npm run build
npm test
```
The build deterministically updates `../worker.js` with the server-rendered landing and locally bundled script; do not deploy the `homepage/` directory independently. The server-rendered links work without JS. Tests cover original Worker features and the new mission filter + retained four-level pattern flow using a DOM simulation.
