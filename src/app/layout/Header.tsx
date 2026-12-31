import { ExternalLink } from '../../shared/ui/ExternalLink'
import type { Key, Link } from '../../content'
import {
  BoardIcon,
  GalleryIcon,
  GitHubIcon,
  HomeIcon,
  LinkedInIcon,
  MenuIcon,
  MonitorIcon,
  PdfIcon,
} from '../../shared/icons'
import { sections } from '../navigation/routes'
import type { Navigation } from '../navigation/useNavigation'

type HeaderProps = { navigation: Navigation; links: Link[]; resumeUrl?: string; showGallery: boolean }
const brand =
  'inline-flex items-center min-h-[44px] font-display text-[18px] font-medium tracking-[.01em] text-[#ededed]'

function SectionIcon({ section }: { section: Key | null }) {
  if (section === 'about') return <BoardIcon />
  if (section === 'projects') return <MonitorIcon />
  if (section === 'gallery') return <GalleryIcon />
  return <HomeIcon />
}

function SocialIcon({ label }: { label: string }) {
  if (/github/i.test(label)) return <GitHubIcon />
  if (/linkedin/i.test(label)) return <LinkedInIcon />
  return null
}

export function Header(props: HeaderProps) {
  const { current, navigate, back } = props.navigation
  return (
    <header className="site-header z-20 flex items-center justify-between px-[24px] pt-[24px] pb-[4px]">
      <div className="header-left flex items-center gap-[10px]">
        <NavigationMenu {...props} />
        {current ? (
          <button
            type="button"
            className={brand + ' brand-link transition-colors duration-[150ms] hover:text-white'}
            onClick={() => navigate(null)}
          >
            Victor Costa
          </button>
        ) : (
          <span className={brand}>Victor Costa</span>
        )}
        {current && (
          <button
            type="button"
            id="back"
            className="back-btn inline-flex min-h-[44px] items-center rounded-[10px] px-[12px] font-display text-[14px] font-normal text-[#8a8a8a] transition-colors duration-[150ms] hover:bg-[#141414] hover:text-[#ededed] motion-reduce:transition-none"
            onClick={back}
          >
            ← Voltar
          </button>
        )}
      </div>
    </header>
  )
}

function NavigationMenu({ navigation, links, resumeUrl, showGallery }: HeaderProps) {
  const { current, navigate, menuOpen, setMenuOpen, menuRef, toggleRef } = navigation
  const items: { key: Key | null; label: string }[] = [
    { key: null, label: 'Início' },
    ...sections.filter((item) => showGallery || item.key !== 'gallery'),
  ]
  return (
    <div className="menu-wrap relative">
      <button
        ref={toggleRef}
        type="button"
        id="menu-toggle"
        className={[
          'menu-btn grid size-[44px] place-items-center rounded-[10px] border-0 transition-colors duration-[150ms] motion-reduce:transition-none',
          menuOpen
            ? 'bg-[#141414] text-[#ededed]'
            : 'bg-transparent text-[#8a8a8a] hover:bg-[#141414] hover:text-[#ededed]',
        ].join(' ')}
        aria-label={menuOpen ? 'Fechar menu de navegação' : 'Abrir menu de navegação'}
        aria-expanded={menuOpen}
        aria-controls="site-menu"
        onClick={() => setMenuOpen((open) => !open)}
      >
        <MenuIcon open={menuOpen} />
      </button>
      {menuOpen && (
        <div
          ref={menuRef}
          id="site-menu"
          className="menu-drawer absolute top-[calc(100%+8px)] left-0 z-40 grid max-h-[calc(100dvh-84px)] min-w-[208px] animate-[appear_0.16s_ease-out] gap-[6px] overflow-y-auto rounded-[12px] border border-solid border-[#262626] bg-[#141414] p-[6px] text-[#ededed] motion-reduce:animate-none"
          role="region"
          aria-label="Navegação principal"
        >
          <nav className="grid gap-[2px]" aria-label="Seções">
            {items.map((item) => (
              <button
                key={item.label}
                className="menu-item"
                type="button"
                aria-current={current === item.key ? 'page' : undefined}
                onClick={() => navigate(item.key)}
              >
                <SectionIcon section={item.key} />
                <span>{item.label}</span>
              </button>
            ))}
            {resumeUrl && (
              <ExternalLink
                className="menu-item"
                href={resumeUrl}
                aria-label="Currículo (PDF, abre em nova aba)"
                onClick={() => {
                  setMenuOpen(false)
                  toggleRef.current?.focus()
                }}
              >
                <PdfIcon />
                <span>Currículo</span>
              </ExternalLink>
            )}
          </nav>
          {links.length > 0 && (
            <div
              className="menu-social grid gap-[2px] border-t [border-top-style:solid] border-[#262626] pt-[6px]"
              aria-label="Links externos"
            >
              {links.map((link) => (
                <ExternalLink key={link.url} className="menu-item" href={link.url}>
                  <SocialIcon label={link.label} />
                  <span>{link.label}</span>
                </ExternalLink>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
