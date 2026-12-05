import { Spark } from './Icons'

interface PreloaderProps {
  loaded: number
  total: number
  done: boolean
}

export function Preloader({ loaded, total, done }: PreloaderProps) {
  const ratio = total > 0 ? Math.min(1, loaded / total) : 0
  const percent = Math.round(ratio * 100)

  return (
    <div className={`preloader ${done ? 'is-done' : ''}`} aria-hidden={done}>
      <div className="preloader-inner">
        <div className="preloader-mark">
          <Spark size={30} />
        </div>
        <div className="preloader-wordmark">LUMEN</div>
        <p className="preloader-tagline">An infinite visual field</p>
        <div className="preloader-progress">
          <span style={{ transform: `scaleX(${Math.max(0.02, ratio)})` }} />
        </div>
        <div className="preloader-status">
          <span>{done ? 'Entering the field' : 'Assembling the field'}</span>
          <span>{String(percent).padStart(3, '0')}</span>
        </div>
      </div>
      <div className="preloader-corner">
        <span>LUMEN / 01</span>
        <span>{total > 0 ? total : 199} photographs</span>
      </div>
    </div>
  )
}
