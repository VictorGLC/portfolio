import type { ComponentPropsWithoutRef } from 'react'

type ExternalLinkProps = Omit<ComponentPropsWithoutRef<'a'>, 'target' | 'rel'>

export function ExternalLink(props: ExternalLinkProps) {
  return <a {...props} target="_blank" rel="noreferrer" />
}
