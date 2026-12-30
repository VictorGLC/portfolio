import { ProjectMenu, projectView, type ProjectNav } from '../../features/projects/ProjectMenu'
import { useState } from 'react'
import type { Data, Key } from '../../content'

function FallbackProjects(nav: ProjectNav) {
  const [cursor, highlight] = useState(0)
  return <ProjectMenu view={projectView(nav, cursor, highlight)} />
}

export function FallbackStage({
  selected,
  select,
  data,
  current,
  navigate,
}: {
  data?: Data
  selected: string | null
  select: ProjectNav['select']
  current: Key | null
  navigate: (next: Key | null) => void
}) {
  if (!current) {
    return (
      <div
        className="fallback-hotspots absolute inset-0 z-[5]"
        aria-label="Objetos interativos do laboratório"
      >
        <button
          id="projects"
          className="fallback-spot projects absolute top-[49%] left-[17%]"
          onClick={() => navigate('projects')}
        >
          <span>Projetos — computador</span>
        </button>
        <button
          id="about"
          className="fallback-spot about absolute top-[31%] left-[25%]"
          onClick={() => navigate('about')}
        >
          <span>Sobre Mim — mural</span>
        </button>
      </div>
    )
  }
  if (!data) return null
  const about = data.about
  return (
    <div className="fallback-modal absolute inset-0 z-[6] grid place-items-center bg-background/82 p-[16px]">
      {current === 'gallery' && data.gallery ? (
        <figure className="line-still flex gap-[2vw] [&_img]:h-[30vw] [&_img]:w-[27vw] [&_img]:object-cover">
          {data.gallery.photos.map((photo) => (
            <img key={photo.src} src={photo.src} alt={photo.alt} />
          ))}
        </figure>
      ) : current === 'about' && about ? (
        <article
          className="note grid max-w-[440px] gap-[10px] border border-solid border-line bg-surface p-[20px]"
          aria-label="Sobre Mim"
        >
          <div>
            <small>SOBRE MIM</small>
            <h1>{about.name}</h1>
            <p>{about.intro}</p>
            <p>{about.education}</p>
            <p>{about.interests.join(' · ')}</p>
          </div>
        </article>
      ) : (
        current === 'projects' &&
        data.projects.length > 0 && (
          <FallbackProjects projects={data.projects} selected={selected} select={select} />
        )
      )}
    </div>
  )
}
