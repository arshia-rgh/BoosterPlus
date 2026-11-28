# Three.js size measurements (BT-10b plan)

The entry files import from `THREE_DIR`. To rerun, replace it with the absolute path of `frontend/node_modules/three`, then:

- `node measure3.mjs <entry> <chunk keys | none>`: rolldown bundle with `minify`, then Node zlib gzip at its default level, the same as `check-scene-budget.mjs`. With chunk keys, the shader-chunk prune is applied.
- `node measure.mjs <src-entry> none|glsl|xr|glsl+xr`: the source-build variants.
- `node measure2.mjs <entry> none|glsl`: the GLSL trim on the prebuilt module.

All measurements are scratch bundles. None is the app build, and none touched `frontend/build/` or a server.
