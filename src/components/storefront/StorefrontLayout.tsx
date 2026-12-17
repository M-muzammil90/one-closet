import { Outlet } from 'react-router-dom';
import { ToastContainer } from '../common/ToastContainer';
import { CartDrawer } from './CartDrawer';
import { Footer } from './Footer';
import { Header } from './Header';

export function StorefrontLayout() {
  return (
    <div className="flex min-h-screen flex-col bg-white text-[#171717]">
      <Header />
      <main className="flex-1">
        <Outlet />
      </main>
      <Footer />
      <CartDrawer />
      <ToastContainer />
    </div>
  );
}
