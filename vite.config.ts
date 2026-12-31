import { defineConfig } from 'vite'
import { headers } from './vercel.json'
import tailwindcss from '@tailwindcss/vite'

import { KTX2Loader } from 'three/examples/jsm/loaders/KTX2Loader.js'

/** Um worker com URL própria recebe uma CSP independente da página. */
function basisWorker() {
  const constants = ['EngineFormat', 'EngineType', 'TranscoderFormat', 'BasisFormat']
  return [
    "importScripts('/basis/basis_transcoder.js')",
    ...constants.map((key) => 'const _' + key + ' = ' + JSON.stringify(Reflect.get(KTX2Loader, key))),
    '(' + Reflect.get(KTX2Loader, 'BasisWorker').toString() + ')()',
  ].join(';\n')
}

export default defineConfig({
  plugins: [
    tailwindcss(),
    {
      name: 'basis-worker',
      configureServer(server) {
        server.middlewares.use('/basis/worker.js', (_req, res) => {
          res.setHeader('Content-Type', 'text/javascript')
          res.end(basisWorker())
        })
      },
      configurePreviewServer(server) {
        server.middlewares.use((req, res, next) => {
          const path = new URL(req.url ?? '/', 'http://localhost').pathname
          for (const rule of headers) {
            if (new RegExp('^' + rule.source + '$').test(path)) {
              for (const { key, value } of rule.headers) res.setHeader(key, value)
            }
          }
          next()
        })
      },
      generateBundle() {
        this.emitFile({ type: 'asset', fileName: 'basis/worker.js', source: basisWorker() })
      },
    },
  ],
  build: {
    chunkSizeWarningLimit: 700,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/three')) return 'three-core'
          if (id.includes('node_modules/@react-three')) return 'r3f'
        },
      },
    },
  },
})
