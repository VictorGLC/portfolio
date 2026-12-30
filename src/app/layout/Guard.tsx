import { Component, type ReactNode } from 'react'

export class Guard extends Component<{ children: ReactNode; onFail: () => void }, { error: boolean }> {
  state = { error: false }
  static getDerivedStateFromError() {
    return { error: true }
  }
  componentDidCatch() {
    this.props.onFail()
  }
  render() {
    return this.state.error ? null : this.props.children
  }
}
