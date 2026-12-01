/**
 * Øvelsesforløb. Al tekst er skrevet til denne app – ikke kopieret fra Adrian Wells' ATT-protokol.
 * Vis gerne teksterne til din terapeut og tilpas dem.
 */
import { SOUNDS } from './audio'

export interface Cue {
  /** sekunder fra start */
  at: number
  text: string
  /** fasenavn vist på skærmen */
  phase?: string
  /** læs ikke højt (kun vis) */
  silent?: boolean
  bell?: boolean
}

export interface Script {
  id: ExerciseType
  title: string
  duration: number
  sounds: boolean
  cues: Cue[]
}

export type ExerciseType = 'att' | 'dm'

const [clock, knock, hiss, birds] = SOUNDS

function attScript(): Script {
  const cues: Cue[] = [
    {
      at: 0,
      phase: 'Forberedelse',
      text:
        'Sæt dig godt til rette, og hvil blikket på et fast punkt foran dig. ' +
        'Du skal træne din evne til at styre opmærksomheden. Det handler ikke om at slappe af eller om at få tanker til at forsvinde. ' +
        'Hvis tanker eller følelser dukker op, så lad dem bare være der i baggrunden, og bliv ved med øvelsen.',
    },
  ]

  // 1) Fokus på én lyd ad gangen (30–330 s)
  const selective = [clock, knock, hiss, birds]
  selective.forEach((s, i) => {
    const start = 30 + i * 75
    cues.push({
      at: start,
      phase: 'Fokus på én lyd',
      text: `Ret nu hele din opmærksomhed mod ${s.name.toLowerCase()} ${s.where}. Lad de andre lyde være i baggrunden, og hold fast i ${s.name.toLowerCase()}.`,
    })
    cues.push({
      at: start + 40,
      phase: 'Fokus på én lyd',
      text: `Bliv ved ${s.name.toLowerCase()}. Glider opmærksomheden, så før den roligt tilbage.`,
    })
  })

  // 2) Hurtige skift (330–600 s)
  cues.push({
    at: 330,
    phase: 'Skift mellem lydene',
    text: 'Nu skal du skifte mellem lydene. Hver gang du hører navnet på en lyd, flytter du hele opmærksomheden derhen.',
  })
  const order = [0, 2, 1, 3, 0, 1, 2, 3, 1, 0, 3, 2, 0, 3, 1, 2, 3, 0, 2, 1, 3, 1, 0, 2, 1, 3, 2, 0]
  order.forEach((idx, k) => {
    cues.push({ at: 345 + k * 9, phase: 'Skift mellem lydene', text: SOUNDS[idx].name })
  })

  // 3) Delt opmærksomhed (600–690 s)
  cues.push({
    at: 600,
    phase: 'Alle lyde på én gang',
    text: 'Udvid nu opmærksomheden, så den rummer alle lydene på samme tid: tikkene, banken, susen og kvidren. Prøv at høre dem alle samtidig.',
  })
  cues.push({ at: 645, phase: 'Alle lyde på én gang', text: 'Læg mærke til, hvor mange lyde du kan holde i opmærksomheden på én gang.' })

  cues.push({
    at: 690,
    phase: 'Afslutning',
    bell: true,
    text: 'Øvelsen er slut. Du har trænet at bestemme, hvor din opmærksomhed skal være. Det er en færdighed, der bliver stærkere, jo mere du øver.',
  })

  return { id: 'att', title: 'Opmærksomhedstræning', duration: 720, sounds: true, cues }
}

const DM_REMINDERS = [
  'Forestil dig, at tanken er en bil, der kører forbi uden for vinduet. Du ser den, men du går ikke ud for at stoppe den.',
  'Hvis du opdager, at du er begyndt at tænke videre på tanken, så læg bare mærke til det, og træd et skridt tilbage igen.',
  'En tanke er noget, der sker i sindet. Den er hverken en ordre eller et faktum.',
  'Lad tanken være, hvor den er. Den må gerne blive, og den må gerne forsvinde af sig selv.',
  'Læg mærke til, at der er dig, der ser tanken – og så er der tanken.',
]

function dmScript(minutes: number): Script {
  const duration = minutes * 60
  const cues: Cue[] = [
    {
      at: 0,
      phase: 'Forberedelse',
      text: 'Sæt dig til rette. Kald en tanke frem, som plejer at bekymre dig – eller lad den første tanke, der dukker op, være god nok.',
    },
    {
      at: 15,
      phase: 'Distanceret opmærksomhed',
      text: 'Læg mærke til tanken. Du behøver ikke gøre noget ved den. Du skal ikke analysere den, løse den eller skubbe den væk. Bare se den.',
    },
  ]
  let k = 0
  for (let t = 60; t < duration - 30; t += 60) {
    cues.push({ at: t, phase: 'Distanceret opmærksomhed', text: DM_REMINDERS[k++ % DM_REMINDERS.length] })
  }
  cues.push({
    at: duration - 15,
    phase: 'Afslutning',
    bell: true,
    text: 'Øvelsen er slut. Tanken kan godt være der endnu – det er helt i orden.',
  })
  return { id: 'dm', title: 'Distanceret opmærksomhed', duration, sounds: false, cues }
}

export function getScript(type: ExerciseType, minutes = 5): Script {
  return type === 'att' ? attScript() : dmScript(minutes)
}
