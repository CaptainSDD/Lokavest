import { Link } from 'react-router-dom';
import { AuthSheet } from './AuthSheet';

export function AuthSheetLoading() {
  return <AuthSheet><p className="lokavest-auth-notice" role="status">Menyiapkan akses akun...</p></AuthSheet>;
}

export function AuthSheetUnavailable() {
  return (
    <AuthSheet>
      <section className="lokavest-auth-content">
        <h1>Akun belum tersedia.</h1>
        <p className="lokavest-auth-deck">Kamu tetap bisa melihat Lokavest dan mencoba tanpa akun.</p>
        <Link className="lokavest-auth-primary" to="/login">Lihat pilihan masuk</Link>
      </section>
    </AuthSheet>
  );
}
