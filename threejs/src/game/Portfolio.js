import { PORTFOLIO_URL } from '../config.js'

/**
 * Loads the portfolio in a full-size iframe right behind the game's canvas
 * (which is opaque, so it is never seen). Being on screen, as far as the
 * browser can tell, matters: off-screen frames get lazy images skipped and
 * muted videos paused.
 *
 * `ready` resolves when the portfolio says so (see bert's GameHandoff): page
 * loaded, images decoded, every video able to play through or given up on.
 * The game caps the wait as well (PORTFOLIO_WAIT_SECONDS).
 * `reveal()` then puts the frame in front of everything, already playing.
 */
export function preloadPortfolio()
{
    const frame = document.createElement('iframe')
    frame.src = PORTFOLIO_URL
    frame.title = 'portfolio'
    frame.setAttribute('aria-hidden', 'true')
    // No focus or tabbing into it until it is shown.
    frame.inert = true
    Object.assign(frame.style, {
        position: 'fixed',
        inset: '0',
        width: '100%',
        height: '100%',
        border: '0',
        zIndex: '-1',
        pointerEvents: 'none'
    })

    const log = debugLog()
    log('boarded: portfolio loading')

    const ready = new Promise((resolve) =>
    {
        const onMessage = (event) =>
        {
            const type = event.data?.type
            if (typeof type === 'string' && type.startsWith('portfolio-') && event.source !== frame.contentWindow)
            {
                log(`ignored ${type}: not from the portfolio frame (origin ${event.origin})`)
                return
            }
            if (type === 'portfolio-progress')
            {
                log(`portfolio: ${event.data.stage} (its clock ${event.data.ms} ms)`)
                return
            }
            if (event.source !== frame.contentWindow || type !== 'portfolio-ready') return
            window.removeEventListener('message', onMessage)
            const { ms, videos } = event.data
            log(`portfolio ready (its own clock ${ms ?? '?'} ms); videos: ${videos?.join(', ') || 'none'}`)
            resolve()
        }
        window.addEventListener('message', onMessage)
    })

    frame.addEventListener('load', () => log('frame load event'))
    document.body.appendChild(frame)

    return { ready, log, reveal: () => reveal(frame) }
}

/**
 * With ?debug in the game's URL: a timed list of handover events on screen,
 * so a phone with no console can show what happened. Otherwise does nothing.
 */
function debugLog()
{
    if (!new URLSearchParams(location.search).has('debug')) return () => {}

    const start = performance.now()
    const panel = document.createElement('pre')
    Object.assign(panel.style, {
        position: 'fixed',
        left: '8px',
        bottom: '8px',
        margin: '0',
        padding: '6px 8px',
        maxWidth: 'calc(100% - 16px)',
        whiteSpace: 'pre-wrap',
        font: '11px/1.4 monospace',
        color: '#0f0',
        background: 'rgba(0, 0, 0, 0.75)',
        zIndex: '2000',
        pointerEvents: 'none'
    })
    document.body.appendChild(panel)

    return (text) =>
    {
        const line = `${((performance.now() - start) / 1000).toFixed(2)}s  ${text}`
        console.info('[handover]', line)
        panel.textContent += `${line}\n`
    }
}

/** The portfolio takes over the tab: in front of the game, with its own URL and title. */
function reveal(frame)
{
    frame.inert = false
    frame.removeAttribute('aria-hidden')
    frame.style.zIndex = '1000'
    frame.style.pointerEvents = 'auto'
    frame.focus()

    // In production the portfolio is on this origin, so the address bar can say
    // /portfolio/ and a refresh lands there. In `npm run dev` it is on another
    // port, which the browser refuses; the URL just stays as it is.
    try
    {
        history.pushState(null, '', PORTFOLIO_URL)
        // Back to "/" from here: the game again, from the start.
        window.addEventListener('popstate', () => location.reload())
    }
    catch {}

    try { document.title = frame.contentDocument.title }
    catch {}

    // Back from a page the portfolio linked to can bring this one out of the
    // browser's cache as it was. Load it fresh instead.
    window.addEventListener('pageshow', (event) =>
    {
        if (event.persisted) location.reload()
    })
}
