import { ExternalLink } from '../../shared/ui/ExternalLink'
import type { Link } from '../../content'
import { BrazilFlag, GitHubIcon, LinkedInIcon } from '../../shared/icons'

function classifySocial(link: Link): 'github' | 'linkedin' | 'other' {
  const text = (link.label + ' ' + link.url).toLowerCase()
  if (text.includes('github')) return 'github'
  if (text.includes('linkedin')) return 'linkedin'
  return 'other'
}

export function Footer({ links }: { links: Link[] }) {
  const githubLink = links.find((l) => classifySocial(l) === 'github')
  const linkedinLink = links.find((l) => classifySocial(l) === 'linkedin')
  const year = new Date().getFullYear()

  return (
    <footer className="site-footer shell-bar border-t [border-top-style:solid] border-line font-display text-[13px] tracking-[.02em] text-muted">
      <div className="footer-left flex min-w-0 items-center gap-[8px] whitespace-nowrap">
        <BrazilFlag />
        <span className="opacity-55" aria-hidden="true">
          ·
        </span>
        <span>{year}</span>
        <span className="opacity-55" aria-hidden="true">
          ·
        </span>
        <span>Victor Costa</span>
      </div>

      <div
        className="footer-right flex items-center gap-[4px] [&_a]:inline-flex [&_a]:items-center [&_a]:justify-center [&_a]:transition-colors [&_a]:duration-[160ms] [&_a:hover]:text-foreground"
        aria-label="Redes sociais"
      >
        {githubLink && (
          <ExternalLink href={githubLink.url} aria-label={githubLink.label || 'GitHub'}>
            <GitHubIcon />
          </ExternalLink>
        )}
        {linkedinLink && (
          <ExternalLink href={linkedinLink.url} aria-label={linkedinLink.label || 'LinkedIn'}>
            <LinkedInIcon />
          </ExternalLink>
        )}
      </div>
    </footer>
  )
}
