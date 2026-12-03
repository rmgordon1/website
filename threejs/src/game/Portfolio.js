import { HOME_URL } from '../config.js'

/**
 * Loads the site's home page (/home, the cockpit) in a full-size iframe right behind the game's canvas
 * (which is opaque, so it is never seen). Being on screen, as far as the
 * browser can tell, matters: off-screen frames get lazy images skipped and
 * muted videos paused.
 *
 * `ready` resolves when the page says so (see bert's GameHandoff): page
 * loaded, images decoded, every video able to play through or given up on.
 * The game caps the wait as well (PORTFOLIO_WAIT_SECONDS).
 * `reveal()` then puts the frame in front of everything, already playing.
 */
export function preloadPortfolio()
{
    const frame = document.createElement('iframe')
    frame.src = HOME_URL
    frame.title = 'home'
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

    const ready = new Promise((resolve) =>
    {
        const onMessage = (event) =>
        {
            if (event.source !== frame.contentWindow || event.data?.type !== 'portfolio-ready') return
            window.removeEventListener('message', onMessage)
            resolve()
        }
        window.addEventListener('message', onMessage)
    })

    document.body.appendChild(frame)

    return { ready, reveal: () => reveal(frame) }
}

/** The home page takes over the tab: in front of the game, with its own URL and title. */
function reveal(frame)
{
    frame.inert = false
    frame.removeAttribute('aria-hidden')
    frame.style.zIndex = '1000'
    frame.style.pointerEvents = 'auto'
    frame.focus()

    // In production the home page is on this origin, so the address bar can say
    // /home and a refresh lands there. In `npm run dev` it is on another
    // port, which the browser refuses; the URL just stays as it is.
    try
    {
        history.pushState(null, '', HOME_URL)
        // Back to /elephant-simulator/ from here: the game again, from the start.
        window.addEventListener('popstate', () => location.reload())
    }
    catch {}

    try { document.title = frame.contentDocument.title }
    catch {}

    // Back from a page the home page linked to can bring this one out of the
    // browser's cache as it was. Load it fresh instead.
    window.addEventListener('pageshow', (event) =>
    {
        if (event.persisted) location.reload()
    })
}
