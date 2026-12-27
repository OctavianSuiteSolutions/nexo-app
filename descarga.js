// Elige la descarga que toca según el ordenador de quien visita la página y rellena los enlaces con
// lo que dice descargas.json (lo genera scripts/web-descargas.mjs al publicar una versión).
/* eslint-disable @typescript-eslint/explicit-function-return-type -- JavaScript del navegador, sin tipos */
'use strict'

const NOMBRES = {
  'mac-arm64': { texto: 'Descargar para Mac', detalle: 'Apple Silicon', sistema: 'mac' },
  'mac-x64': { texto: 'Descargar para Mac', detalle: 'Procesador Intel', sistema: 'mac' },
  'win-x64': {
    texto: 'Descargar para Windows',
    detalle: 'Windows 10 u 11 de 64 bits',
    sistema: 'win'
  }
}

function megas(bytes) {
  return `${Math.round(bytes / 1e6)} MB`
}

/** Mac, Windows u otro (móvil, Linux…). */
function sistema() {
  const ua = navigator.userAgent
  const tactil = navigator.maxTouchPoints > 1
  if (/Windows/i.test(ua)) return 'win'
  if (/Macintosh|Mac OS X/i.test(ua) && !tactil) return 'mac'
  return 'otro'
}

/** Arquitectura del Mac. Chrome y Edge la dicen; Safari y Firefox no, y entonces se mira la gráfica. */
async function arquitecturaMac() {
  try {
    const datos = await navigator.userAgentData?.getHighEntropyValues?.(['architecture'])
    if (datos?.architecture === 'arm') return 'arm64'
    if (datos?.architecture === 'x86') return 'x64'
  } catch {
    // sin datos: se sigue con la gráfica
  }
  try {
    const gl = document.createElement('canvas').getContext('webgl')
    const ext = gl && gl.getExtension('WEBGL_debug_renderer_info')
    const grafica = ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : ''
    if (/Apple M\d|Apple GPU/i.test(grafica)) return 'arm64'
    if (/Intel|AMD|Radeon|NVIDIA/i.test(grafica)) return 'x64'
  } catch {
    // sin WebGL
  }
  // La mayoría de los Mac vendidos desde 2020 son Apple Silicon; el enlace de Intel queda a la vista.
  return 'arm64'
}

async function leerDescargas() {
  try {
    const r = await fetch('descargas.json', { cache: 'no-cache' })
    if (!r.ok) return null
    return await r.json()
  } catch {
    return null
  }
}

function rellenarEnlaces(datos) {
  for (const a of document.querySelectorAll('[data-enlace]')) {
    const archivo = datos?.archivos?.[a.dataset.enlace]
    if (archivo) {
      a.href = archivo.url
      a.setAttribute('download', '')
      a.title = `${archivo.nombre}, ${megas(archivo.bytes)}`
    } else if (datos?.pagina) {
      a.href = datos.pagina
    }
  }
  for (const v of document.querySelectorAll('[data-version]')) {
    if (datos?.version) v.textContent = datos.version
  }
}

function rellenarSumas(datos) {
  const lista = document.querySelector('[data-lista-sumas]')
  const caja = document.querySelector('[data-sumas]')
  if (!lista || !caja || !datos?.archivos) return
  for (const archivo of Object.values(datos.archivos)) {
    if (!archivo.sha256) continue
    const dt = document.createElement('dt')
    dt.textContent = archivo.nombre
    const dd = document.createElement('dd')
    dd.textContent = archivo.sha256
    lista.append(dt, dd)
  }
  caja.hidden = !lista.children.length
}

function elegirPestana(nombre, enfocar) {
  for (const boton of document.querySelectorAll('[data-pestana]')) {
    const activa = boton.dataset.pestana === nombre
    boton.setAttribute('aria-selected', String(activa))
    boton.tabIndex = activa ? 0 : -1
    if (activa && enfocar) boton.focus()
  }
  for (const panel of document.querySelectorAll('[data-panel]')) {
    panel.hidden = panel.dataset.panel !== nombre
  }
}

function prepararPestanas() {
  const botones = [...document.querySelectorAll('[data-pestana]')]
  for (const boton of botones) {
    boton.addEventListener('click', () => elegirPestana(boton.dataset.pestana, false))
    boton.addEventListener('keydown', (e) => {
      if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return
      e.preventDefault()
      const i = botones.indexOf(boton)
      const siguiente =
        botones[(i + (e.key === 'ArrowRight' ? 1 : botones.length - 1)) % botones.length]
      elegirPestana(siguiente.dataset.pestana, true)
    })
  }
}

async function iniciar() {
  prepararPestanas()
  const [datos, este] = await Promise.all([leerDescargas(), Promise.resolve(sistema())])
  rellenarEnlaces(datos)
  rellenarSumas(datos)

  const boton = document.querySelector('[data-boton]')
  const texto = document.querySelector('[data-boton-texto]')
  const detalle = document.querySelector('[data-boton-detalle]')
  const nota = document.querySelector('[data-nota]')

  if (este === 'otro') {
    document.querySelector('[data-movil]').hidden = false
    return
  }

  elegirPestana(este, false)
  const clave = este === 'win' ? 'win-x64' : `mac-${await arquitecturaMac()}`
  const nombre = NOMBRES[clave]
  const archivo = datos?.archivos?.[clave]

  texto.textContent = nombre.texto
  detalle.textContent = archivo ? `${nombre.detalle}, ${megas(archivo.bytes)}` : nombre.detalle
  if (archivo) {
    boton.href = archivo.url
    boton.setAttribute('download', '')
  } else if (datos?.pagina) {
    boton.href = datos.pagina
  }

  // Al pulsar, además de descargar, se baja a los pasos de instalación de su sistema.
  boton.addEventListener('click', () => {
    setTimeout(() => document.getElementById('instalar').scrollIntoView(), 400)
  })

  // En la línea de «También para» se quita la opción que ya ofrece el botón.
  const repetido = document.querySelector(`[data-otras] [data-enlace="${clave}"]`)
  if (repetido) {
    const otras = [...document.querySelectorAll('[data-otras] [data-enlace]')].filter(
      (a) => a !== repetido
    )
    const p = document.querySelector('[data-otras]')
    p.textContent = 'También para '
    otras.forEach((a, i) => {
      p.append(a)
      p.append(i === otras.length - 1 ? '.' : ' y ')
    })
  }
  if (datos?.version) nota.textContent = `Gratis. Versión ${datos.version}.`
}

iniciar()
