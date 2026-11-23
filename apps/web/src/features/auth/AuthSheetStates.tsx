import { Link } from 'react-router-dom';
import { AuthSheet } from './AuthSheet';

export function AuthSheetLoading() {
  return <AuthSheet><p className="framing-auth-notice" role="status">Menyiapkan akses akun...</p></AuthSheet>;
}

export function AuthSheetUnavailable() {
  return (
    <AuthSheet>
      <section className="framing-auth-content">
        <h1>Akun belum tersedia.</h1>
        <p className="framing-auth-deck">Kamu tetap bisa melihat Framing dan mencoba tanpa akun.</p>
        <Link className="framing-auth-primary" to="/login">Lihat pilihan masuk</Link>
      </section>
    </AuthSheet>
  );
}
