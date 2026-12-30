import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { preview } from 'vite'

const shotIdx = process.argv.indexOf('--shots')
const shotDir = shotIdx > -1 ? process.argv[shotIdx + 1].replace(/\/?$/, '/') : ''

// Servidor privado e temporário. Ao terminar, liberar o Rollup no Windows.
const server = await preview({ preview: { host: '127.0.0.1', port: 0 }, logLevel: 'error' })
const baseUrl = server.resolvedUrls.local[0].replace(/\/$/, '')
const browser = await chromium.launch({ channel: 'chrome' })

try {
  for (const touch of [false, true]) {
    const page = await browser.newPage({
      viewport: touch ? { width: 360, height: 740 } : { width: 1280, height: 840 },
      deviceScaleFactor: touch ? 2 : 1.5,
      reducedMotion: 'reduce',
      isMobile: touch,
      hasTouch: touch,
    })
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    page.setDefaultTimeout(10000)

    await page.goto(baseUrl + '/')
    await page.waitForFunction(
      () => window.probe?.ready && window.probe.galleryReady && window.probe?.at === 'home',
    )
    await page.waitForSelector('#about')
    await page.waitForTimeout(300)

    if (shotDir) {
      await page.screenshot({
        path: shotDir + (touch ? 'stage5-mobile-home.png' : 'stage5-desktop-home.png'),
      })
    }

    // Conferir layout da Home (header, palco sem sobrepor footer, bandeira SVG e links sociais reais)
    const layout = await page.evaluate(() => {
      const header = document.querySelector('.site-header').getBoundingClientRect()
      const stage = document.querySelector('.stage').getBoundingClientRect()
      const footer = document.querySelector('.site-footer').getBoundingClientRect()
      const flag = document.querySelector('.site-footer svg.br-flag')
      const socials = document.querySelectorAll('.footer-right a').length
      return {
        noOverlapHeader: stage.top >= header.bottom - 0.5,
        noOverlapFooter: stage.bottom <= footer.top + 0.5,
        hasFlagSvg: Boolean(flag),
        socials,
        noHorizontalOverflow: document.documentElement.scrollWidth <= window.innerWidth,
        calls: window.probe.calls,
        triangles: window.probe.triangles,
        textures: window.probe.textures,
      }
    })
    assert(
      layout.noOverlapHeader &&
        layout.noOverlapFooter &&
        layout.hasFlagSvg &&
        layout.socials === 2 &&
        layout.noHorizontalOverflow,
      JSON.stringify(layout),
    )

    const opacity = (key) => page.locator('#' + key + ' svg').evaluate((el) => getComputedStyle(el).opacity)
    assert.equal(await opacity('about'), '0')
    assert.equal(await opacity('projects'), '0')

    for (const key of ['about', 'projects']) {
      const button = page.locator('#' + key)
      if (touch) {
        await button.tap()
      } else {
        await page.mouse.move(2, 2)
        await page.evaluate(() => document.activeElement?.blur())
        await page.waitForTimeout(220)
        const before = await page.evaluate(() => window.probe.frames)
        await button.hover()
        await page.waitForTimeout(220)
        assert.equal(await opacity(key), '1')
        assert.equal(await opacity(key === 'about' ? 'projects' : 'about'), '0')
        assert.equal(await page.evaluate(() => window.probe.frames), before)
        await page.mouse.move(2, 2)
        assert.equal(await opacity(key), '0')
        if (key === 'projects') {
          await page.keyboard.press('Tab')
          await button.focus()
          assert.equal(await opacity(key), '1')
          await page.keyboard.press('Enter')
        } else {
          await button.click()
        }
      }

      await page.waitForSelector('article:not(.resume-sheet)')
      assert.equal(await page.evaluate(() => window.probe.at), key)
      assert.equal(await page.evaluate(() => location.pathname), '/' + key)
      await page.waitForTimeout(250)

      if (shotDir) {
        await page.screenshot({
          path: shotDir + `stage5-${touch ? 'mobile' : 'desktop'}-${key}.png`,
        })
      }

      // Passos 2 e 3 do Mural: hover sem redesenhar WebGL + inspeção 3D de Polaroids e Nota (X, Esc, clique fora, Voltar e foco devolvido)
      if (key === 'about') {
        await page.waitForSelector('#mural-item-eu')
        const itemOpacity = (id) =>
          page.locator('#' + id + ' svg').evaluate((el) => getComputedStyle(el).opacity)

        if (!touch) {
          // Passo 2: Hover destaca contorno SVG sem gerar quadros extras de WebGL
          await page.mouse.move(4, 4)
          await page.evaluate(() => document.activeElement?.blur())
          await page.waitForTimeout(220)
          assert.equal(await itemOpacity('mural-item-eu'), '0')
          const framesBeforeHover = await page.evaluate(() => window.probe.frames)
          await page.locator('#mural-item-eu').hover()
          await page.waitForTimeout(220)
          assert.equal(await itemOpacity('mural-item-eu'), '1')
          assert.equal(await itemOpacity('mural-item-sobre'), '0')
          assert.equal(
            await page.evaluate(() => window.probe.frames),
            framesBeforeHover,
            'Hover no mural não deve redesenhar WebGL',
          )
          if (shotDir) {
            await page.screenshot({ path: shotDir + 'mural-passo2-hover.png' })
          }

          // Passo 3A: Clicar na Polaroid -> projeta para frente -> fecha com Esc -> devolve foco e permanece em /about
          await page.locator('#mural-item-eu').click()
          await page.waitForSelector('#inspect-close')
          await page.waitForTimeout(120)
          if (shotDir) {
            await page.screenshot({ path: shotDir + 'mural-passo3-polaroid.png' })
          }
          // Verificar zero quadros extras em repouso durante a inspeção
          const inspectFrames = await page.evaluate(() => window.probe.frames)
          await page.waitForTimeout(500)
          assert.equal(
            await page.evaluate(() => window.probe.frames),
            inspectFrames,
            'Repouso WebGL durante inspeção',
          )

          await page.keyboard.press('Escape')
          await page.waitForSelector('#mural-item-eu')
          await page.waitForFunction(() => document.activeElement?.id === 'mural-item-eu')
          assert.equal(await page.evaluate(() => location.pathname), '/about')

          // Passo 3B: Inspecionar Nota adesiva -> links clicáveis reais -> fechar pelo botão X -> foco devolvido
          await page.locator('#mural-item-sobre').click()
          await page.waitForSelector('.sticky-inspect-card')
          const noteLinks = await page.locator('.sticky-links a').count()
          assert(noteLinks >= 2, 'Links externos presentes na nota adesiva')
          if (shotDir) {
            await page.screenshot({ path: shotDir + 'mural-passo3-nota.png' })
          }
          await page.locator('#inspect-close').click()
          await page.waitForSelector('#mural-item-sobre')
          await page.waitForFunction(() => document.activeElement?.id === 'mural-item-sobre')
          assert.equal(await page.evaluate(() => location.pathname), '/about')

          // Passo 4: Currículo -> folha A4 em HTML a partir do curriculo.md, com link para /curriculo.pdf em nova aba
          await page.locator('#mural-item-curriculo').click()
          await page.waitForSelector('.resume-sheet h1')
          assert.equal(
            (await page.locator('.resume-sheet h1').textContent()).trim(),
            'Victor Gabriel Leite da Costa',
          )
          assert((await page.locator('.resume-sheet h2').count()) >= 5)
          assert((await page.locator('.resume-sheet h3 .rs-right').count()) >= 1)
          assert((await page.locator('.resume-sheet .rs-pair').count()) >= 1)
          const pdf = page.locator('.resume-pdf-btn')
          assert.equal(await pdf.getAttribute('href'), '/curriculo.pdf')
          assert.equal(await pdf.getAttribute('target'), '_blank')
          await page
            .locator('[role=dialog] .mural-inspect-frame')
            .evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)))
          const sheetBox = await page.locator('.resume-sheet').boundingBox()
          assert(Math.abs(sheetBox.width / sheetBox.height - 210 / 297) < 0.05, 'Folha na proporção A4')
          await page.waitForTimeout(300)
          if (shotDir) {
            await page.screenshot({ path: shotDir + 'mural-passo4-curriculo.png' })
          }
          await page.keyboard.press('Escape')
          await page.waitForFunction(() => document.activeElement?.id === 'mural-item-curriculo')
          assert.equal(await page.evaluate(() => location.pathname), '/about')

          // Passo 3C: Fechar clicando fora (.mural-inspect-layer)
          await page.locator('#mural-item-pet').click()
          await page.waitForSelector('#inspect-close')
          await page.mouse.click(120, 300)
          await page.waitForSelector('#mural-item-pet')
          assert.equal(await page.evaluate(() => location.pathname), '/about')

          // Passo 3D: Fechar com Voltar do navegador sem sair do mural
          await page.locator('#mural-item-capacitacao').click()
          await page.waitForSelector('#inspect-close')
          await page.goBack()
          await page.waitForSelector('#mural-item-capacitacao')
          assert.equal(await page.evaluate(() => location.pathname), '/about')
        } else {
          // Toque: abrir Polaroid e fechar pelo botão X
          await page.locator('#mural-item-eu').tap()
          await page.waitForSelector('#inspect-close')
          await page.locator('#inspect-close').tap()
          await page.waitForSelector('#mural-item-eu')
          assert.equal(await page.evaluate(() => location.pathname), '/about')

          // Celular: currículo ocupa a tela toda, com texto de 14 a 16 px e rolagem
          await page.locator('#mural-item-curriculo').tap()
          await page.waitForSelector('.resume-sheet h1')
          await page.waitForTimeout(350)
          const mobileSheet = await page.evaluate(() => {
            const sheet = document.querySelector('.resume-sheet').getBoundingClientRect()
            const stage = document.querySelector('.mural-inspect-layer').getBoundingClientRect()
            return {
              fullWidth: Math.abs(sheet.width - stage.width) < 2,
              font: parseFloat(getComputedStyle(document.querySelector('.resume-sheet p')).fontSize),
              scrolls:
                document.querySelector('.resume-scroll').scrollHeight >
                document.querySelector('.resume-scroll').clientHeight,
            }
          })
          assert(
            mobileSheet.fullWidth && mobileSheet.font >= 14 && mobileSheet.font <= 16 && mobileSheet.scrolls,
            JSON.stringify(mobileSheet),
          )
          if (shotDir) {
            await page.screenshot({ path: shotDir + 'mural-passo4-curriculo-mobile.png' })
          }
          await page.locator('#inspect-close').tap()
          await page.waitForSelector('#mural-item-curriculo')
          assert.equal(await page.evaluate(() => location.pathname), '/about')
        }
      }

      if (touch) await page.locator('#back').tap()
      else await page.keyboard.press('Escape')
      await button.waitFor()
      assert.equal(await page.evaluate(() => location.pathname), '/')
      console.log(key, touch ? 'toque OK' : 'realce, zoom e inspeção OK')
    }

    // O fundo fecha somente o nível aberto. A câmera não deve se mover
    // nem disparar a seleção da peça vizinha durante a inspeção.
    const hit = async (locator) => (touch ? locator.tap() : locator.click())
    const stage = await page.locator('canvas').boundingBox()
    const outside = () =>
      touch ? page.touchscreen.tap(stage.x + 10, stage.y + 14) : page.mouse.click(stage.x + 10, stage.y + 14)
    for (const section of ['projects', 'about', 'gallery']) {
      await hit(page.locator('#' + section))
      await page.waitForFunction((key) => window.probe.at === key, section)
      if (section === 'gallery') {
        await page.waitForSelector('.line-item')
        if (shotDir) {
          await page.screenshot({
            path: shotDir + `${touch ? 'mobile' : 'desktop'}-gallery-varal.png`,
          })
        }
        const pose = await page.evaluate(() => window.probe.pose)
        const baseTriangles = await page.evaluate(() => window.probe.triangles)
        for (const id of ['print-1', 'film']) {
          await hit(page.locator('#gallery-' + id))
          const dialog = page.locator('[role=dialog]')
          await dialog.waitFor()
          await page.waitForTimeout(180)
          assert.equal(await page.locator('.line-item').count(), 0)
          assert.equal(await dialog.locator('figure img').count(), id === 'film' ? 3 : 1)
          if (id === 'film') {
            const visibleColors = await dialog
              .locator('figure img')
              .evaluateAll((images) =>
                images.every((img) => getComputedStyle(img).filter === 'none' && !img.getAnimations().length),
              )
            assert(visibleColors, 'Movimento reduzido mostra os três quadros em cores diretamente')
            const hiddenNegatives = await dialog
              .locator('.line-negative')
              .evaluateAll(
                (layers) =>
                  layers.length === 3 && layers.every((layer) => getComputedStyle(layer).opacity === '0'),
              )
            assert(hiddenNegatives, 'Negativos ocultos durante a inspeção com movimento reduzido')
          }
          // A peça ampliada sai do varal (papel/filme + imagem), mantendo prendedor e demais peças
          const openTriangles = await page.evaluate(() => window.probe.triangles)
          assert.equal(baseTriangles - openTriangles, id === 'film' ? 566 : 298)
          if (shotDir) {
            await page.screenshot({
              path: shotDir + `${touch ? 'mobile' : 'desktop'}-gallery-${id}.png`,
            })
          }
          await hit(dialog.locator('figure'))
          assert(await dialog.isVisible())
          assert.deepEqual(await page.evaluate(() => window.probe.pose), pose)
          await outside()
          await page.waitForSelector('.line-item')
          assert.equal(await page.evaluate(() => window.probe.triangles), baseTriangles)
          assert.equal(new URL(page.url()).pathname, '/gallery')
        }
      } else {
        await page.waitForSelector('article:not(.resume-sheet)')
      }
      await outside()
      await page.waitForSelector('#gallery')
      assert.equal(new URL(page.url()).pathname, '/')
    }

    if (!touch) {
      await page.locator('#menu-toggle').click()
      await page.waitForSelector('#site-menu')
      await page.locator('#site-menu button', { hasText: /Sobre mim/i }).click()
      await page.waitForFunction(() => location.pathname === '/about' && window.probe?.at === 'about')
      await page.goBack()
      await page.waitForFunction(() => location.pathname === '/' && window.probe?.at === 'home')

      await page.goto(baseUrl + '/projects')
      await page.waitForFunction(() => location.pathname === '/projects' && window.probe?.at === 'projects')
      await page.keyboard.press('Escape')
      await page.waitForFunction(
        () => location.pathname === '/' && window.probe?.galleryReady && window.probe?.at === 'home',
      )

      await page.waitForTimeout(450)
      const idleStart = await page.evaluate(() => window.probe.frames)
      await page.waitForTimeout(3000)
      assert.equal(
        await page.evaluate(() => window.probe.frames),
        idleStart,
        'Zero quadros extras em repouso',
      )
      console.log('menu, rotas diretas e repouso WebGL OK', layout)
    }

    assert.deepEqual(errors, [])
    await page.close()
  }

  // Verificar também o voo 3D completo (sem prefers-reduced-motion) na projeção da Polaroid
  const motionPage = await browser.newPage({
    viewport: { width: 1280, height: 840 },
    deviceScaleFactor: 1.5,
    reducedMotion: 'no-preference',
  })
  const motionErrors = []
  motionPage.on('pageerror', (e) => motionErrors.push(e.message))
  await motionPage.goto(baseUrl + '/about')
  await motionPage.waitForSelector('#mural-item-eu')
  // O cartão legível deve sair da peça original e continuar sendo o mesmo até o fim.
  for (const type of ['resume', 'note', 'polaroid']) {
    const target = motionPage.locator('[data-item-type="' + type + '"]').first()
    await target.waitFor()
    const box = await target.boundingBox()
    await target.click()
    const frame = motionPage.locator('[role="dialog"] .mural-inspect-frame')
    await frame.waitFor()
    const motion = await frame.evaluate(async (el, isResume) => {
      const flight = el.getAnimations()[0]
      const ready = !isResume || !!el.querySelector('h1')
      const start = new DOMMatrix(flight.effect.getKeyframes()[0].transform)
      const width = Math.hypot(start.a, start.b) * el.offsetWidth
      await flight.finished
      const end = el.getBoundingClientRect().width
      await new Promise((resolve) => requestAnimationFrame(resolve))
      return { ready, width, end, stable: el.getBoundingClientRect().width }
    }, type === 'resume')
    assert(motion.ready, 'O leitor deve estar pronto ao iniciar o zoom')
    assert(Math.abs(motion.width - box.width) < 20 && motion.end > motion.width)
    assert.equal(motion.stable, motion.end)
    const frames = await motionPage.evaluate(() => window.probe.frames)
    await motionPage.waitForTimeout(250)
    assert.equal(await motionPage.evaluate(() => window.probe.frames), frames, 'WebGL em repouso na leitura')
    await motionPage.keyboard.press('Escape')
    await target.waitFor()
  }

  // Galeria: ao ampliar uma foto ou tira do varal, ela sai do varal e mantém proporção constante (sem redimensionar)
  await motionPage.goto(baseUrl + '/gallery')
  await motionPage.waitForFunction(
    () => window.probe?.ready && window.probe.galleryReady && window.probe?.at === 'gallery',
  )
  await motionPage.waitForSelector('#gallery-print-1')
  const lineTriangles = await motionPage.evaluate(() => window.probe.triangles)
  for (const id of ['print-1', 'film']) {
    const target = motionPage.locator('#gallery-' + id)
    await target.waitFor()
    const box = await target.boundingBox()
    await target.click()
    const frame = motionPage.locator('[role="dialog"] .mural-inspect-frame')
    await frame.waitFor()
    const motion = await frame.evaluate(async (el) => {
      const flight = el.getAnimations()[0]
      const kf = flight.effect.getKeyframes()
      const start = new DOMMatrix(kf[0].transform)
      const scaleX = Math.hypot(start.a, start.b)
      const scaleY = Math.hypot(start.c, start.d)
      const startW = scaleX * el.offsetWidth
      const startH = scaleY * el.offsetHeight
      await flight.finished
      const rect = el.getBoundingClientRect()
      const img = el.querySelector('img').getBoundingClientRect()
      return {
        hasHeightKeyframe: 'height' in kf[0] && kf[0].height !== undefined,
        startW,
        startH,
        endW: rect.width,
        endH: rect.height,
        imgRatio: img.width / img.height,
      }
    })
    assert(!motion.hasHeightKeyframe, 'A foto não deve animar height ao ampliar')
    assert(Math.abs(motion.startW - box.width) < 4 && Math.abs(motion.startH - box.height) < 4)
    assert(
      Math.abs(motion.startW / motion.startH - motion.endW / motion.endH) < 1e-3,
      'Proporção constante na ampliação',
    )
    if (id === 'print-1') {
      assert(Math.abs(motion.imgRatio - 0.226 / 0.251) < 0.006, 'Janela da foto preserva recorte do varal')
      const reveal = await frame.evaluate(async (el) => {
        const img = el.querySelector('.line-print img')
        const veil = el.querySelector('.line-safelight')
        const imgAnim = img.getAnimations()[0]
        const veilAnim = veil.getAnimations()[0]
        const imgKf = imgAnim.effect.getKeyframes()
        const veilKf = veilAnim.effect.getKeyframes()
        await Promise.all([imgAnim.finished, veilAnim.finished])
        return {
          startFilter: imgKf[0].filter,
          endFilter: getComputedStyle(img).filter,
          startVeil: Number(veilKf[0].opacity),
          endVeil: Number(getComputedStyle(veil).opacity),
        }
      })
      assert(reveal.startFilter.includes('grayscale(1)'), 'Inicia em P&B darkroom')
      assert(
        reveal.endFilter === 'grayscale(0)' || reveal.endFilter === 'none',
        'Revela cores normais ao ampliar',
      )
      assert.equal(reveal.startVeil, 1)
      assert.equal(reveal.endVeil, 0)
    }
    assert((await motionPage.evaluate(() => window.probe.triangles)) < lineTriangles)
    const frames = await motionPage.evaluate(() => window.probe.frames)
    await motionPage.waitForTimeout(250)
    assert.equal(await motionPage.evaluate(() => window.probe.frames), frames, 'WebGL em repouso na galeria')
    await motionPage.keyboard.press('Escape')
    await target.waitFor()
    assert.equal(await motionPage.evaluate(() => window.probe.triangles), lineTriangles)
  }

  assert.deepEqual(motionErrors, [])
  await motionPage.close()
} finally {
  await browser.close()
  server.httpServer.close()
}
