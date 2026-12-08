// Parte carregada sob demanda que falha (rede instável, ou versão nova publicada com o app aberto) não pode apagar a tela:
// sem isto, a comemoração de um recorde que não baixasse deixaria o treino inteiro em branco.
import { Component, type ReactNode } from 'react'

export class Safe extends Component<{ children: ReactNode; fallback?: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  render() { return this.state.failed ? this.props.fallback ?? null : this.props.children }
}
