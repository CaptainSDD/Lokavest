import { Component, type ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';

class Boundary extends Component<{ children: ReactNode; pathname: string }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() { return { failed: true }; }

  componentDidUpdate(previous: Readonly<{ pathname: string }>) {
    if (this.state.failed && this.props.pathname !== previous.pathname) this.setState({ failed: false });
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return <main className="route-fallback">
      <section>
        <h1>Halaman belum bisa dibuka</h1>
        <p>Muat ulang halaman atau buka beranda untuk melanjutkan rencanamu.</p>
        <p><button type="button" onClick={() => window.location.reload()}>Muat ulang halaman</button></p>
        <Link to="/beranda">Buka beranda</Link>
      </section>
    </main>;
  }
}

export function RouteErrorBoundary({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  return <Boundary pathname={pathname}>{children}</Boundary>;
}
