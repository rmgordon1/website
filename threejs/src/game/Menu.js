import { ACHIEVEMENTS } from './Achievements.js'
import { SENSITIVITY } from './Settings.js'
import { HOME_URL } from '../config.js'

/** How long an unlock toast stays up, in milliseconds. */
const TOAST_MS = 3200
/** The reset button asks again; the second press has to come within this. */
const CONFIRM_MS = 3000

/**
 * The pause screen's menu: tabs for controls, achievements and settings.
 * HUD still shows and hides the screen; this fills it in. View and
 * invert stay with HUD, which already labels them.
 */
export class Menu
{
    /**
     * @param {import('./Achievements.js').Achievements} achievements
     * @param {import('./Settings.js').Settings} settings
     * @param {{ onSensitivity: (value: number) => void, onQuality: (quality: string) => void, onMatrixSky: (on: boolean) => void }} hooks
     */
    constructor(achievements, settings, { onSensitivity, onQuality, onMatrixSky })
    {
        this.achievements = achievements
        this.settings = settings
        this.onSensitivity = onSensitivity
        this.onQuality = onQuality
        this.onMatrixSky = onMatrixSky

        this.tabs = document.querySelectorAll('[data-menu-tab]')
        this.pages = document.querySelectorAll('[data-menu-page]')
        this.list = document.querySelector('[data-achievement-list]')
        this.count = document.querySelector('[data-achievement-count]')
        this.sensitivity = document.querySelector('[data-sensitivity]')
        this.sensitivityValue = document.querySelector('[data-sensitivity-value]')
        this.qualityToggle = document.querySelector('[data-quality-toggle]')
        this.resetButton = document.querySelector('[data-reset-achievements]')
        this.matrixSkyRow = document.querySelector('[data-matrix-sky-row]')
        this.matrixSkyLabel = document.querySelector('[data-matrix-sky-label]')
        this.matrixSkyToggle = document.querySelector('[data-matrix-sky-toggle]')
        this.toast = document.querySelector('[data-toast]')

        // "return home" beside resume. HOME_URL, because dev serves the site on another port.
        const home = document.querySelector('[data-home-link]')
        if (home) home.href = HOME_URL
        this.toastQueue = []
        this.toastTimer = null
        this.confirmTimer = null

        for (const tab of this.tabs) tab.addEventListener('click', () => this.showTab(tab.dataset.menuTab))

        this.#setupSensitivity()
        this.#setupQuality()
        this.#setupMatrixSky()
        this.#setupReset()

        achievements.onChange = () =>
        {
            this.renderAchievements()
            this.showMatrixSky()
        }
        achievements.onUnlock = (achievement) => this.#queueToast(achievement)
        this.renderAchievements()
        this.showMatrixSky()
    }

    /**
     * The Matrix sky row: always listed, but ??? and switched off until
     * "Demolition" is earned. Unlocked, it reads the saved setting. A reset
     * locks it again, and takes the sky with it.
     */
    showMatrixSky()
    {
        const unlocked = this.achievements.has('demolition')
        if (!unlocked && this.settings.matrixSky)
        {
            this.settings.setMatrixSky(false)
            this.onMatrixSky(false)
        }
        this.matrixSkyRow.classList.toggle('is-locked', !unlocked)
        this.matrixSkyLabel.textContent = unlocked ? 'matrix sky' : '???'
        this.matrixSkyToggle.disabled = !unlocked
        this.matrixSkyToggle.textContent = unlocked ? (this.settings.matrixSky ? 'on' : 'off') : '???'
    }

    #setupMatrixSky()
    {
        this.matrixSkyToggle.addEventListener('click', () =>
        {
            this.settings.setMatrixSky(!this.settings.matrixSky)
            this.showMatrixSky()
            this.onMatrixSky(this.settings.matrixSky)
        })
    }

    showTab(name)
    {
        for (const tab of this.tabs) tab.setAttribute('aria-selected', String(tab.dataset.menuTab === name))
        for (const page of this.pages) page.hidden = page.dataset.menuPage !== name
    }

    renderAchievements()
    {
        const { achievements } = this
        this.count.textContent = `${achievements.count}/${achievements.total}`
        const list = document.createElement('ul')
        list.className = 'achievements'

        for (const entry of ACHIEVEMENTS)
        {
            const earned = achievements.has(entry.id)
            const item = document.createElement('li')
            item.className = earned ? 'achievement is-earned' : 'achievement'

            const mark = document.createElement('span')
            mark.className = 'achievement__mark'
            mark.setAttribute('aria-hidden', 'true')
            mark.textContent = earned ? '★' : '☆'

            const text = document.createElement('span')
            const name = document.createElement('strong')
            name.append(achievementName(entry))
            const description = document.createElement('small')
            description.textContent = entry.description
            text.append(name, description)
            // The reward stays a surprise until it is earned (the toast announces it then).
            if (entry.reward && earned)
            {
                const reward = document.createElement('small')
                reward.className = 'achievement__reward'
                reward.textContent = `Reward: ${entry.reward}.`
                text.append(reward)
            }

            item.append(mark, text)
            item.setAttribute('aria-label', `${spokenName(entry)}: ${entry.description} ${earned ? 'Earned.' : 'Not yet earned.'}`)
            list.append(item)
        }

        this.list.replaceChildren(list)
    }

    #setupSensitivity()
    {
        const { sensitivity, sensitivityValue, settings } = this
        sensitivity.min = SENSITIVITY.min
        sensitivity.max = SENSITIVITY.max
        sensitivity.step = SENSITIVITY.step
        sensitivity.value = settings.sensitivity

        const show = () => { sensitivityValue.textContent = `${settings.sensitivity.toFixed(1)}×` }
        show()

        sensitivity.addEventListener('input', () =>
        {
            settings.setSensitivity(sensitivity.value)
            show()
            this.onSensitivity(settings.sensitivity)
        })
    }

    #setupQuality()
    {
        const show = () => { this.qualityToggle.textContent = this.settings.quality }
        show()

        this.qualityToggle.addEventListener('click', () =>
        {
            this.settings.setQuality(this.settings.quality === 'high' ? 'low' : 'high')
            show()
            this.onQuality(this.settings.quality)
        })
    }

    #setupReset()
    {
        const button = this.resetButton
        const idle = () =>
        {
            clearTimeout(this.confirmTimer)
            this.confirmTimer = null
            button.textContent = 'reset'
            button.classList.remove('is-armed')
        }

        button.addEventListener('click', () =>
        {
            if (this.confirmTimer === null)
            {
                button.textContent = 'press again to reset'
                button.classList.add('is-armed')
                this.confirmTimer = setTimeout(idle, CONFIRM_MS)
                return
            }

            this.achievements.reset()
            idle()
            button.textContent = 'done'
            setTimeout(() => { if (this.confirmTimer === null) button.textContent = 'reset' }, 1500)
        })
    }

    /** One toast at a time; several unlocks at once take turns. */
    #queueToast(achievement)
    {
        this.toastQueue.push(achievement)
        if (this.toastTimer === null) this.#nextToast()
    }

    #nextToast()
    {
        const achievement = this.toastQueue.shift()
        if (!achievement)
        {
            this.toastTimer = null
            return
        }

        this.toast.replaceChildren()
        const label = document.createElement('small')
        label.textContent = 'achievement unlocked'
        const name = document.createElement('strong')
        name.append(achievementName(achievement))
        const description = document.createElement('span')
        description.className = 'toast__description'
        description.textContent = achievement.description
        this.toast.append(label, name, description)
        if (achievement.reward)
        {
            const reward = document.createElement('span')
            reward.className = 'toast__reward'
            reward.textContent = achievement.reward
            this.toast.append(reward)
        }
        this.toast.classList.add('is-visible')

        this.toastTimer = setTimeout(() =>
        {
            this.toast.classList.remove('is-visible')
            // Let it slide away before the next one comes in.
            this.toastTimer = setTimeout(() => this.#nextToast(), 450)
        }, TOAST_MS)
    }
}

/** An achievement's name, with its `struck` word (if any) crossed out. */
function achievementName({ name, struck })
{
    const at = struck ? name.indexOf(struck) : -1
    if (at < 0) return document.createTextNode(name)

    const crossed = document.createElement('s')
    crossed.textContent = struck
    const fragment = document.createDocumentFragment()
    fragment.append(name.slice(0, at), crossed, name.slice(at + struck.length))
    return fragment
}

/** The name as it reads aloud: a crossed-out word is left out. */
function spokenName({ name, struck })
{
    return struck ? name.replace(struck, '').replace(/\s+/g, ' ').trim() : name
}
