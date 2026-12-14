// Startkatalog des Moduls Bewegung (Etappe 4, Schritt 2).
// MET-Werte unverändert aus dem 2024 Adult Compendium of Physical Activities (Herrmann et al. 2024),
// mit Code der Aktivität. Beschreibungen in eigenen Worten. Geprüft gegen die Wertetabelle vom 14.12.2026
// (docs/datenquellen.md). Auflage des Compendium: Werte nicht ändern, keine Aktivitäten mit verschiedenen
// MET-Werten zusammenfassen. Deshalb hat jede Stufe einer Übung genau einen Code.

export type Intensity = 'light' | 'moderate' | 'vigorous'
export type Measure = 'reps' | 'hold' | 'duration'
export const INTENSITIES: Intensity[] = ['light', 'moderate', 'vigorous']

export interface Activity {
  code: string
  met: number
  /** eigene Beschreibung auf Deutsch */
  label: string
}

/** Compendium-Aktivitäten, die der Katalog nutzt und die für eigene Übungen wählbar sind. */
export const ACTIVITIES: Activity[] = [
  // Kraft mit Körpergewicht und Gewichten
  { code: '02024', met: 2.8, label: 'Kraftübungen mit Körpergewicht, leicht (z. B. Crunches, Unterarmstütz)' },
  { code: '02022', met: 3.8, label: 'Kraftübungen mit Körpergewicht, mittel (z. B. Liegestütze, Ausfallschritte)' },
  { code: '02020', met: 7.5, label: 'Kraftübungen mit Körpergewicht, intensiv (z. B. Burpees, Klimmzüge, Hampelmann)' },
  { code: '02034', met: 3.5, label: 'Zirkeltraining, leicht' },
  { code: '02035', met: 5.0, label: 'Zirkeltraining, mittel' },
  { code: '02032', met: 6.0, label: 'Zirkeltraining mit Körpergewicht' },
  { code: '02054', met: 3.5, label: 'Krafttraining mit Gewichten, mehrere Übungen, 8–15 Wiederholungen' },
  { code: '02050', met: 6.0, label: 'Krafttraining mit Gewichten, intensiv' },
  { code: '02058', met: 9.8, label: 'Kettlebell-Swings' },
  { code: '02210', met: 7.0, label: 'Intervalltraining, mittel' },
  { code: '02214', met: 11.0, label: 'Intervalltraining, intensiv (z. B. Burpees, Mountain Climbers, Tabata)' },
  { code: '02068', met: 11.0, label: 'Seilspringen' },
  { code: '02340', met: 2.8, label: 'Aufstehen vom Stuhl, 6–12 Mal pro Minute' },
  { code: '02344', met: 4.0, label: 'Aufstehen vom Stuhl, 18–24 Mal pro Minute' },
  // Beweglichkeit
  { code: '02101', met: 2.3, label: 'Dehnen, leicht' },
  { code: '02175', met: 2.3, label: 'Yoga, allgemein' },
  { code: '02160', met: 4.0, label: 'Power Yoga' },
  { code: '02105', met: 2.8, label: 'Pilates' },
  // Geräte zu Hause und im Studio
  { code: '01214', met: 4.0, label: 'Fahrradergometer, etwa 50 Watt' },
  { code: '01220', met: 6.0, label: 'Fahrradergometer, 90–100 Watt' },
  { code: '01228', met: 8.0, label: 'Fahrradergometer, 126–150 Watt' },
  { code: '02071', met: 5.0, label: 'Rudergerät, unter 100 Watt' },
  { code: '02072', met: 7.5, label: 'Rudergerät, 100–149 Watt' },
  { code: '02073', met: 11.0, label: 'Rudergerät, 150–199 Watt' },
  { code: '02048', met: 5.0, label: 'Crosstrainer, mittel' },
  { code: '02049', met: 9.0, label: 'Crosstrainer, intensiv' },
  { code: '02060', met: 5.5, label: 'Fitnessstudio, allgemein' },
  { code: '02310', met: 6.5, label: 'Zumba-Kurs' },
  // Gehen, Laufen, Radfahren, Schwimmen
  { code: '17190', met: 3.8, label: 'Gehen, 4,5–5,5 km/h' },
  { code: '17200', met: 4.8, label: 'Gehen, zügig, 5,6–6,3 km/h' },
  { code: '17220', met: 5.5, label: 'Gehen, sehr zügig, 6,4–7,0 km/h' },
  { code: '17302', met: 4.3, label: 'Nordic Walking, 4,0–5,6 km/h' },
  { code: '17304', met: 5.3, label: 'Nordic Walking, 5,8–7,1 km/h' },
  { code: '17082', met: 5.3, label: 'Wandern, normales Tempo, ohne Gepäck' },
  { code: '17165', met: 3.0, label: 'Mit dem Hund gehen' },
  { code: '17133', met: 4.5, label: 'Treppensteigen, langsam' },
  { code: '17131', met: 6.8, label: 'Treppensteigen, allgemein' },
  { code: '12020', met: 7.5, label: 'Joggen, eigenes Tempo' },
  { code: '12050', met: 9.3, label: 'Laufen, etwa 10 km/h' },
  { code: '12070', met: 11.0, label: 'Laufen, etwa 11,3 km/h' },
  { code: '01015', met: 4.3, label: 'Radfahren, leichtes Tempo' },
  { code: '01016', met: 7.0, label: 'Radfahren, mittleres Tempo' },
  { code: '01017', met: 9.0, label: 'Radfahren, zügiges Tempo' },
  { code: '18265', met: 5.3, label: 'Brustschwimmen, gemütlich' },
  { code: '18240', met: 5.8, label: 'Kraulen, langsam' },
  { code: '18230', met: 9.8, label: 'Kraulen, schnell' },
  { code: '18355', met: 5.5, label: 'Wassergymnastik' },
]

export type Levels = Partial<Record<Intensity, string>>

export interface Exercise {
  id: string
  name: string
  measure: Measure
  /** Code der Compendium-Aktivität je Intensität */
  levels: Levels
  /** eigene Übung (Tabelle bewegung_exercises) oder Katalog */
  own?: boolean
}

const body: Levels = { light: '02024', moderate: '02022', vigorous: '02020' }

/** Übungen des Startkatalogs: Schwerpunkt Training zu Hause mit Körpergewicht und Ergometer (Plan). */
export const EXERCISES: Exercise[] = [
  { id: 'kniebeugen', name: 'Kniebeugen', measure: 'reps', levels: body },
  { id: 'liegestuetze', name: 'Liegestütze', measure: 'reps', levels: body },
  { id: 'ausfallschritte', name: 'Ausfallschritte', measure: 'reps', levels: body },
  { id: 'crunches', name: 'Crunches', measure: 'reps', levels: body },
  { id: 'bruecke', name: 'Brücke', measure: 'reps', levels: body },
  { id: 'burpees', name: 'Burpees', measure: 'reps', levels: { moderate: '02022', vigorous: '02020' } },
  { id: 'stuhl', name: 'Aufstehen vom Stuhl', measure: 'reps', levels: { light: '02340', moderate: '02344' } },
  { id: 'kettlebell', name: 'Kettlebell-Swings', measure: 'reps', levels: { vigorous: '02058' } },
  { id: 'unterarmstuetz', name: 'Unterarmstütz', measure: 'hold', levels: { light: '02024', moderate: '02022' } },
  { id: 'seitstuetz', name: 'Seitstütz', measure: 'hold', levels: { light: '02024', moderate: '02022' } },
  { id: 'wandsitzen', name: 'Wandsitzen', measure: 'hold', levels: { light: '02024', moderate: '02022' } },
  { id: 'hampelmann', name: 'Hampelmann', measure: 'duration', levels: { moderate: '02022', vigorous: '02020' } },
  { id: 'mountain_climbers', name: 'Mountain Climbers', measure: 'duration', levels: { moderate: '02210', vigorous: '02214' } },
  { id: 'hiit', name: 'Intervalltraining', measure: 'duration', levels: { moderate: '02210', vigorous: '02214' } },
  { id: 'zirkel', name: 'Zirkeltraining', measure: 'duration', levels: { light: '02034', moderate: '02035', vigorous: '02032' } },
  { id: 'seilspringen', name: 'Seilspringen', measure: 'duration', levels: { vigorous: '02068' } },
  { id: 'gewichte', name: 'Krafttraining mit Gewichten', measure: 'duration', levels: { moderate: '02054', vigorous: '02050' } },
  { id: 'dehnen', name: 'Dehnen', measure: 'duration', levels: { light: '02101' } },
  { id: 'yoga', name: 'Yoga', measure: 'duration', levels: { light: '02175', vigorous: '02160' } },
  { id: 'pilates', name: 'Pilates', measure: 'duration', levels: { light: '02105' } },
  { id: 'ergometer', name: 'Fahrradergometer', measure: 'duration', levels: { light: '01214', moderate: '01220', vigorous: '01228' } },
  { id: 'rudergeraet', name: 'Rudergerät', measure: 'duration', levels: { light: '02071', moderate: '02072', vigorous: '02073' } },
  { id: 'crosstrainer', name: 'Crosstrainer', measure: 'duration', levels: { moderate: '02048', vigorous: '02049' } },
  { id: 'studio', name: 'Fitnessstudio', measure: 'duration', levels: { moderate: '02060' } },
  { id: 'zumba', name: 'Zumba', measure: 'duration', levels: { moderate: '02310' } },
  { id: 'gehen', name: 'Gehen', measure: 'duration', levels: { light: '17190', moderate: '17200', vigorous: '17220' } },
  { id: 'nordic_walking', name: 'Nordic Walking', measure: 'duration', levels: { moderate: '17302', vigorous: '17304' } },
  { id: 'wandern', name: 'Wandern', measure: 'duration', levels: { moderate: '17082' } },
  { id: 'hund', name: 'Mit dem Hund gehen', measure: 'duration', levels: { light: '17165' } },
  { id: 'treppe', name: 'Treppensteigen', measure: 'duration', levels: { light: '17133', moderate: '17131' } },
  { id: 'laufen', name: 'Laufen', measure: 'duration', levels: { light: '12020', moderate: '12050', vigorous: '12070' } },
  { id: 'radfahren', name: 'Radfahren', measure: 'duration', levels: { light: '01015', moderate: '01016', vigorous: '01017' } },
  { id: 'schwimmen', name: 'Schwimmen', measure: 'duration', levels: { light: '18265', moderate: '18240', vigorous: '18230' } },
  { id: 'wassergymnastik', name: 'Wassergymnastik', measure: 'duration', levels: { moderate: '18355' } },
]

const byCode = new Map(ACTIVITIES.map((a) => [a.code, a]))

export function activity(code: string | undefined): Activity | null {
  return (code && byCode.get(code)) || null
}

/** Intensitäten, die eine Übung anbietet, in fester Reihenfolge. */
export function intensitiesOf(e: Pick<Exercise, 'levels'>): Intensity[] {
  return INTENSITIES.filter((i) => activity(e.levels[i]))
}

/** Voreinstellung: mittel, sonst die erste vorhandene Stufe. */
export function defaultIntensity(e: Pick<Exercise, 'levels'>): Intensity | null {
  const list = intensitiesOf(e)
  return list.includes('moderate') ? 'moderate' : (list[0] ?? null)
}

/** Suche über Katalog und eigene Übungen, ohne Groß-/Kleinschreibung und Umlaute. */
export function searchExercises(list: Exercise[], query: string): Exercise[] {
  const fold = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/ß/g, 'ss')
  const q = fold(query.trim())
  const hits = q ? list.filter((e) => fold(e.name).includes(q)) : list
  return [...hits].sort((a, b) => Number(!!b.own) - Number(!!a.own) || a.name.localeCompare(b.name, 'de'))
}
