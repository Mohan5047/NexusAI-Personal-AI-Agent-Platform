import { useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ToastContainer } from '../common/ToastContainer';
import { GlobalSearchModal } from './GlobalSearchModal';
import { Header } from './Header';
import { Sidebar } from './Sidebar';

export function AppLayout() {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const { pathname } = useLocation();
  const isChatRoute = pathname === '/assistant';

  return (
    <div className="flex h-screen w-full overflow-hidden bg-[#f5f7fb] text-slate-800 dark:bg-[#0b1120] dark:text-slate-100">
      <Sidebar
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((prev) => !prev)}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <Header onOpenMobileMenu={() => setMobileMenuOpen(true)} />
        <main
          className={
            isChatRoute
              ? 'flex min-h-0 flex-1 flex-col overflow-hidden'
              : 'min-h-0 flex-1 overflow-y-auto'
          }
        >
          <motion.div
            key={pathname}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.2, ease: 'easeOut' }}
            className={
              isChatRoute
                ? 'flex h-full min-h-0 flex-1 flex-col'
                : 'mx-auto w-full max-w-[1380px] px-4 py-6 sm:px-6 lg:px-8'
            }
          >
            <Outlet />
          </motion.div>
        </main>
      </div>

      <GlobalSearchModal />
      <ToastContainer />
    </div>
  );
}
