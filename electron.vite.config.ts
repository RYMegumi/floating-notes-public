import { execFileSync } from 'node:child_process'
import { dirname, resolve } from 'node:path'
import { defineConfig, externalizeDepsPlugin } from 'electron-vite'
import react from '@vitejs/plugin-react'
import { loadEnv } from 'vite'

const shared = resolve('src/shared')

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')

  return {
    main: {
      plugins: [
        externalizeDepsPlugin(),
        process.platform === 'darwin' && {
          name: 'mac-glass-style',
          writeBundle({ dir }) {
            if (!dir) return
            // Build both slices for the universal macOS installer. Older SDKs
            // and environments without Node headers keep the standard glass.
            try {
              execFileSync('xcrun', [
                '--sdk', 'macosx', 'clang', '-bundle', '-undefined', 'dynamic_lookup',
                '-arch', 'arm64', '-arch', 'x86_64', '-mmacosx-version-min=26.0',
                '-I', resolve(dirname(process.execPath), '../include/node'),
                '-framework', 'AppKit', resolve('src/main/platform/glass-style.m'),
                '-o', resolve(dir, 'glass-style.node')
              ])
            } catch {
              this.warn('Clear glass unavailable. Using regular glass.')
            }
          }
        }
      ],
      define: {
        __FUJIAN_SUPABASE_URL__: JSON.stringify(env.SUPABASE_URL ?? ''),
        __FUJIAN_SUPABASE_PUBLISHABLE_KEY__: JSON.stringify(
          env.SUPABASE_PUBLISHABLE_KEY ?? ''
        )
      },
      resolve: {
        alias: {
          '@shared': shared
        }
      }
    },
    preload: {
      plugins: [externalizeDepsPlugin()],
      resolve: {
        alias: {
          '@shared': shared
        }
      }
    },
    renderer: {
      resolve: {
        alias: {
          '@shared': shared,
          '@renderer': resolve('src/renderer/src')
        }
      },
      plugins: [react()]
    }
  }
})
